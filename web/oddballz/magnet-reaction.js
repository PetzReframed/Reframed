import {ODDBALLZ_MAGNETIC_TARGETS,oddballzMagneticCatReach,oddballzMagneticToyAvailable} from './swallowed-magnet.js';
import {playOddballzAction,stepOddballzScript} from './script.js';
import {resetOddballzCatEyelids} from './petting.js';
import {moveOddballzSprite,pushOddballzSprite} from './egg.js';
import {setOddballzPhysicalHolder,showOddballzPhysicalOwner} from './physical-owner.js';
import {oddballzCatSpitVelocity} from './states.js';

const word=value=>value<<16>>16;

function scanNearbyToys(w,saveTypes){
 const {cat}=w;
 cat.field963b=0;
 const {point,radius}=oddballzMagneticCatReach(w);
 for(const type of ODDBALLZ_MAGNETIC_TARGETS){
  if(!oddballzMagneticToyAvailable(w,type))continue;
  const middle=w.resolveSprite(type).middle,dx=point.x-middle.x,dy=point.y-middle.y;
  if(Math.sqrt(Math.fround(dx*dx+dy*dy))<radius){
   if(saveTypes)cat.magneticToyTypes[cat.field963b]=type;
   cat.field963b++;
  }
 }
}

function walkToPoint(w,point,local){
 const {cat}=w;
 cat.field94b5=6;
 moveOddballzSprite(w.resolveSprite(6),point.x,point.y,w.stage);
 cat.field94f9=cat.sm.state;
 local(24);
}

// 1138:073a. The saved POINT index advances before the read. The last
// step can therefore use a POINT retained through an earlier GS33 scan.
function sweepToys(w,local,global){
 const {cat}=w;
 if(cat.field94f7<cat.field963d){
  scanNearbyToys(w,false);
  if(cat.field963b<cat.field963d){
   cat.field94f7=word(cat.field94f7+1);
   walkToPoint(w,cat.magneticToyPoints[cat.field94f7],local);
   return;
  }
 }else if(cat.field94f7!==cat.field963d){global(33);return;}
 const y=word(Math.trunc(w.stage.height/2)+150-word(w.random.next())%300);
 const x=word(Math.trunc(w.stage.width/2)+150-word(w.random.next())%300);
 walkToPoint(w,{x,y},local);
 cat.field94f7=word(cat.field963d+1);
}

// 1138:062a, 073a, 0bd1, 10e8. Each receiver advances the script on
// entry as well as ordinary ticks, and evaluates cues from that update.
export function stepOddballzSwallowedMagnetLocal(w,state,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter&&state===89){
  cat.field9723=0;
  cat.field9725=word(Math.trunc(cat.sliders[5].value/20)+cat.field963b);
  cat.field9727=0;
 }
 if(enter&&state===90)playOddballzAction(sprite,574,-1,body);
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(state===90){
  if(sprite.cues&8){
   const point=body.predictionPoint(7),velocity=oddballzCatSpitVelocity(body);
   // 1138:10e8 releases, moves, pushes and shows the same Gravitron.
   // Once released, the Cat's copy lookup can select another one.
   const magnet=w.resolveSprite(18);
   setOddballzPhysicalHolder(magnet,null,w);
   moveOddballzSprite(magnet,point.x,point.y,w.stage);
   pushOddballzSprite(magnet,velocity.x,velocity.y);
   showOddballzPhysicalOwner(magnet);
  }
  if(result&1)global(5);
  return;
 }
 if(state===89&&(sprite.cues&8)&&cat.field9727){
  const type=cat.field9727,middle=w.resolveSprite(type).middle;
  const dx=word(middle.x-cat.middle.x),dy=word(middle.y-cat.middle.y);
  w.resolveSprite(type).speed=cat.field9723*10+40;
  w.resolveSprite(type).angle=dx||dy?Math.atan2(dy,dx):0;
 }
 if(!(result&1))return;
 if(state===87){
  if(cat.field94f7){
   if(Math.trunc(cat.sliders[1].value/34)<cat.field94f7){
    resetOddballzCatEyelids(sprite.fudgers);global(33);
    cat.field94f7=word(cat.field94f7+1);return;
   }
   playOddballzAction(sprite,780,-1,body);
  }
  cat.field94b5=24;cat.targetType=24;cat.field94f9=cat.sm.state;local(24);
 }else if(state===88)sweepToys(w,local,global);
 else{
  scanNearbyToys(w,true);
  if(!cat.field963b||cat.field9723>=cat.field9725){global(33);return;}
  cat.field9727=cat.magneticToyTypes[word(w.random.next())%cat.field963b];
  playOddballzAction(sprite,542,-1,body);
  cat.field9723=word(cat.field9723+1);
 }
}
