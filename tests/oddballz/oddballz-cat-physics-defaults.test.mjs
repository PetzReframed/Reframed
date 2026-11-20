//1130:0000 then Cat07fa:092b..0959, verified DS2416=.85 DOUBLE,
//DS241e=.5 FLOAT. No invented use/name for the neutral+7f45 parameter.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite,setOddballzSpriteRect,updateOddballzSprite} from '../../web/oddballz/egg.js';
const stage={width:640,height:480},shell={x:[0,0],y:[0,0]};

test('Cat constructor overrides pickup, spread and neutral physical parameter without changing the base owner',()=>{
 const cat=createOddballzCat(),base=createOddballzSprite(9);
 assert.deepEqual([base.takeable,base.friction,base.spread,base.field7f45],[1,.85,1,1]);
 assert.deepEqual([cat.takeable,cat.friction,cat.spread,cat.field7f45],[0,.85,0,.5]);
 assert.equal(cat.holder,'egg');assert.equal(cat.shown,0);assert.equal(cat.type,8);
 cat.field7f45=2;assert.equal(base.field7f45,1);
});

test('actual Cat edge slide uses its zero spread and consumes no bounce random draw',()=>{
 const cat=createOddballzCat();cat.holder=null;cat.speed=20;cat.angle=0;
 setOddballzSpriteRect(cat,{left:625,top:90,right:645,bottom:110},stage);
 updateOddballzSprite(cat,shell,stage,{next(){assert.fail('Cat constructor disables bounce spread RNG.');}});
 assert.equal(cat.speed,17);assert.deepEqual(cat.rect,{left:620,top:90,right:640,bottom:110});assert.equal(cat.middle.x,630);
 assert.equal(cat.angle,3.14159265358979);assert.deepEqual(cat.places[0],{x:630,y:100});
});

test('Cat push does not run the pickup-only clamp before the following stationary slide',()=>{
 const cat=createOddballzCat();cat.holder=null;cat.push.active=1;cat.push.speed=30;
 setOddballzSpriteRect(cat,{left:610,top:90,right:630,bottom:110},stage);
 updateOddballzSprite(cat,shell,stage,{next(){assert.fail('No slide RNG expected.');}});
 assert.deepEqual(cat.rect,{left:640,top:90,right:660,bottom:110});assert.deepEqual(cat.middle,{x:650,y:100});
 assert.equal(cat.offStage,1);assert.equal(cat.push.active,0);assert.equal(cat.field7e67,1);
});

test('ordinary base Sprite still applies pickup clamp and retains its independently configured spread',()=>{
 const base=createOddballzSprite(9);base.push.active=1;base.push.speed=30;
 setOddballzSpriteRect(base,{left:610,top:90,right:630,bottom:110},stage);
 updateOddballzSprite(base,shell,stage,{next(){assert.fail('Stationary ordinary slide has no RNG.');}});
 assert.deepEqual(base.rect,{left:620,top:90,right:640,bottom:110});assert.equal(base.middle.x,630);assert.equal(base.spread,1);
});
