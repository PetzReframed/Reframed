import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzCat,queueOddballzEvent} from '../../web/oddballz/states.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzBrain} from '../../web/oddballz/brain.js';
import {applyOddballzSnowContact,recordOddballzSnowContacts} from '../../web/oddballz/snow-collision.js';

function fixture(draws=[]){
 const cat=createOddballzCat(),list=Array.from({length:38},(_,type)=>type===8?cat:createOddballzSprite(type));
 const snow=list[29];snow.field7f73=1;snow.field7fc5=0;
 Object.assign(snow.rect,{left:20,top:30,right:40,bottom:50});
 const random={next(){assert.ok(draws.length,'unexpected RNG draw');return draws.shift();}};
 const brain=createOddballzBrain({events:new Uint8Array(3960),responses:new Uint8Array(716),groups:new Uint8Array(600)},random);
 const w={cat,list,secondarySprites:[],resolveSprite:i=>list[i],brain,random,shapePercentages:new Int16Array(179),event:n=>queueOddballzEvent(cat,n)};
 return {w,cat,list,snow};
}

test('Snow snapshots its bounds then records all free strictly overlapping targets in native type order',()=>{
 const {w,cat,list,snow}=fixture();cat.holder=null;
 for(const owner of list)if(owner!==snow)Object.assign(owner.rect,snow.rect);
 list[9].holder=list[1];list[10].rect.left=40;list[11].rect.top=50;
 // The original copies the projectile RECT before the first holder query.
 Object.defineProperty(list[0],'holder',{get(){snow.rect.left=800;return null;}});
 const flags=recordOddballzSnowContacts(snow,w),hits=[];
 flags.forEach((flag,i)=>{if(flag)hits.push(i);});
 assert.deepEqual(hits,[8,12,13,14,16,17,18,19,20,21,23,24,25]);
 snow.rect.left=20;cat.z=-20000;
 assert.equal(recordOddballzSnowContacts(snow,w),flags);
 assert.equal(flags.findIndex(Boolean),12);
});

test('Grub and eyeball Snow impacts add to velocity and record 150 after the Food counter changes',()=>{
 for(const type of [9,10,11,12,13]){
  const eye=type>=12,draws=eye?[400,0]:[400,0,4],{w,cat,list,snow}=fixture(draws),food=list[type];
  food.field823b=type===10?32767:87;food.speed=8;food.angle=0;food.fraction.x=.25;food.fraction.y=-.75;
  applyOddballzSnowContact(snow,w,type);
  assert.equal(food.field823b,type===10?-32739:100);assert.deepEqual(draws,[]);
  const angle=Math.fround(-(2.3562+.4)),speed=eye?50:19;
  const x=8+speed*Math.cos(angle),y=speed*Math.sin(angle);
  assert.equal(food.speed,Math.sqrt(Math.fround(x*x+y*y)));
  assert.ok(Math.abs(food.angle-Math.atan2(y,x))<1e-14);
  assert.deepEqual(food.fraction,{x:0,y:-.75});assert.equal(snow.field7f73,0);
  assert.ok(cat.events.includes(150));assert.deepEqual(w.brain.recent[0],[150,-1]);
 }
});

test('Cat Snow contact selects the first incomplete effect and records 148 only',()=>{
 for(const incomplete of [49,50,51,null]){
  const draws=incomplete===null?[0,1,2]:[5,0,1,2],{w,cat,snow}=fixture(draws);
  cat.being={sprite:{fudgers:createOddballzScriptFudgers()},model:{}};
  cat.sm.state=21;cat.field9273=-1;cat.field946d=0;cat.holder=null;
  for(let i=49;i<=51;i++)cat.being.sprite.fudgers[i].setNow(i===incomplete?0:100);
  snow.field7fc5=32767;
  applyOddballzSnowContact(snow,w,8);
  assert.equal(snow.field7fc5,-32768);assert.equal(snow.field7f73,0);assert.deepEqual(draws,[]);
  assert.deepEqual(w.brain.recent.slice(0,2),[[148,-1],[-1,-1]]);
  assert.ok(cat.events.includes(148));assert.ok(!cat.events.includes(150));
  if(incomplete!==null){
   const id=incomplete-13;assert.deepEqual([...cat.timedEmotions.slice(0,2)],[id,210]);
   assert.equal(w.shapePercentages[id],100);assert.equal(cat.being.sprite.fudgers[incomplete].target,100);
  }else assert.equal(cat.timedEmotions[0],-1);
 }
});

test('Snow slows the Atomic Ball before activating its Particle and reports the common impact',()=>{
 const draws=[7],{w,list,snow}=fixture(draws),ball=list[19],variants=[];
 ball.speed=52;ball.angle=1.25;ball.fraction.x=.5;
 list[28].activate=(world,variant)=>{
  assert.equal(world,w);assert.equal(ball.speed,.1);assert.equal(snow.field7f73,1);
  assert.deepEqual(w.brain.recent[0],[-1,-1]);variants.push(variant);
 };
 applyOddballzSnowContact(snow,w,19);
 assert.deepEqual([variants,draws,ball.angle,ball.fraction.x,snow.field7f73],[[1],[],1.25,.5,0]);
 assert.deepEqual(w.brain.recent[0],[150,-1]);
});

test('Snow switches on Wind without scattering it',()=>{
 const {w,list,snow}=fixture();
 applyOddballzSnowContact(snow,w,21);
 assert.equal(list[21].field7f73,1);assert.equal(list[21].speed,0);assert.deepEqual(w.brain.recent[0],[150,-1]);
 assert.equal(snow.field7f73,0);
});

test('Snow leaves the native mutation prefix when Brain admission fails',()=>{
 for(const type of [8,9]){
  const draws=type===8?[]:[0,1,0],{w,cat,list,snow}=fixture(draws);
  list[9].field823b=2;
  w.brain.recordEvent=(event,detail)=>{
   assert.equal(detail,-1);assert.ok(cat.events.includes(event));
   if(type===8)assert.equal(snow.field7fc5,1);
   else{assert.equal(list[9].field823b,32);assert.equal(list[9].speed,15);}
   throw Error('failed Brain admission');
  };
  assert.throws(()=>applyOddballzSnowContact(snow,w,type),/failed Brain admission/);
  assert.equal(snow.field7f73,1);assert.deepEqual(draws,[]);
 }
});
