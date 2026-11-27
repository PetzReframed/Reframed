import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzFilmstripPlayer,createOddballzSprite,setOddballzSpriteRect,updateOddballzSprite} from '../../web/oddballz/egg.js';
import {tickOddballzBigMetalBall} from '../../web/oddballz/big-metal-ball.js';
import {drawOddballzWorld} from '../../web/oddballz/world.js';

function fixture(draws=[]){
 const ball=createOddballzSprite(17),stage={width:400,height:300},cat=createOddballzSprite(8);
 setOddballzSpriteRect(ball,{left:100,top:100,right:110,bottom:110},stage);
 const names=['GrabbedA','DroppedA','PlayLoopA','PlayLoopB','PlayLoopC','PlayLoopD','PlayLoopE','PlayLoopF'];
 ball.player=createOddballzFilmstripPlayer({frames:names.map(name=>({name,flags:4,left:0,top:0,right:10,bottom:10}))});
 Object.assign(ball,{field7f73:0,field7f75:0,field7f77:0,friction:.95,spread:0});
 const events=[],voice=[],cursor=[];
 ball.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},clear:()=>voice.push('clear'),
  enqueueIndexed:r=>voice.push(['queued',r.id]),admit:r=>voice.push(['direct',r.id])};
 const w={cat,stage,shell:{rightDouble:[0],x:[0],y:[0]},random:{next(){assert.ok(draws.length,'unexpected RNG');return draws.shift();}},
  event:id=>events.push(id),cursor:(...args)=>cursor.push(args)};
 return {w,ball,events,voice,cursor,tick:()=>tickOddballzBigMetalBall(ball,w)};
}

test('a rolling Seismo-Ball transfers motion to the first loose ball it strikes',()=>{
 for(const type of [17,19]){
  const {w,ball,tick}=fixture();
  const target=createOddballzSprite(type),far=createOddballzSprite(type),held=createOddballzSprite(type);
  for(const [toy,left] of [[held,115],[target,130],[far,150]]){
   setOddballzSpriteRect(toy,{left,top:100,right:left+10,bottom:110},w.stage);
  }
  held.held=1;
  w.toys=new Map([[17,[ball]],[19,[]]]);
  w.toys.get(type).push(far,held,target);
  Object.assign(ball,{speed:70,angle:0,friction:1,field7f77:1});
  tick();
  assert.equal(target.speed,70);
  assert.equal(target.angle,0);
  assert.equal(ball.rect.right,target.rect.left);
  assert.equal(ball.speed,0);
  assert.equal(held.speed,0);assert.equal(far.speed,0);
  const oldX=target.middle.x;
  target.friction=1;
  updateOddballzSprite(target,w.shell,w.stage,w.random);
  assert.ok(target.middle.x>oldX);
 }
});

test('a glancing Seismo-Ball hit deflects both balls and a near miss leaves the target still',()=>{
 for(const offset of [6,12]){
  const {w,ball,tick}=fixture(),other=createOddballzSprite(17);
  setOddballzSpriteRect(other,{left:130,top:100+offset,right:140,bottom:110+offset},w.stage);
  w.toys=new Map([[17,[ball,other]]]);
  Object.assign(ball,{speed:40,angle:0,friction:1,field7f77:1});
  tick();
  if(offset===6){
   assert.ok(ball.speed>0&&ball.angle<0);
   assert.ok(other.speed>0&&other.angle>0);
  }else assert.deepEqual([ball.speed,other.speed],[40,0]);
 }
});

test('BigMetalBall rolling fades in once, drains at the two-pixel threshold and retains the active motion frame',()=>{
 const {ball,voice,events,tick}=fixture([1,99]);ball.speed=4;
 tick();assert.deepEqual(voice,['clear',['queued',0],['queued',4]]);assert.deepEqual(events,[75]);
 const rolling=ball.player.strip.frames[ball.player.current].name;
 assert.ok(rolling.startsWith('PlayLoop'));assert.equal(ball.field7f75,1);
 tick();assert.deepEqual(voice.slice(3),['clear',['queued',4]]);
 ball.speed=2;tick();assert.equal(ball.field7f75,0);assert.deepEqual(voice.slice(5),['clear',['queued',1]]);
 assert.deepEqual(events,[75]);
});

test('BigMetalBall at 840 idle ticks advances toward the Cat and queues its native event once',()=>{
 const {w,ball,voice,events,tick}=fixture([95]);ball.field7f73=839;
 w.cat.middle.x=145;w.cat.middle.y=121;tick();
 assert.deepEqual([ball.field7f73,ball.field7f77,events,voice],[0,1,[76],[['direct',3]]]);
 assert.equal(ball.speed,Math.sqrt(29));
 tick();assert.equal(ball.field7f75,0);assert.deepEqual(events,[76]);
});

test('Seismo-Ball wall impact plays its thud once before rolling audio, including at a corner',()=>{
 for(const [angle,field2b8,expected] of [[0,0,true],[Math.PI/4,0,true],[0,1,false],[Math.PI,0,false]]){
  const {w,ball,voice,tick}=fixture([99]);
  setOddballzSpriteRect(ball,{left:390,top:290,right:400,bottom:300},w.stage);
  Object.assign(ball,{angle,speed:4});w.shell.field2b8=field2b8;
  tick();
  assert.deepEqual(voice,[...(expected?[['direct',5]]:[]),'clear',['queued',0],['queued',4]]);
  if(expected)assert.equal(ball.rect.right,400);
  if(angle===Math.PI/4)assert.equal(ball.rect.bottom,300);
 }
});

test('BigMetalBall selects all six rolling sequences across a full turn and both strict angular boundaries',()=>{
 // The two stored doubles in the retail executable differ slightly from
 // Math.PI fractions. Each boundary itself belongs to the D/E/F bank.
 const lo=-.7853981633974475,hi=2.3561944901923426;
 const angles=[[-3.1,false],[lo-1e-9,false],[lo,false],[lo+1e-9,true],[0,true],
  [Math.PI/2,true],[hi-1e-9,true],[hi,false],[hi+1e-9,false],[3.1,false]];
 for(const [angle,forward] of angles){
  for(const [speed,low,high] of [[1.01,'A','D'],[5,'A','D'],[5.01,'B','E'],[10,'B','E'],[10.01,'C','F']]){
   const {ball,tick}=fixture();
   // A ball moving from its automatic kick has the native quiet-roll flag.
   Object.assign(ball,{angle,speed,friction:1,field7f77:1});
   tick();
   assert.equal(ball.player.strip.frames[ball.player.current].name,'PlayLoop'+(forward?low:high),
    JSON.stringify({angle,speed}));
  }
 }
 const {ball,tick}=fixture();Object.assign(ball,{speed:1,friction:1});
 tick();assert.equal(ball.player.top,0);
});

test('BigMetalBall finishes the current rolling strip before a reversed heading changes the displayed bank',()=>{
 const {ball,tick}=fixture();
 const frame=(name,flags,left)=>({name,flags,left,top:0,right:left+10,bottom:10});
 ball.player=createOddballzFilmstripPlayer({frames:[frame('PlayLoopA',0,0),frame('',4,2),frame('PlayLoopD',4,0)]});
 Object.assign(ball,{speed:2,friction:1,angle:0,field7f77:1});
 tick();assert.equal(ball.player.current,0);
 ball.angle=3;tick();assert.equal(ball.player.current,1);
 tick();assert.equal(ball.player.current,2);
});

test('the loose BigMetalBall draws its displayed filmstrip frame at the physical rectangle before the next queued frame',()=>{
 const {ball}=fixture();
 const frame=ink=>({width:2,height:1,stride:2,pixels:Uint8Array.of(ink,253)});
 ball.player=createOddballzFilmstripPlayer({frames:[frame(31),frame(58)]});
 Object.assign(ball.player,{current:1,pos:0,top:1});ball.player.words[0]=0;
 Object.assign(ball,{shown:1,rect:{left:1,top:1,right:3,bottom:2}});
 const world={stage:{width:4,height:2},scene:{colours:{index:v=>v},shelf:{named:()=>({height:1})}},
  list:[ball],bigMetalBall:ball,shelf:{rect:{left:0,top:0,right:1,bottom:1}},place:{x:0,y:0},shelfWidth:1};
 const background={...world.stage,pixels:new Uint8Array(8).fill(7)};
 const paint=()=>Array.from(drawOddballzWorld(world,background).surface.pixels);
 assert.deepEqual(paint(),[7,7,7,7,7,58,7,7]);assert.equal(ball.player.pos,0);
 ball.holder=world.shelf;assert.deepEqual(paint(),Array(8).fill(7));
});
