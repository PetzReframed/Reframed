import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite,createOddballzFilmstripPlayer,moveOddballzSprite,updateOddballzSprite} from '../../web/oddballz/egg.js';
import {tickOddballzMagnet,playOddballzMagnetContact} from '../../web/oddballz/magnet.js';
import {createOddballzEgg,pointOddballzEgg,setOddballzSpriteRect,updateOddballzEgg} from '../../web/oddballz/egg.js';
import {createOddballzPointer,createOddballzShell,sampleOddballzShell} from '../../web/oddballz/input.js';

function field(){
 const stage={width:800,height:600},shelf=createOddballzSprite(1);
 const owners=Array.from({length:26},(_,type)=>Object.assign(createOddballzSprite(type),{holder:shelf}));
 const magnet=owners[18],ball=owners[17],sounds=[],events=[];
 const frames=['GrabbedA','DroppedA','PlayLoopA','PlayLoopB'].map(name=>({name,flags:4,left:0,top:0,right:10,bottom:10}));
 Object.assign(magnet,{holder:null,player:createOddballzFilmstripPlayer({frames}),field7f73:1,field7f75:0,field7f77:0,field7f79:0,
  soundRequest:{},sound:{requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},
   // +1c4 (1130:1ffb) stops the device before it empties the queue: oddballz-toy-sound-stop.test.mjs follows the stops.
   stop(){},clear:()=>sounds.push('clear'),admit:r=>sounds.push(['admit',r.id]),enqueueIndexed:r=>sounds.push(['queue',r.id,r.loop])}});
 const shell={rightDouble:[0],x:[0,0],y:[0,0],magnetRange:350,magnetOnlyWhenHeld:0,magnetCriticalMass:4,magnetIntensity:2};
 const w={stage,shell,resolveSprite:type=>owners[type],random:{next:()=>{throw Error('unexpected random draw');}},event:id=>events.push(id)};
 moveOddballzSprite(magnet,100,100,stage);
 ball.holder=null;ball.field7f45=.5;
 const position=(distance,owner=ball)=>moveOddballzSprite(owner,100+distance,100,stage);
 return {w,magnet,ball,sounds,owners,position,tick:()=>tickOddballzMagnet(magnet,w)};
}

test('Gravitron field applies signed stock intensity, strict range and near-centre clamping to loose owners',()=>{
 for(const [distance,coefficient,intensity,active,speed] of [
  [100,.5,1,1,Math.fround(Math.fround(50/3)*.08)],[100,.5,2,1,4],[100,.5,3,1,8],[100,-2,4,1,-64],
  [350,1,2,0,0],[0,1,2,0,0],[50,0,2,0,0],[20,1,2,1,0],[10,1,2,1,-10]]){
  const {w,magnet,ball,position,tick}=field();position(distance);ball.field7f45=coefficient;w.shell.magnetIntensity=intensity;
  tick();assert.deepEqual([ball.push.active,ball.push.speed],[active,speed]);
  if(speed!==0)assert.equal(ball.push.angle,Math.fround(-3.14159265358979));
  assert.equal(magnet.field7f79,active);
 }
});

test('the compact Gravitron counts a loose eye once toward critical mass even when toys are missing',()=>{
 const {w,magnet,owners,ball,position,tick}=field(),eye=owners[12];
 w.legacyCreatureStage=true;w.shell.magnetCriticalMass=2;
 const lookup=w.resolveSprite;
 w.resolveSprite=type=>[9,10,11,13,16,19].includes(type)?eye:lookup(type);
 eye.holder=null;eye.field7f45=0.5;
 position(22,eye);position(100,ball);tick();
 assert.deepEqual([eye.push.active,eye.push.speed,magnet.field7f73],[1,2,1]);
 position(22,ball);tick();
 assert.deepEqual([ball.push.active,ball.push.speed,magnet.field7f73],[1,2,-1]);
});

test('one loose Gravitron pulls both creatures and both loose Seismo-Balls in the same update',()=>{
 const {w,owners,ball,position,tick}=field();
 const other=createOddballzSprite(8),copy=createOddballzSprite(17);
 w.units=[{cat:owners[8],egg:owners[14]},{cat:other,egg:createOddballzEgg(owners[1])}];
 w.toys=new Map([[17,[ball,copy]]]);w.copiedToys=1;
 for(const [target,distance] of [[owners[8],100],[other,-50],[ball,50],[copy,-100]]){
  target.holder=null;target.field7f45=0.5;position(distance,target);
 }
 tick();
 assert.deepEqual([owners[8],other,ball,copy].map(target=>target.push.speed),[4,8,8,4]);
 assert.ok(Math.cos(owners[8].push.angle)<0&&Math.cos(other.push.angle)>0);
 assert.ok(Math.cos(ball.push.angle)<0&&Math.cos(copy.push.angle)>0);
});

test('the Gravitron pulls a freshly released tray egg by its original two pixels',()=>{
 const {w,owners,tick}=field(),shelf=owners[1];
 const slot={left:290,top:90,right:310,bottom:110};
 shelf.contents={slots:Array.from({length:25},()=>({...slot})),home:new Int16Array(25),crateBounds:slot};
 shelf.contents.home[13]=1;setOddballzSpriteRect(shelf,slot,w.stage);
 const egg=owners[14]=createOddballzEgg(shelf);
 setOddballzSpriteRect(egg,slot,w.stage);
 Object.assign(w,{shelf,shell:createOddballzShell(w.stage),crate:{eggs:[{code:'WA',tray:1,slot:1}],tray:1,most:1,out:[]},
  strips:()=>({frames:[{name:'GrabbedA',flags:4,left:0,top:0,right:20,bottom:20}]}),
  note(){},cursor(){},random:{next:()=>0}});
 const pointer=createOddballzPointer();
 function stepEgg(){sampleOddballzShell(w.shell,pointer);pointOddballzEgg(egg,w);updateOddballzEgg(egg,w);}
 pointer.moveTo(300,100);stepEgg();pointer.leftDown();stepEgg();
 assert.deepEqual([egg.held,egg.code],[1,'WA']);
 pointer.moveTo(140,100);stepEgg();stepEgg();pointer.leftUp();stepEgg();
 assert.deepEqual([egg.held,egg.holder,egg.middle],[0,null,{x:140,y:100}]);
 tick();assert.equal(egg.push.speed,2);
 stepEgg();assert.deepEqual(egg.middle,{x:138,y:100});
});

test('Gravitron attenuation moves the loose Transformer and Flavorizer to their native screen pixels',()=>{
 // 1158:3d05 multiplies in the x87 register before 3d09 stores the force
 // as a float. The physical movement then truncates to screen pixels.
 for(const [type,magnetism,distance,force,endX] of [
  [16,.9,48,15,67],
  [23,.65,65,7.999999523162842,42]
 ]){
  const {w,owners,position,tick}=field(),toy=owners[type];
  Object.assign(toy,{holder:null,field7f45:magnetism});
  position(-distance,toy);
  tick();
  assert.equal(toy.push.speed,force);
  updateOddballzSprite(toy,w.shell,w.stage,w.random);
  assert.deepEqual(toy.middle,{x:endX,y:100});
 }
});

test('Gravitron critical mass reverses after the attracting pass and restores the polarity on its 75th tick',()=>{
 const {w,magnet,ball,owners,position,sounds,tick}=field();
 for(const type of [14,16,17,19]){owners[type].holder=null;position(22,owners[type]);}
 tick();assert.equal(ball.push.speed,2);
 assert.deepEqual([magnet.field7f73,magnet.field7f75,magnet.player.current],[-1,1,3]);
 assert.deepEqual(sounds.slice(0,4),['clear',['admit',67],['queue',74,20],['queue',69,0]]);
 for(let i=0;i<73;i++)tick();
 assert.deepEqual([magnet.field7f73,magnet.field7f75],[-1,74]);assert.ok(ball.push.speed<0);
 tick();assert.deepEqual([magnet.field7f73,magnet.field7f75,magnet.player.current],[1,75,2]);
 w.shell.magnetOnlyWhenHeld=1;ball.push.active=0;tick();assert.equal(ball.push.active,0);
});

test('Gravitron contact chooses the original five sound slots with the signed random remainder',()=>{
 const {w,magnet,sounds}=field();
 for(const n of [0,1,2,3,4,-1]){w.random.next=()=>n;playOddballzMagnetContact(magnet,w);}
 assert.deepEqual(sounds.map(([,id])=>id),[74,72,71,70,67,74]);
});
