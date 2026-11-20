import {playOddballzAction,stepOddballzScript} from './script.js';

const word=value=>value<<16>>16;
const draw=w=>word(w.random.next());
// Native DS:41f2 and 4212 contain eight signed POINTs each.
const clockwise=[[0,-150],[150,0],[0,150],[-150,0],[0,-150],[150,0],[0,150],[-150,0]];
const counterClockwise=[[0,-150],[-150,0],[0,150],[150,0],[0,-150],[-150,0],[0,150],[150,0]];

// 1128:2479, eCatGS_Curious. A supplied target skips the physical toy scan.
export function stepOddballzCurious(w,enter,leave,local,global,baseAgeResistance,resetCatBodyControllers){
 const {cat}=w;
 if(!enter){
  if(leave)resetCatBodyControllers(cat.being.sprite.fudgers);
  return;
 }
 if(draw(w)%101<20){
  const variant=draw(w)%101<baseAgeResistance(cat)?0:-1;
  playOddballzAction(cat.being.sprite,927,variant,cat.being.body);
 }
 const candidates=[];
 if(cat.targetType)candidates.push(cat.targetType);
 else{
  for(let type=16;type<=26;type++){
   const owner=()=>w.resolveSprite(type);
   if(owner().holder!=null&&(owner().holder===w.resolveSprite(1)||owner().holder===w.resolveSprite(3)))continue;
   if(owner().holder!=null&&owner().holder===w.resolveSprite(4))continue;
   if(owner().speed===0)candidates.push(type);
  }
 }
 if(!candidates.length){global(7);return;}
 const index=draw(w)%candidates.length;
 if(index<0)throw Error('Curious target selection precedes the native candidate array.');
 cat.field9503=candidates[index];cat.targetType=cat.field9503;
 w.resolveSprite(cat.targetType).field7e67=0;
 cat.field94f7=0;cat.field94f9=0;
 const choice=draw(w)%6;
 if(choice<0){global(7);return;}
 local(choice===0?75:choice<=2?76:77);
}

// 1128:27be, local 75. Each return from walking samples the target again.
export function stepOddballzCuriousCircle(w,enter,leave,local,global){
 if(leave)return;
 const {cat}=w,{sprite,body}=cat.being,result=stepOddballzScript(sprite,body);
 w.afterScript();
 if(!(result&1))return;
 if(cat.field94f7===0)cat.curiousCirclePoints=draw(w)%2===0?counterClockwise:clockwise;
 else if(Math.trunc(word(cat.sliders[1].value)/26)+3<cat.field94f7){
  if(draw(w)%101<50){cat.targetType=0;global(36);}
  else global(7);
  return;
 }
 cat.field94f9=cat.sm.state;cat.field94b5=0;cat.targetType=cat.field9503;
 const point=w.resolveSprite(cat.field9503).middle;
 cat.field93a5=word(point.x);cat.field93a7=word(point.y);cat.field94b1=1;
 const index=cat.field94f7;cat.field94f7=word(index+1);
 const [dx,dy]=cat.curiousCirclePoints[index];
 cat.field93a5=word(cat.field93a5+dx);cat.field93a7=word(cat.field93a7+dy);
 local(24);
}
