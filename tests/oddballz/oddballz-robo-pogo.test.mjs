import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFilmstripPlayer,createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {tickOddballzRoboPogo} from '../../web/oddballz/robo-pogo.js';

function fixture(draws=[]){
 const stage={width:800,height:600},cat=createOddballzSprite(8),cursor=createOddballzSprite(5),pogo=createOddballzSprite(21);
 const sounds=[],events=[],hands=[],tips=[],targets=[];
 const names=['TakeOutA','AngryA','CalmA','TiredA','GrabbedA','GrabbedB','GrabbedC'];
 for(const group of ['A','B','C'])for(const suffix of ['','1','2'])names.push('PlayLoop'+group+suffix);
 const frames=names.map(name=>({name,flags:/^PlayLoop[A-C]1?$/.test(name)?0:4,left:0,top:0,right:10,bottom:10}));
 Object.assign(pogo,{field7f73:40,field7f75:0,field7f7d:0,field7f7f:0,field7f87:0,field7f89:0,
  player:createOddballzFilmstripPlayer({frames}),sound:{requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>sounds.push(r.id)}});
 for(const [sprite,x,y] of [[pogo,100,100],[cursor,100,200],[cat,100,50]]){
  setOddballzSpriteRect(sprite,{left:x-5,top:y-5,right:x+5,bottom:y+5},stage);
 }
 const w={stage,cat,shell:{rightDouble:[0],x:[0,0],y:[0,0],roboPogoFollow:0},
  random:{next:()=>draws.shift()??assert.fail('unexpected RNG draw')},event:id=>events.push(id),cursor:(...args)=>hands.push(args),
  resolveSprite(id){targets.push(id);return id===5?cursor:id===8?cat:{showTip:id=>tips.push(id)};}};
 return {w,pogo,cat,cursor,events,sounds,targets,hands,tips,draws,tick:()=>tickOddballzRoboPogo(pogo,w),frame:()=>frames[pogo.player.current].name};
}

test('Robo Pogo follows the selected free owner only when a new hopping sequence begins',()=>{
 for(const [mode,target,heading] of [[0,5,.5235987755982984],[1,8,-.5235987755982984]]){
  const {w,pogo,tick,frame,draws,targets}=fixture([100,100]);w.shell.roboPogoFollow=mode;
  tick();assert.equal(pogo.angle,heading);assert.deepEqual(targets,[target]);
  assert.deepEqual([frame(),pogo.speed,pogo.field7f7f],['PlayLoopA',0,10]);
  tick();assert.equal(frame(),'PlayLoopA1');tick();assert.deepEqual([frame(),pogo.speed],['PlayLoopA2',10]);
  assert.deepEqual(draws,[]);assert.deepEqual(targets,[target]);
 }
 const {cursor,pogo,tick}=fixture([100,100]);cursor.holder={};tick();assert.equal(pogo.angle,0);
});

test('Robo Pogo Nobody applies the original bounded asymmetric turn and wraps the heading',()=>{
 const {w,pogo,tick,targets,draws}=fixture([100,100,3]);w.shell.roboPogoFollow=2;
 pogo.angle=3;pogo.field7f75=.3;tick();
 assert.equal(pogo.field7f75,.39269908169872375);
 assert.equal(pogo.angle,3+.39269908169872375-6.28318530717959);assert.deepEqual(targets,[]);assert.deepEqual(draws,[]);
});

test('Robo Pogo picks a recharge delay or queues the angry sequence, and decays through calm and tired',()=>{
 const {pogo,tick,frame,sounds,draws}=fixture([0,839]);pogo.field7f73=0;tick();
 assert.equal(pogo.field7f87,2519);assert.deepEqual(draws,[]);pogo.field7f87=1;draws.push(1);tick();
 assert.deepEqual([pogo.field7f73,pogo.friction,frame(),sounds],[60,1,'TakeOutA',[144]]);
 for(const [charge,input,left,sequence,cue] of [[42,[0,0],41,'PlayLoopC',142],[41,[100],40,'CalmA',148],
  [10,[0,100],10,'PlayLoopB',147],[1,[37,0],0,'TiredA',null]]){
  const s=fixture(input);s.pogo.field7f73=charge;s.tick();
  assert.deepEqual([s.pogo.field7f73,s.frame(),s.sounds,s.draws],[left,sequence,cue===null?[]:[cue],[]]);
  if(charge===1)assert.deepEqual([s.pogo.field7f87,s.pogo.friction],[1717,.85]);
 }
});

test('a charged Robo Pogo touches the larger creature even when a smaller creature is nearer its centre',()=>{
 for(const held of [false,true]){
  const {w,pogo,cat,events,tick}=fixture(held?[]:[100,100]);
  const large=createOddballzSprite(8),hits=[];
  setOddballzSpriteRect(cat,{left:111,right:119,top:95,bottom:105},w.stage);
  setOddballzSpriteRect(large,{left:104,right:236,top:80,bottom:120},w.stage);
  w.units=[w,{cat:large,event:id=>hits.push(id)}];
  pogo.field7f73=45;pogo.held=pogo.was.held=Number(held);
  tick();
  assert.deepEqual(events,[]);assert.deepEqual(hits,[139]);
  if(held){tick();assert.deepEqual(hits,[139]);}
 }
});

test('Robo Pogo shelf pickup, held contact and fast throw use distinct hand transitions',()=>{
 const {pogo,cat,tick,frame,events,sounds,hands,tips}=fixture();pogo.was.holder={};pogo.held=1;
 tick();assert.deepEqual([pogo.field7f73,pogo.speed,frame(),events,sounds],[40,20,'TakeOutA',[121],[98]]);
 pogo.was.holder=null;pogo.field7f73=45;Object.assign(cat.rect,pogo.rect);tick();
 assert.deepEqual([frame(),tips,events,sounds],['GrabbedC',[0x2394],[121,139,123],[98,144]]);
 pogo.was.held=1;tick();assert.equal(pogo.field7f89,9);tick();assert.equal(pogo.field7f89,8);
 pogo.held=0;pogo.heldRight=1;pogo.speed=60;tick();
 assert.deepEqual([pogo.field7f73,pogo.speed,frame(),events.at(-1),hands.at(-1)],[40,20,'PlayLoopA',125,[0,0]]);
});
