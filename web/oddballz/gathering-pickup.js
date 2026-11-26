import {oddballzPounceContact,queueOddballzPounce} from './attacking.js';
import {attachOddballzCatTarget,detachOddballzCatTarget,trackOddballzCatTarget} from './cat-attachment.js';
import {oddballzSeismoBallHasRider,oddballzToyInUseByAnotherCat} from './toy-copies.js';
import {redirectOddballzCuriousTarget} from './curious-actions.js';
import {oddballzFoodTargetHeld} from './food-targets.js';
import {oddballzTransformerCarryTarget} from './gathering.js';
import {ODDBALLZ_OPCODES as OP,playOddballzAction,pushOddballzScript,stepOddballzScript} from './script.js';
import {x87Double,x87Int,x87Div,x87Mul,x87Round,x87Sqrt,x87Store} from './raster.js';

const word=value=>value<<16>>16;

// Physical +1c0, 1130:1aa1. The newest of ten recorded DPOINTs comes
// first. Directions point back along the trace, so projection negates speed.
export function predictOddballzGatheringToy(toy,ticks){
 const places=toy.places;
 let speed=0,angle=0,speedChange=0,angleChange=0,previousSpeed,previousAngle;
 for(let i=0;i<9;i++){
  const dx=places[i+1].x-places[i].x,dy=places[i+1].y-places[i].y;
  const X=x87Double(dx),Y=x87Double(dy);
  const square=x87Store(x87Round(x87Mul(X,X)+x87Mul(Y,Y)),24);
  const length=x87Sqrt(x87Double(square)),heading=x87Double(dx||dy?Math.atan2(dy,dx):0);
  if(i===0){speed=x87Store(length);angle=x87Store(heading);}
  else{
   speedChange=x87Store(x87Round(x87Double(speedChange)+x87Div(x87Round(previousSpeed-length),x87Int(i))));
   angleChange=x87Store(x87Round(x87Double(angleChange)+x87Div(x87Round(previousAngle-heading),x87Int(i))));
  }
  previousSpeed=length;previousAngle=heading;
 }
 speedChange/=8;angleChange/=8;
 let {x,y}=places[0];
 for(let i=0;i<ticks;i++){
  speed+=speedChange;angle+=angleChange;
  const distance=x87Double(Math.fround(-speed)),radians=Math.fround(angle);
  x=x87Store(x87Round(x87Double(x)+x87Mul(distance,x87Double(Math.cos(radians)))));
  y=x87Store(x87Round(x87Double(y)+x87Mul(distance,x87Double(Math.sin(radians)))));
 }
 return {x:word(Math.trunc(x)),y:word(Math.trunc(y))};
}

// Local 70, 1128:0442. A moving toy uses pounce contact; a stationary
// toy uses the movement latch again when its pickup animation reaches cue 2.
export function stepOddballzGatheringPickup(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being,type=cat.field9503;
 const target=()=>w.resolveSprite(type);
 if(enter){
  target().field7e67=0;
  if(redirectOddballzCuriousTarget(w,local,global))return;
  if(target().speed>0){
   cat.field94df=1;
   const point=predictOddballzGatheringToy(target(),10);
   cat.field93a5=point.x;cat.field93a7=point.y;
   queueOddballzPounce(w);
  }else{
   cat.field94df=0;
   const {x,y}=target().middle;
   pushOddballzScript(sprite,[OP.alignBallToPtSetup,7,x,word(y-20)],body);
   playOddballzAction(sprite,404,-1,body);playOddballzAction(sprite,703,-1,body);
  }
 }
 if(leave){
  if(!oddballzFoodTargetHeld(w,type)&&(cat.sm.next===74||cat.sm.next===24))return;
  detachOddballzCatTarget(w);return;
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&4){
  if(cat.field94df){
   cat.targetType=type;
   if(!oddballzPounceContact(w)||type===1||
    (target().holder!=null&&(target().holder===w.resolveSprite(1)||target().holder===w.resolveSprite(3)))||
    (target().holder!=null&&target().holder===w.resolveSprite(4))){
    local(24);return;
   }
  }else if(redirectOddballzCuriousTarget(w,local,global))return;
  if(type===17&&oddballzSeismoBallHasRider(w,target())){local(24);return;}
  if((type===19||(type===24&&cat.gs.state===32))&&oddballzToyInUseByAnotherCat(w,target())){local(24);return;}
  attachOddballzCatTarget(w,type,7);trackOddballzCatTarget(w,1);
 }
 if(!(result&1))return;
 if(cat.gs.state===31){local(74);return;}
 if(cat.gs.state===30){
  cat.targetType=5;cat.field94b5=5;cat.field94bb=1;
 }else if(cat.gs.state===42){
  const type=oddballzTransformerCarryTarget(w);
  if(type===undefined){global(5);return;}
  cat.targetType=type;cat.field94b5=type;cat.field94bb=1;
 }else{
  if(cat.gs.state!==24&&cat.gs.state!==32)throw Error('Gathering pickup completion requires the original destination for global '+cat.gs.state+'.');
  playOddballzAction(sprite,938,-1,body);
  cat.field94b5=0;cat.targetType=0;
  cat.field93a5=cat.field94ff;cat.field93a7=cat.field9501;
 }
 cat.field94f9=cat.sm.state;local(24);
}
