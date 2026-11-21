// The Lollipop in the creature's mouth. 1190:073f and 1190:1087 (locals 44
// and 43) do not attach the toy themselves: they call Cat +d4 (1068:4b28),
// which stores the asked type and ball (+24c3, +24c5), and 1068:437d makes the
// attachment through +d0 (10c0:38da) once the Cat's rectangle and the toy's
// overlap. Needs no game files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {attachOddballzCatTarget,requestOddballzCatAttachment,updateOddballzCatAttachment} from '../../web/oddballz/cat-attachment.js';

function mouthStage(local){
 const cat=createOddballzCat(),toy=createOddballzSprite(25),ball=createOddballzSprite(19);
 const owners=new Map([[1,createOddballzSprite(1)],[3,createOddballzSprite(3)],[19,ball],[25,toy]]);
 const w={cat,stage:{width:640,height:480},held:0,resolveSprite:type=>owners.get(type)};
 Object.assign(cat.rect,{left:100,top:100,right:200,bottom:180});
 Object.assign(ball.rect,{left:120,top:120,right:140,bottom:140});
 cat.sm.state=local;
 const place=left=>Object.assign(toy.rect,{left,top:150,right:left+30,bottom:230});
 place(300);
 return {w,cat,toy,ball,owners,place};
}
const held=(cat,toy)=>[cat.attachedType,cat.attachedBall,cat.attachRequest,toy.field5f];

test('a Lollipop asked for by the mouth is attached only when it overlaps the creature, and local 43 leaves it in the hand',()=>{
 const {w,cat,toy,place}=mouthStage(43);
 toy.held=1;w.held=1;
 requestOddballzCatAttachment(w,25,65);
 assert.deepEqual(held(cat,toy),[0,-1,25,0],'4b28 only stores the request');
 updateOddballzCatAttachment(w);
 assert.deepEqual(held(cat,toy),[0,-1,25,0],'no overlap: the request waits');
 place(200);updateOddballzCatAttachment(w);
 assert.deepEqual(held(cat,toy),[0,-1,25,0],'touching edges are not an overlap');
 place(199);updateOddballzCatAttachment(w);
 assert.deepEqual(held(cat,toy),[25,65,0,1]);
 // 10c0:38da: type 25 in local 43 skips the release from the hand and +7e35.
 assert.deepEqual([toy.held,w.held,toy.field7e35,cat.trackAttachment],[1,1,0,0]);
 assert.deepEqual(cat.attachmentBounds,toy.rect);
 requestOddballzCatAttachment(w,0,65);
 assert.deepEqual(held(cat,toy),[0,-1,0,0]);
 assert.deepEqual([toy.field7e37,toy.held,w.held],[1,1,1]);
});

test('self suckling (local 44) takes the Lollipop as any other attachment, and a shelved one spends the request',()=>{
 const {w,cat,toy,owners,place}=mouthStage(44);
 place(150);toy.held=1;w.held=1;
 requestOddballzCatAttachment(w,25,65);updateOddballzCatAttachment(w);
 assert.deepEqual(held(cat,toy),[25,65,0,1]);
 assert.deepEqual([toy.held,w.held,toy.field7e35],[0,0,1]);
 requestOddballzCatAttachment(w,0,65);
 toy.holder=owners.get(1);
 requestOddballzCatAttachment(w,25,65);updateOddballzCatAttachment(w);
 assert.deepEqual(held(cat,toy),[0,-1,0,0],'38da refuses a toy on the Shelf; 437d clears the request all the same');
});

test('a waiting request releases another held toy while apart and waits behind it while overlapping',()=>{
 const {w,cat,toy,ball,place}=mouthStage(44);
 attachOddballzCatTarget(w,19,66);
 place(150);requestOddballzCatAttachment(w,25,65);updateOddballzCatAttachment(w);
 assert.deepEqual([cat.attachedType,cat.attachRequest,ball.field5f,toy.field5f],[19,25,1,0]);
 place(300);updateOddballzCatAttachment(w);
 assert.deepEqual([cat.attachedType,cat.attachRequest,ball.field5f,ball.field7e37],[0,25,0,1]);
 place(150);updateOddballzCatAttachment(w);
 assert.deepEqual(held(cat,toy),[25,65,0,1]);
});
