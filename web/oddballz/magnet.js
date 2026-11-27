import {clearOddballzFilmstrip,oddballzFilmstripIdle,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {playOddballzPhysicalSound,stopOddballzPhysicalSound} from './physical-owner.js';
import {affectOddballzMagnetCat} from './magnet-cat.js';
import {enterOddballzMagnetContact} from './states.js';
import {oddballzOfType,oddballzUnitOf,oddballzUnits,tellOddballzCreatures} from './units.js';

const word=n=>n<<16>>16;
const f=Math.fround;
const targets=[8,9,10,11,12,13,14,16,17,19,20,21,22,23,24,25];
const intensities=[0,f(50/3),50,100,200];
const contactSounds=[74,72,71,70,67];

function queueSound(magnet,id,loop){
 const defaults=magnet.sound.requestDefaults,request=magnet.soundRequest;
 Object.assign(request,{id,loop:loop||defaults.field3a,pan:defaults.field3c,pitch:defaults.field40,volume:defaults.field44,filenameFlag:0});
 magnet.sound.enqueueIndexed(request);
}

// 1158:4498,4501,456a. Each transition interrupts the old queue. The
// repeated middle recording and final tail are enqueued only under load.
function changeSound(magnet,w,id,active){
 stopOddballzPhysicalSound(magnet);
 playOddballzPhysicalSound(magnet,id,w.shell);
 if(active){
  queueSound(magnet,id===70?71:id===67?74:72,20);
  queueSound(magnet,id===73?68:69,0);
 }
}

// 1158:3925..3e74. A target counts toward critical mass even at exactly
// the same centre or with a zero magnetic coefficient. Neither gets a push.
function applyField(magnet,w,result){
 const {shell}=w,several=oddballzUnits(w).length>1;
 // Port addition (units.js): with several creatures the scan meets each one, and each one's egg, at types 8 and 14;
 // the creature the last word names is kept with it (nearUnit).
 for(const type of targets)for(const found of oddballzOfType(w,type,w.resolveSprite(type))){
  if(found?.holder!==null||(w.legacyCreatureStage&&found.type!==type))continue;
  // Port addition (toy-copies.js): likewise each copy of a toy the scan met.
  const target=several||w.copiedToys?found:w.resolveSprite(type);
  const dx=target.middle.x-magnet.middle.x,dy=target.middle.y-magnet.middle.y;
  const distance=f(Math.sqrt(f(dx*dx+dy*dy)));
  if(magnet.field7f73===1&&distance<=22){
   result.count++;
   if(type===8)affectOddballzMagnetCat(oddballzUnitOf(w,target),magnet);
  }
  // This WORD is assigned for every unheld target, in numeric type order.
  result.nearCat=magnet.field7f73===1&&distance<=70&&type===8;
  if(result.nearCat)result.nearUnit=oddballzUnitOf(w,target);
  if(distance===0||distance>=shell.magnetRange)continue;
  const coefficient=f(magnet.field7f73*target.field7f45);
  if(coefficient===0)continue;
  const intensity=intensities[shell.magnetIntensity];
  let force=f(Math.min(intensity,intensity/(distance/16))*coefficient);
  if(coefficient>=0)force=f(Math.min(force,distance-20));
  let angle=f(Math.atan2(word(dy),word(dx))-3.14159265358979);
  if(force<1&&force>-1&&distance<=22){force=0;angle=0;}
  Object.assign(target.push,{active:1,speed:force,angle});
  result.active=true;
 }
}

function reverseMagnet(magnet,w,result){
 if((magnet.field7f77||result.count>=w.shell.magnetCriticalMass)&&magnet.field7f73===1){
  magnet.field7f73=-1;magnet.field7f75=0;magnet.field7f77=0;
  changeSound(magnet,w,67,result.active);
  if(result.nearCat){enterOddballzMagnetContact(result.nearUnit);result.nearCat=false;}
 }
 magnet.field7f75=word(magnet.field7f75+1);
 if((magnet.field7f77||magnet.field7f75===75)&&magnet.field7f73===-1){
  magnet.field7f73=1;magnet.field7f77=0;changeSound(magnet,w,70,result.active);
 }
}

function sequence(magnet,name){clearOddballzFilmstrip(magnet.player);queueOddballzFilmstrip(magnet.player,name);}

function handEdges(magnet,w,edge,result){
 const heldOnly=w.shell.magnetOnlyWhenHeld;
 if(edge.leftHolder){
  sequence(magnet,'GrabbedA');changeSound(magnet,w,73,result.active);
  if(magnet.was.field7e49||!magnet.field7e49){w.cursor(4,1);tellOddballzCreatures(w,77);}
 }else if(edge.enteredHolder){
  changeSound(magnet,w,99,false);w.cursor(0,0);tellOddballzCreatures(w,78);
 }else if(edge.dropped||edge.droppedRight||(!magnet.was.field7e47&&magnet.field7e47)){
  sequence(magnet,'DroppedA');
  if(heldOnly){magnet.field7f73=-1;magnet.field7f75=0;magnet.field7f77=0;}
  changeSound(magnet,w,heldOnly?67:70,result.active);
  if(edge.dropped){
   w.cursor(0,0);
   if(result.nearCat)enterOddballzMagnetContact(result.nearUnit);
   else tellOddballzCreatures(w,magnet.speed>50?81:80);
  }
 }else if(edge.grabbed||edge.grabbedRight){
  sequence(magnet,'GrabbedA');
  if(heldOnly){magnet.field7f73=1;magnet.field7f77=0;}
  changeSound(magnet,w,73,result.active);
  if(edge.grabbed){w.cursor(4,1);w.resolveSprite(30)?.showTip?.(0x2340);tellOddballzCreatures(w,79);}
 }
}

export function tickOddballzMagnet(magnet,w){
 updateOddballzSprite(magnet,w.shell,w.stage,w.random);
 const edge=oddballzSpriteEdges(magnet),result={count:0,nearCat:false,active:false};
 if(magnet.holder===null){
  const {shell}=w,{rect}=magnet,x=shell.x[0],y=shell.y[0];
  if(shell.rightDouble[0]&&x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)shell.field4=2;
  if(!shell.magnetOnlyWhenHeld||magnet.held||edge.dropped||magnet.field7f73===-1)applyField(magnet,w,result);
  reverseMagnet(magnet,w,result);
 }
 handEdges(magnet,w,edge,result);
 if(magnet.holder!==null)return;
 if(oddballzFilmstripIdle(magnet.player)){
  if(result.active){
   if(!magnet.field7f79){changeSound(magnet,w,70,true);magnet.field7f79=1;}
   queueOddballzFilmstrip(magnet.player,magnet.field7f73===1?'PlayLoopA':'PlayLoopB');
  }else if(magnet.field7f79){
   stopOddballzPhysicalSound(magnet);magnet.field7f79=0;queueOddballzFilmstrip(magnet.player,'GrabbedA');
  }
 }
 const rect=stepOddballzFilmstrip(magnet.player,magnet.rect);
 if(rect)setOddballzSpriteRect(magnet,rect,w.stage);
}

// +120 (1158:45d3) selects one entry from the original five candidates.
export function playOddballzMagnetContact(magnet,w){
 const index=Math.max(0,word(w.random.next())%5);
 playOddballzPhysicalSound(magnet,contactSounds[index],w.shell);
}
