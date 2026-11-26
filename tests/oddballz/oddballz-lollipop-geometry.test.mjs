import test from 'node:test';
import assert from 'node:assert/strict';
import {alignOddballzLollipop,oddballzLollipopDistance,poseOddballzSucklingLollipop} from '../../web/oddballz/lollipop-geometry.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {tickOddballzLollipop} from '../../web/oddballz/lollipop.js';
import {createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {pointOddballzPhysicalToy} from '../../web/oddballz/grub-jar.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzScriptSprite,pushOddballzScript} from '../../web/oddballz/script.js';
import {oddballzToyFor} from '../../web/oddballz/toy-copies.js';

function poseOwner(count,rect,bounds){
 const positions=new Int16Array(count*3),state=new Int16Array(1);
 return {positions,state,rect,ballz:{balls:count,added:0},poseOf(words){
  assert.equal(words,state);return {positions,bounds};
 }};
}

test('suckling Lollipop turns from the current Cat pose and keeps its angles for a purely horizontal displacement',()=>{
 const being=poseOwner(67),toy={sprite:{fudgers:createOddballzScriptFudgers()}};
 const w={cat:{being},resolveSprite(id){assert.equal(id,25);return toy;}};
 being.positions.set([-32768,-3,4],3*55);being.positions.set([32763,0,0],3*66);
 poseOddballzSucklingLollipop(w);
 const [,yaw,pitch]=toy.sprite.fudgers;
 // The wrapped horizontal difference is five; the YZ triangle has radius five.
 assert.deepEqual([yaw.mode,yaw.target,pitch.mode,pitch.target],[1,-33,1,37]);
 yaw.setNow(13);pitch.setNow(17);
 being.positions.set([32760,0,0],3*55);
 poseOddballzSucklingLollipop(w);
 assert.deepEqual([yaw.mode,yaw.target,pitch.mode,pitch.target],[0,13,0,17]);
});

test('Lollipop alignment publishes the translated toy rectangle and closes the distance between the working anchors',()=>{
 const being=poseOwner(67,{left:80,top:90,right:101,bottom:119},{left:20,top:20});
 const toy=poseOwner(9,{left:10,top:15,right:30,bottom:45},{left:3,top:5});
 being.positions.set([7,8,900],3*55);toy.positions.set([4,8,-900],3*7);
 const w={cat:{being,rect:being.rect},resolveSprite(id){assert.equal(id,25);return toy;}};
 assert.equal(oddballzLollipopDistance(w),82);
 alignOddballzLollipop(w,55);
 assert.deepEqual(toy.rect,{left:66,top:75,right:86,bottom:105});
 assert.deepEqual(toy.middle,{x:76,y:90});assert.deepEqual(toy.publishedRect,toy.rect);
 assert.equal(oddballzLollipopDistance(w),0);
});

test('a player-held Locopop aims toward the Cat on its own controllers when the Cat holds another',()=>{
 const stage={width:640,height:480},pointer=createOddballzPointer(),random={next:()=>1};
 const shelf=createOddballzSprite(1),carried=createOddballzSprite(25),held=createOddballzSprite(25);
 const being=poseOwner(67,{left:180,top:100,right:240,bottom:150},{left:0,top:0});
 const cat={being,rect:being.rect,holder:null,gs:{state:4},attachedType:25,attachedSprite:carried};
 const owners=new Map([[1,shelf],[3,createOddballzSprite(3)],[4,createOddballzSprite(4)]]),copies=[carried,held],events=[];
 const w={cat,stage,shelf,held:0,shell:createOddballzShell(stage),random,cursor(){},event:id=>events.push(id),
  resolveSprite:type=>type===25?oddballzToyFor(cat,copies,[w]):owners.get(type)};
 shelf.field7f73=1;shelf.contents={toyBounds:{left:0,top:420,right:640,bottom:480}};
 setOddballzSpriteRect(held,{left:60,top:50,right:100,bottom:90},stage);
 carried.field5f=1;carried.sprite={fudgers:createOddballzScriptFudgers()};
 held.sprite=createOddballzScriptSprite(random);held.sprite.fudgers=createOddballzScriptFudgers();
 held.state=new Int16Array(0x5cc);held.body={state:held.state,alignedFrame(){},endOfUpdate(){}};
 pushOddballzScript(held.sprite,[0,0,0,0],held.body);
 const targets=toy=>toy.sprite.fudgers.slice(1,3).map(fudger=>fudger.target);
 carried.sprite.fudgers[1].setNow(13);carried.sprite.fudgers[2].setNow(17);
 const tick=()=>{sampleOddballzShell(w.shell,pointer);pointOddballzPhysicalToy(held,w);tickOddballzLollipop(held,w);};

 pointer.moveTo(80,70);pointer.leftDown();tick();
 assert.deepEqual([w.held,held.held,w.resolveSprite(25),events],[1,1,carried,[90]]);
 assert.deepEqual(targets(carried),[13,17],'the Cat keeps the other Locopop’s orientation');
 const firstAim=targets(held);
 assert.ok(firstAim.some(value=>value!==0),'the loose owner turns toward the Cat');
 pointer.moveTo(265,150);tick();
 assert.notDeepEqual(targets(held),firstAim);
 assert.deepEqual(targets(carried),[13,17]);
});
