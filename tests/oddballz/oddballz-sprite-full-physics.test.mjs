//1130:1429..1a31; tiny real owners and filmstrip rows, no asset or clock work.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite,createOddballzFilmstripPlayer,setOddballzSpriteRect,updateOddballzSprite} from '../../web/oddballz/egg.js';
const stage={width:640,height:480},shell={x:[10,10],y:[20,20]},random={next(){throw Error('No bounce RNG expected.');}};
const zero=()=>({left:0,top:0,right:0,bottom:0});
function make(){
 const s=createOddballzSprite(9);setOddballzSpriteRect(s,{left:90,top:90,right:110,bottom:110},stage);
 //Explicit inputs make the old implementation fail on behavior, separately
 //from the constructor ownership assertion below.
 s.push={active:0,speed:0,angle:0};s.jump={active:0,velocity:0,offset:0};s.field5f=0;s.field7e73=0;
 s.hold.firstFrame=0;s.hold.frameCenter={x:0,y:0};s.player=null;s.spread=0;
 return s;
}
const step=(s,input=shell)=>updateOddballzSprite(s,input,stage,random);

test('physical constructor owns independent zero push/jump and transition fields',()=>{
 const a=createOddballzSprite(8),b=createOddballzSprite(9);
 assert.deepEqual(a.push,{active:0,speed:0,angle:0});assert.deepEqual(a.jump,{active:0,velocity:0,offset:0});
 assert.notEqual(a.push,b.push);assert.notEqual(a.jump,b.jump);
 assert.equal(a.field5f,0);assert.equal(a.field7e73,0);assert.equal(a.player,null);
});

test('flagged push bypasses friction once, then ordinary slide follows it',()=>{
 const s=make(),r=s.rect,p=s.middle;s.friction=.5;s.push={active:1,speed:4,angle:0};s.speed=2;
 step(s);
 assert.deepEqual(s.middle,{x:105,y:100});assert.equal(s.rect,r);assert.equal(s.middle,p);
 assert.deepEqual(s.push,{active:0,speed:4,angle:0});assert.equal(s.speed,1);assert.equal(s.field7e67,1);
 assert.deepEqual(s.places[0],{x:105,y:100});
 s.speed=0;step(s);assert.equal(s.middle.x,107);assert.equal(s.push.speed,2);
});

test('unflagged push uses strict half-pixel threshold and retains subthreshold speed',()=>{
 for(const value of [-.5,.5]){const s=make();s.push.speed=value;step(s);assert.equal(s.middle.x,100);assert.equal(s.push.speed,value);assert.equal(s.field7e67,0);}
 const s=make();s.friction=.5;s.push.speed=-4;step(s);assert.equal(s.middle.x,98);assert.equal(s.push.speed,-2);assert.equal(s.field7e67,1);
});

test('holder or held gate cancels push and jump without erasing their other inline values',()=>{
 for(const held of [false,true]){
  const s=make();s.holder=held?null:'egg';s.held=Number(held);s.takeable=0;s.speed=9;
  s.push={active:3,speed:4,angle:2};s.jump={active:1,velocity:-5,offset:-9};step(s);
  assert.deepEqual(s.push,{active:0,speed:0,angle:2});assert.deepEqual(s.jump,{active:0,velocity:-5,offset:-9});
  assert.equal(s.speed,9);assert.deepEqual(s.middle,{x:100,y:100});assert.deepEqual(s.places[0],{x:100,y:100});
 }
});

test('jump removes the old offset before integrating velocity and gravity',()=>{
 const s=make();s.jump={active:1,velocity:-4,offset:0};step(s);
 assert.deepEqual(s.middle,{x:100,y:96});assert.deepEqual(s.jump,{active:1,velocity:-2.5,offset:-4});
 step(s);assert.deepEqual(s.middle,{x:100,y:94});assert.deepEqual(s.jump,{active:1,velocity:-1,offset:-6.5});
 assert.equal(s.field7e67,1);assert.deepEqual(s.places[0],{x:100,y:94});
});

test('jump bounce multiplies by negative half then adds gravity before the strict stop comparison',()=>{
 const bouncing=make();bouncing.jump={active:1,velocity:4,offset:0};step(bouncing);
 assert.deepEqual(bouncing.jump,{active:1,velocity:-1.25,offset:-2});assert.equal(bouncing.middle.y,98);
 const stopped=make();stopped.jump={active:1,velocity:2,offset:0};step(stopped);
 assert.deepEqual(stopped.jump,{active:0,velocity:-.25,offset:-1});assert.equal(stopped.middle.y,100);
});

test('transition flag clamps before history and is independent of shown',()=>{
 const s=make();s.holder='egg';s.shown=1;s.field7e73=1;s.field5f=0;
 setOddballzSpriteRect(s,{left:-5,top:10,right:15,bottom:30},stage);step(s);
 assert.deepEqual(s.rect,{left:0,top:10,right:20,bottom:30});assert.equal(s.field7e73,0);assert.equal(s.field7e67,1);
 const unchanged=make();unchanged.holder='egg';unchanged.shown=0;unchanged.field7e73=0;unchanged.field5f=1;
 setOddballzSpriteRect(unchanged,{left:-5,top:10,right:15,bottom:30},stage);step(unchanged);
 assert.equal(unchanged.rect.left,-5);assert.equal(unchanged.field7e73,1);
});

test('held filmstrip captures first frame center once and follows later frame displacement independently of pointer accumulation',()=>{
 const s=make();s.held=1;
 s.player=createOddballzFilmstripPlayer({frames:[{left:0,top:0,right:10,bottom:10},{left:4,top:-2,right:14,bottom:8}]});
 step(s);assert.equal(s.hold.started,1);assert.equal(s.hold.firstFrame,1);assert.deepEqual(s.middle,{x:100,y:100});
 step(s,{x:[12,10],y:[23,20]});assert.equal(s.hold.firstFrame,0);assert.deepEqual(s.hold.frameCenter,{x:5,y:5});assert.deepEqual(s.middle,{x:102,y:103});
 s.player.current=1;step(s);assert.deepEqual(s.middle,{x:106,y:101});assert.equal(s.hold.x,102);assert.equal(s.hold.y,103);
 step(s);assert.deepEqual(s.middle,{x:106,y:101});assert.equal(s.field7e67,1);
});

test('held filmstrip center uses wrapped WORD sums before signed division',()=>{
 const s=make();s.held=1;s.hold.started=1;s.hold.firstFrame=1;s.hold.x=100;s.hold.y=100;
 s.player=createOddballzFilmstripPlayer({frames:[{left:20000,top:-20002,right:20002,bottom:-20000}]});
 step(s);assert.deepEqual(s.hold.frameCenter,{x:-12767,y:12767});assert.deepEqual(s.middle,{x:100,y:100});
});

test('failed held frame lookup retains pointer writes and first-frame clear but not later motion/history',()=>{
 const s=make(),error=Error('frame read');s.held=1;s.hold.started=1;s.hold.firstFrame=1;s.hold.x=100;s.hold.y=100;
 const frames=[];Object.defineProperty(frames,0,{get(){throw error;}});s.player=createOddballzFilmstripPlayer({frames});
 s.clampRect={left:1,top:2,right:3,bottom:4};const history=s.places.map(p=>({...p}));
 assert.throws(()=>step(s,{x:[12,10],y:[23,20]}),value=>value===error);
 assert.equal(s.hold.x,102);assert.equal(s.hold.y,103);assert.equal(s.hold.firstFrame,0);
 assert.deepEqual(s.middle,{x:100,y:100});assert.deepEqual(s.places,history);assert.deepEqual(s.clampRect,{left:1,top:2,right:3,bottom:4});
});

test('ordinary still physical owner records fraction and retires optional bounds without RNG',()=>{
 const s=make();s.holder='egg';s.fraction={x:.25,y:-.5};s.clampRect={left:1,top:2,right:3,bottom:4};step(s);
 assert.deepEqual(s.places[0],{x:100.25,y:99.5});assert.deepEqual(s.clampRect,zero());assert.equal(s.field7e67,0);
});

test('ordinary held owner without a filmstrip still follows wrapped pointer delta',()=>{
 const s=make();s.held=1;step(s);step(s,{x:[12,10],y:[23,20]});
 assert.deepEqual(s.middle,{x:102,y:103});assert.deepEqual(s.places[0],{x:102,y:103});
});
