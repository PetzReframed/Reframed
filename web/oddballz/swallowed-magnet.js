import {oddballzCreatureBallPoint,oddballzCreaturePickupDiameter} from './creature.js';
import {playOddballzPhysicalSound,prepareOddballzPhysicalSound,stopOddballzPhysicalSound} from './physical-owner.js';
import {oddballzOfType} from './units.js';

export const ODDBALLZ_MAGNETIC_TARGETS=Object.freeze([16,17,20,21,25]);
const fieldTargets=[14,16,17,19,20,21,22,23,24,25,27,29];
const word=value=>value<<16>>16;
const roll=w=>word(w.random.next())%101;

export function oddballzMagneticToyAvailable(w,type){
 const owner=w.resolveSprite(type);
 if(w.legacyCreatureStage&&owner?.type!==type)return false;
 const holder=()=>w.resolveSprite(type)?.holder,first=owner?.holder;
 return first!==undefined&&(first===null||(holder()!==w.resolveSprite(1)&&holder()!==w.resolveSprite(3)));
}
export function oddballzMagneticCatReach(w){
 const {cat}=w;
 return {point:oddballzCreatureBallPoint(cat.being,2,{...cat.rect}),radius:oddballzCreaturePickupDiameter(cat.being,2)/2+10};
}

// 10e0:7434, called from 10c0:28a9 before the Cat's hand and state handlers.
// Its owner's body supplies the centre even after the Gravitron is hidden.
export function tickOddballzSwallowedMagnetField(w){
 if(!w.magnet)return;
 const {cat}=w,magnet=w.copiedToys?w.resolveSprite(18):w.magnet;
 if(magnet?.holder!==cat)return;
 const point=oddballzCreatureBallPoint(cat.being,2,{...cat.rect});
 const radius=oddballzCreaturePickupDiameter(cat.being,2)/2;
 let active=false;
 for(const type of fieldTargets)for(const target of oddballzOfType(w,type,w.resolveSprite(type))){
  if(target?.holder!==null||(w.legacyCreatureStage&&target.type!==type))continue;
  const dx=target.middle.x-point.x,dy=target.middle.y-point.y;
  const distance=Math.sqrt(Math.fround(dx*dx+dy*dy));
  if(distance===0||distance>=400)continue;
  const coefficient=target.field7f45;
  let speed=Math.min(100,100/(distance/16))*coefficient;
  if(coefficient>=0)speed=Math.min(speed,distance-radius);
  const angle=Math.atan2(word(dy),word(dx))-3.14159265358979;
  const quiet=speed>-1&&speed<1;
  Object.assign(target.push,{active:1,speed:quiet?0:speed,angle:quiet?0:angle});
  active=true;
 }
 if(active){
  if(!cat.field9729){
   cat.field9729=1;cat.field972b=30;
   playOddballzPhysicalSound(magnet,70,w.shell);
  }
 }else{
  if(!cat.field9729)return;
  cat.field972b=word(cat.field972b-1);
  if(cat.field972b<1){
   cat.field9729=0;
   stopOddballzPhysicalSound(magnet);
   return;
  }
 }
 magnet.sound.clear();
 magnet.sound.enqueueIndexed(prepareOddballzPhysicalSound(magnet,71));
}

// 1138:0052. +963f is a fixed array. A new scan replaces only the used
// prefix; the next behavior can still read points retained from a prior visit.
export function enterOddballzSwallowedMagnet(w,local,global){
 if(!w.retail){global(5);return;}
 const {cat}=w;
 cat.field963b=0;cat.field963d=0;
 const {point,radius}=oddballzMagneticCatReach(w);
 for(const type of ODDBALLZ_MAGNETIC_TARGETS){
  if(!oddballzMagneticToyAvailable(w,type))continue;
  const owner=w.resolveSprite(type),middle=owner.middle,dx=point.x-middle.x,dy=point.y-middle.y;
  if(Math.sqrt(Math.fround(dx*dx+dy*dy))<radius){cat.field963b++;continue;}
  const {x,y}=owner.middle,saved=cat.magneticToyPoints[cat.field963d++];
  saved.x=x;saved.y=y;
 }
 const candidates=[];
 if(oddballzMagneticToyAvailable(w,24)&&cat.field94f9!==87)candidates.push(87);
 if(cat.field963b&&(cat.field963b>=Math.trunc((100-cat.sliders[5].value)/20)||roll(w)<10))candidates.push(89);
 if(cat.field963d>=3)candidates.push(88);
 if(roll(w)<20)candidates.push(90);
 candidates.push(5);
 const choice=candidates[(w.random.next()<<16>>16)%candidates.length];
 if(choice===5){cat.field9637=1;global(5);return;}
 cat.field94f7=0;cat.field94f9=0;local(choice);
}
