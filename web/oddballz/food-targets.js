import {groupedCatPredicate,oddballzCatOut,targetPositionClass} from './states.js';
import {lookAtOddballzSprite} from './petting.js';
import {clearOddballzScript,playOddballzEmotionAnimation} from './script.js';

const s16=n=>n<<16>>16;

// +400(5) computes both age thresholds before returning the first one.
export function oddballzHungerThreshold(cat,selector=5){
 const first=12+Math.trunc((100-cat.sliders[14].value)*13/100);
 const second=12+Math.trunc((100-cat.sliders[14].value)*13/100);
 return selector===5?first:second;
}

// 10b8:0035..0183. Compute both answers even when the caller asks for
// selector 10, preserving the second age-dependent draw.
export function oddballzLollipopPredicate(w,selector){
 const s=w.cat.sliders,roll=()=>s16(w.random.next())%101;
 const first=(s[0].value<50&&s[2].value<50&&s[3].value<50)||roll()<Math.trunc((100-s[1].value)/10);
 const second=first||(s[14].value<50&&(s[4].value<oddballzHungerThreshold(w.cat)||100-s[14].value-s[14].value>roll()));
 return selector===10?first:second;
}

// 10b8:1c48..1d7b, the first ordinary retail candidate in Cat +420.
// A successful candidate jumps to the common draw at 2293 with count one.
// Zero resumes the chooser at 1d7b, before the rest/sleep decision.
export function selectOddballzIdleFeeding(w){
 const {cat}=w,roll=()=>s16(w.random.next())%101;
 if(cat.field93e5)return 0;
 if(cat.sliders[4].value>=oddballzHungerThreshold(cat)&&
    (!groupedCatPredicate(w,12)||roll()>=25))return 0;
 if(w.resolveSprite(24).field7f71===cat.field9225&&roll()>=50)return 0;
 if(w.resolveSprite(24).field7f73<=0&&roll()>=10)return 0;
 cat.field94ed=0;cat.targetType=24;
 w.random.next(); // The original still draws an index for the single GS3 candidate.
 return 3;
}

// 10c0:4cd4. The second lookup is made only for a physical sprite.
export function oddballzFoodTargetHeld(w,type){
 return w.resolveSprite(type).field5b?w.resolveSprite(type).held:0;
}

// 10e0:259f..2669. The poll checks the current target here, independently
// of the incoming Grub selected for the following taste check.
export function rewardOddballzFoodTrick(w){
 const {cat}=w;
 if(cat.sm.state!==99||oddballzFoodTargetHeld(w,cat.targetType))return;
 w.resolveSprite(30).showTip(9049);
 cat.sliders[11].add(5);
 clearOddballzScript(cat.being.sprite,1,cat.being.body);
 w.brain.reinforceResponse(cat.responsePacket,cat.being.model.learningRate);
}

// 1178:149b (+3d0). The selected egg's Grub Love word is at Cat +921d.
function preferredGrub(cat){
 const n=cat.field921d;
 return n===1||n===2||n===3?n+8:0;
}

// 10e0:1edc..259f (+218). Zero finishes the poll. A returned Grub type
// is the live SI argument to the local-99 reward and subsequent taste check.
export function selectOddballzFoodTarget(w,changeGlobal){
 const {cat}=w,global=cat.gs.state;
 if(!oddballzCatOut(cat)||global===27||((global===16||global===1)&&(cat.targetType===12||cat.targetType===13)))return 0;
 const present=type=>w.resolveSprite(type).sm.state!==1;
 const eye12=present(12),eye13=present(13);
 if(eye12||eye13){
  cat.field917f=0;
  if(cat.field9273!==92&&cat.targetType!==12&&cat.targetType!==13&&cat.gs.state!==35)changeGlobal(27);
  return 0;
 }
 // The three Grub checks at 10e0:200e, 204e and 208e read +7f73,
 // as do the two preceding eye checks. The primary state tracks presence.
 const first=present(9),second=present(10),third=present(11);
 if(!first&&!second&&!third)return 0;
 const preferred=first&&preferredGrub(cat)===9?9:second&&preferredGrub(cat)===10?10:third&&preferredGrub(cat)===11?11:0;
 if(preferred){
  if(cat.gs.state!==14&&cat.gs.state!==35){cat.targetType=preferred;changeGlobal(14);}
  return 0;
 }
 if(cat.sm.state===92)return 0;
 if(preferredGrub(cat)&&cat.sm.state!==99&&preferredGrub(cat)===cat.targetType)return 0;
 const type=first?9:second?10:11,p=w.resolveSprite(type).middle;
 if(p.x<0||p.y<0||p.x>w.stage.width||p.y>w.stage.height)return 0;
 if(cat.sm.state>=35&&cat.sm.state<=37){lookAtOddballzSprite(w,type,3000);return 0;}
 if(cat.field9273===207)return 0;
 const heldGlobal=w.retail?41:15;
 for(let id=9;id<=11;id++){
  if(!oddballzFoodTargetHeld(w,id))continue;
  if(cat.targetType===id&&cat.gs.state===heldGlobal)return 0;
  if(targetPositionClass(w,8)!==3){cat.targetType=id;changeGlobal(heldGlobal);return 0;}
  break;
 }
 if(cat.field917f||cat.gs.state===2||cat.sm.state===7||cat.gs.state===42)return 0;
 return type;
}

// 10e0:2669..2a26. A positive predicate gets a 90% first roll.
// Its failed first roll and a negative predicate both roll the 10% fallback.
export function reactToOddballzFoodTarget(w,type,changeGlobal){
 const {cat}=w;
 const roll=()=>s16(w.random.next())%101;
 const probable=selector=>(groupedCatPredicate(w,selector)&&roll()<90)||roll()<10;
 let next=15;
 if(w.resolveSprite(type).field7f71!==cat.field9225){
  const {x,y}=cat.middle,point=w.resolveSprite(type).middle,dx=s16(x-point.x),dy=s16(y-point.y);
  const approach=probable(18),play=probable(17),inspect=probable(21),seek=probable(22);
  const afraid=groupedCatPredicate(w,20);
  if(cat.sm.state===30&&!approach)return;
  if(afraid||(cat.baseSize.width<100&&cat.baseSize.height<100))next=17;
  else if(inspect&&roll()<25&&w.retail)next=10;
  else if(approach||inspect||s16(Math.trunc(Math.sqrt(dx*dx+dy*dy)))<200)next=1;
  else if(seek){
   cat.field94c7=w.retail&&(cat.gs.state===8||cat.gs.state===9)?5:1;
   next=9;
  }else if(!play)return;
 }
 cat.targetType=type;
 clearOddballzScript(cat.being.sprite,0,cat.being.body);
 changeGlobal(next);
 cat.field917f=1;
 if(next===1||next===15){
  const pick=s16(w.random.next())%3;
  playOddballzEmotionAnimation(cat,pick===1?6:pick===2?38:39,w);
 }
}

export function pollOddballzFoodTargets(w,changeGlobal){
 const type=selectOddballzFoodTarget(w,changeGlobal);
 if(type){
  rewardOddballzFoodTrick(w);
  reactToOddballzFoodTarget(w,type,changeGlobal);
 }
}
