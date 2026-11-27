//1130:0541 publication and0739 optional rectangle clamp, real shared owner.
//Zero-origin browser stage only; no dirty callbacks, pushes, jumps or food setup.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite,setOddballzSpriteRect,keepOddballzSpriteInside,updateOddballzSprite,createOddballzEgg,pointOddballzEgg} from '../../web/oddballz/egg.js';
const stage={width:640,height:480},zero=()=>({left:0,top:0,right:0,bottom:0});

function pressEgg(button,x,y,optional){
 const egg=createOddballzEgg();egg.holder=null;
 setOddballzSpriteRect(egg,{left:20,top:20,right:30,bottom:30},stage);Object.assign(egg.clampRect,optional);
 const shell={x:[x,x],y:[y,y],left:[0,0],right:[0,0]};shell[button]=[1,0];
 const world={shell,stage,held:0,grabWait:0};
 pointOddballzEgg(egg,world);
 return [egg.held,world.held,world.grabWait];
}

test('egg left press selects the absolute optional rectangle when any edge is nonzero',()=>{
 for(const [edge,value,x,y] of [['left',-3,-3,0],['right',3,3,0],['top',-4,0,-4],['bottom',4,0,4]]){
  assert.deepEqual(pressEgg('left',x,y,{[edge]:value}),[1,1,3],edge);
  assert.deepEqual(pressEgg('left',25,25,{[edge]:value}),[0,0,0],edge);
 }
 assert.deepEqual(pressEgg('left',30,30,zero()),[1,1,3]);
 assert.deepEqual(pressEgg('left',0,0,zero()),[0,0,0]);
});

test('egg right press always tests the ordinary rectangle',()=>{
 const optional={left:-6,top:-4,right:0,bottom:2};
 assert.deepEqual(pressEgg('right',0,2,optional),[0,0,0]);
 assert.deepEqual(pressEgg('right',20,20,optional),[1,1,0]);
});
test('a loose Egg retires its temporary pickup rectangle before the next press',()=>{
 const egg=createOddballzEgg(),shell={x:[25,25],y:[25,25],left:[0,0],right:[0,0]};
 const world={shell,stage,held:0,grabWait:0};
 egg.holder=null;
 setOddballzSpriteRect(egg,{left:20,top:20,right:30,bottom:30},stage);
 const bounds=egg.clampRect;
 Object.assign(bounds,{left:90,top:90,right:100,bottom:100});
 pointOddballzEgg(egg,world);
 assert.equal(egg.clampRect,bounds);assert.deepEqual(bounds,zero());
 shell.left[0]=1;
 pointOddballzEgg(egg,world);
 assert.deepEqual([egg.held,world.held],[1,1]);
});
const make=rect=>{const s=createOddballzSprite(9);if(rect)setOddballzSpriteRect(s,rect,stage);return s;};

test('physical Sprite owns an independent zero optional clamp rectangle and initialized change word',()=>{
 const a=make(),b=make();assert.deepEqual(a.clampRect,zero());assert.equal(a.field7e67,0);assert.notEqual(a.clampRect,b.clampRect);
 a.clampRect.left=4;assert.deepEqual(b.clampRect,zero());assert.notEqual(a.rect,a.clampRect);
});

test('publication preserves actual rectangle and point owners and clears optional rectangle before self-alias reads',()=>{
 const s=make({left:1,top:2,right:11,bottom:12}),r=s.rect,p=s.middle;s.clampRect={left:3,top:4,right:5,bottom:6};const constraint=s.clampRect;s.field7e67=7;
 r.left=20000;r.right=20002;r.top=-20000;r.bottom=-20002;setOddballzSpriteRect(s,r,stage);
 assert.equal(s.rect,r);assert.equal(s.middle,p);assert.equal(s.clampRect,constraint);assert.deepEqual(constraint,zero());
 assert.deepEqual(r,{left:20000,top:-20000,right:20002,bottom:-20002});assert.deepEqual(p,{x:-12767,y:12767});assert.equal(s.offStage,1);assert.equal(s.field7e67,7);
});

test('publishing the optional rectangle itself sees the native clear-before-copy alias',()=>{
 const s=make({left:1,top:2,right:11,bottom:12});s.clampRect={left:3,top:4,right:8,bottom:9};const constraint=s.clampRect,r=s.rect,p=s.middle;
 setOddballzSpriteRect(s,constraint,stage);
 assert.equal(s.rect,r);assert.equal(s.middle,p);assert.equal(s.clampRect,constraint);assert.deepEqual(r,zero());assert.deepEqual(p,{x:0,y:0});assert.equal(s.offStage,1);
});

test('publication failure retains native left-before-right copy prefix and cleared optional owner',()=>{
 const s=make({left:1,top:2,right:11,bottom:12}),r=s.rect,p=s.middle,failure=Error('right input read');s.clampRect={left:4,top:5,right:6,bottom:7};
 assert.throws(()=>setOddballzSpriteRect(s,{left:9,get right(){throw failure;},top:10,bottom:20},stage),error=>error===failure);
 assert.equal(s.rect,r);assert.deepEqual(r,{left:9,top:2,right:11,bottom:12});assert.equal(s.middle,p);assert.deepEqual(p,{x:6,y:7});assert.deepEqual(s.clampRect,zero());
});

test('all-zero optional rectangle keeps ordinary clamp order and marks only an actual change',()=>{
 const s=make({left:-5,top:470,right:700,bottom:490}),r=s.rect,p=s.middle;
 keepOddballzSpriteInside(s,stage);assert.deepEqual(s.rect,{left:-65,top:460,right:640,bottom:480});assert.equal(s.rect,r);assert.equal(s.middle,p);assert.equal(s.field7e67,1);
 const stable=make({left:1,top:2,right:11,bottom:12});stable.field7e67=9;const before={...stable.rect};keepOddballzSpriteInside(stable,stage);
 assert.deepEqual(stable.rect,before);assert.equal(stable.field7e67,9);
});

test('ordinary clamp wraps each WORD before later edge comparisons',()=>{
 const s=make({left:-32768,top:0,right:32767,bottom:5});
 keepOddballzSpriteInside(s,{width:32767,height:100});
 assert.deepEqual(s.rect,{left:0,top:0,right:-1,bottom:5});assert.equal(s.offStage,1);assert.equal(s.field7e67,1);
});

test('optional rectangle clamp moves the actual sprite by truncated center delta, not raw edge displacement',()=>{
 const s=make({left:100,top:100,right:130,bottom:130}),r=s.rect,p=s.middle;
 s.clampRect={left:-5,top:-3,right:0,bottom:2};const constraint=s.clampRect;
 keepOddballzSpriteInside(s,stage);
 assert.deepEqual(r,{left:104,top:102,right:134,bottom:132});assert.deepEqual(p,{x:119,y:117});assert.equal(s.rect,r);assert.equal(s.middle,p);
 assert.equal(s.clampRect,constraint);assert.deepEqual(constraint,zero());assert.equal(s.field7e67,1);
});

test('oversized optional rectangle preserves left-right-top-bottom order and shifts the actual bounds only once',()=>{
 const s=make({left:20,top:30,right:40,bottom:50});s.clampRect={left:-5,top:470,right:700,bottom:490};
 keepOddballzSpriteInside(s,stage);
 assert.deepEqual(s.rect,{left:-40,top:20,right:-20,bottom:40});assert.deepEqual(s.clampRect,zero());assert.equal(s.offStage,1);assert.equal(s.field7e67,1);
});

test('optional center sums wrap as WORDs before division and are not replaced with a geometric midpoint',()=>{
 const s=make({left:1,top:2,right:11,bottom:12});s.clampRect={left:20000,top:-10,right:20002,bottom:-5};
 keepOddballzSpriteInside(s,stage);
 assert.deepEqual(s.rect,{left:13407,top:11,right:13417,bottom:21});assert.deepEqual(s.clampRect,zero());assert.equal(s.field7e67,1);
});

test('unchanged optional rectangle retains its storage and does not republish an unrelated offstage Sprite',()=>{
 const s=make({left:-100,top:-100,right:-80,bottom:-80}),r=s.rect,p=s.middle;s.clampRect={left:10,top:20,right:30,bottom:40};const constraint=s.clampRect;s.field7e67=8;
 keepOddballzSpriteInside(s,stage);
 assert.equal(s.rect,r);assert.equal(s.middle,p);assert.deepEqual(r,{left:-100,top:-100,right:-80,bottom:-80});assert.equal(s.clampRect,constraint);assert.deepEqual(constraint,{left:10,top:20,right:30,bottom:40});assert.equal(s.field7e67,8);
});

//1130:1429 tail: a still/held-in-owner sprite still records history before clearing its optional rectangle.
test('physical update retires the optional rectangle only after recording the current place',()=>{
 const s=make({left:10,top:20,right:30,bottom:40});s.holder='shelf';s.clampRect={left:1,top:2,right:3,bottom:4};
 const constraint=s.clampRect,places=s.places,reads=[];s.field7e67=9;
 s.fraction={get x(){reads.push({...constraint});return .25;},y:-.5};
 updateOddballzSprite(s,null,stage,null);
 assert.deepEqual(reads,[{left:1,top:2,right:3,bottom:4}]);assert.equal(s.clampRect,constraint);assert.deepEqual(constraint,zero());
 assert.equal(s.places,places);assert.equal(places.length,10);assert.deepEqual(places[0],{x:20.25,y:29.5});assert.equal(s.field7e67,9);
});

test('failed history capture does not retire the optional rectangle early or in a finally block',()=>{
 const s=make({left:10,top:20,right:30,bottom:40});s.holder='shelf';s.clampRect={left:1,top:2,right:3,bottom:4};
 const constraint=s.clampRect,failure=Error('history Y');s.fraction={x:.25,get y(){throw failure;}};
 assert.throws(()=>updateOddballzSprite(s,null,stage,null),error=>error===failure);
 assert.equal(s.clampRect,constraint);assert.deepEqual(constraint,{left:1,top:2,right:3,bottom:4});
});
