import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzFilmstripPlayer,createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {createOddballzSlimeFood} from '../../web/oddballz/physical-owner.js';
import {pointOddballzPhysicalToy} from '../../web/oddballz/grub-jar.js';
import {tickOddballzSlimeFood} from '../../web/oddballz/slime-food.js';
import {readOddballzFrameTable} from '../../web/oddballz/art.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';

const names=new URL('../../resources/oddballz/common/base/text/ODDSND.txt',import.meta.url);
const food=new URL('../../resources/oddballz/common/retail/filmstrips/FOOD.json',import.meta.url);
const stock={skip:!existsSync(names)||!existsSync(food)};

function fixture(){
 const stage={width:640,height:480},pointer=createOddballzPointer(),shelf=createOddballzSprite(1),log=[];
 shelf.field7f73=1;shelf.contents={toyBounds:{left:20,top:20,right:90,bottom:100}};
 const owners=new Map([[1,shelf],[3,createOddballzSprite(3)],[4,createOddballzSprite(4)],[30,{showTip:id=>log.push(['tip',id])}]]);
 const w={stage,shelf,resolveSprite:id=>owners.get(id),shell:createOddballzShell(stage),retail:true,held:0,
  random:{next:()=>0},stageRoot:'ODD',cursor:(...args)=>log.push(['cursor',...args]),event:id=>log.push(['event',id]),
  cat:{sm:{state:84},rect:{left:270,top:180,right:320,bottom:230}},
  soundContext:{shared:createOddballzSoundSharedState({resetCallbackCount(){}}),readTicks:()=>0,play(){assert.fail('disabled sound');},onOverflow(){assert.fail();}}};
 w.shell.field214=0;
 const frames=readOddballzFrameTable(readFileSync(food)),strip={frames};
 const tube=createOddballzSlimeFood({defaultSounds:readFileSync(names),filmstrips:new Map([['\\art\\flmstrps\\Food.flm',strip]])},w);
 owners.set(24,tube);setOddballzSpriteRect(tube,{left:40,top:40,right:68,bottom:78},stage);
 function step(){sampleOddballzShell(w.shell,pointer);pointOddballzPhysicalToy(tube,w);tickOddballzSlimeFood(tube,w);}
 return {w,pointer,tube,log,step,frame:()=>frames[tube.player.current]?.name};
}

test('a gentle Liqui-Food drop rewards the creature whose feeding area reaches the tube',()=>{
 const stage={width:640,height:480},shell=createOddballzShell(stage),pointer=createOddballzPointer();
 const creature=y=>{
  const cat=createOddballzSprite(8),events=[];
  setOddballzSpriteRect(cat,{left:195,top:y-5,right:205,bottom:y+5},stage);
  Object.assign(cat,{sm:{state:5},field9737:1,field9739:1,field973b:1,field973d:1,
   sliders:Array.from({length:12},()=>({value:50,center:50,add(amount){this.value+=amount;}}))});
  return {cat,events,event:id=>events.push(id)};
 };
 const nearer=creature(185),recipient=creature(260),shelf=createOddballzSprite(1);
 const w={stage,shell,held:1,units:[nearer,recipient],resolveSprite:()=>shelf,cursor(){},random:{next:()=>0}};
 const tube=createOddballzSprite(24),frames=['PlayLoopA','DroppedA'].map(name=>({name,flags:4,left:0,top:0,right:10,bottom:10}));
 Object.assign(tube,{held:1,field7f73:100,player:createOddballzFilmstripPlayer({frames}),sound:{requestDefaults:{},admit(){}}});
 setOddballzSpriteRect(tube,{left:195,top:195,right:205,bottom:205},stage);
 pointer.moveTo(200,200);pointer.leftDown();sampleOddballzShell(shell,pointer);
 pointer.leftUp();sampleOddballzShell(shell,pointer);pointOddballzPhysicalToy(tube,w);tickOddballzSlimeFood(tube,w);
 assert.deepEqual(nearer.events,[48]);assert.deepEqual(recipient.events,[49]);
 assert.equal(nearer.cat.sliders[11].value,50);assert.equal(recipient.cat.sliders[11].value,65);
});

test('stock Slime tube leaves its shelf, follows the pointer, and publishes the gentle Cat drop and floor pickup',stock,()=>{
 const {w,pointer,tube,log,step,frame}=fixture();
 pointer.moveTo(54,59);step();pointer.leftDown();step();
 assert.deepEqual([tube.held,tube.holder,tube.soundRequest.id,frame()],[1,null,111,'GrabbedA']);
 assert.deepEqual(log,[['cursor',4,1],['event',45]]);
 pointer.moveTo(300,200);step();step();
 const center={...tube.middle};assert.ok(center.x>220&&center.y>130);
 pointer.leftUp();step();
 assert.deepEqual([tube.held,w.held,tube.soundRequest.id,frame()],[0,0,113,'DroppedA']);
 assert.deepEqual(log.slice(-2),[['cursor',0,0],['event',49]]);
 pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
 assert.deepEqual(log.slice(-3),[['cursor',4,1],['tip',0x2347],['event',47]]);
});

test('Slime tube uses each authored partial fill sequence after bites and keeps the last pose until another change',stock,()=>{
 for(const [amount,name] of [[99,'PlayLoopB'],[75,'PlayLoopC'],[50,'PlayLoopD'],[25,'PlayLoopE']]){
  const {w,tube,frame}=fixture();
  tube.holder=null;tube.was.holder=null;tube.field7f75=1;tube.field7f73=amount;tube.player.stepped=0;
  tickOddballzSlimeFood(tube,w);
  assert.deepEqual([frame(),tube.field7f75],[name,0]);
  for(let i=tube.player.pos;i<tube.player.top;i++)tickOddballzSlimeFood(tube,w);
  const last=tube.player.current;
  tickOddballzSlimeFood(tube,w);assert.equal(tube.player.current,last);
 }
});

test('public Slime release distinguishes a distant slow placement from a throw and a return to Shelf',stock,()=>{
 for(const [x,y,throwTo,expected] of [[160,380,null,48],[160,380,420,50],[52,57,null,46]]){
  const {w,pointer,tube,log,step}=fixture();
  pointer.moveTo(54,59);step();pointer.leftDown();step();
  pointer.moveTo(x,y);step();step();
  if(throwTo!==null)pointer.moveTo(throwTo,y);
  pointer.leftUp();step();
  assert.deepEqual(log.slice(-2),[['cursor',0,0],['event',expected]]);
  assert.equal(tube.holder,expected===46?w.shelf:null);
 }
});
