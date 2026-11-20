import {oddballzCreatureBallPoint,oddballzCreaturePickupDiameter} from './creature.js';

export const ODDBALLZ_MAGNETIC_TARGETS=Object.freeze([16,17,20,21,25]);
const roll=w=>(w.random.next()<<16>>16)%101;

export function oddballzMagneticToyAvailable(w,type){
 const holder=()=>w.resolveSprite(type).holder;
 return holder()===null||(holder()!==w.resolveSprite(1)&&holder()!==w.resolveSprite(3));
}
export function oddballzMagneticCatReach(w){
 const {cat}=w;
 return {point:oddballzCreatureBallPoint(cat.being,2,{...cat.rect}),radius:oddballzCreaturePickupDiameter(cat.being,2)/2+10};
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
