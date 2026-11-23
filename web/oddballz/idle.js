import {groupedCatPredicate,leaveOddballzIdle,redirectOddballzOutsideStage,resetNullLook,setupOddballzTargetAction,targetPositionClass} from './states.js';
import {oddballzHungerThreshold,selectOddballzIdleFeeding} from './food-targets.js';
import {playOddballzAction,stepOddballzScript,transitionOddballzScript} from './script.js';
import {moveOddballzSprite} from './egg.js';
import {lookAtOddballzSprite,resetOddballzCatEyelids} from './petting.js';
import {takeOddballzNoticeAtIdle} from './notice.js';

const roll=w=>(w.random.next()<<16>>16)%101;

// 10e8:1925. Entering and leaving both return before the next script tick.
export function stepOddballzPassTheTime(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(w.retail)cat.field93a3=0;
  else{setupOddballzTargetAction(w,5,147,0);global(7);}
  return;
 }
 if(leave){resetOddballzCatEyelids(sprite.fudgers);sprite.reverseTrack=0;return;}
 redirectOddballzOutsideStage(w,()=>w.debugWord,global);
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 if(cat.field93a3&&(roll(w)<50||w.debugWord)){
  if(w.debugWord)global(21);else local(14);
  return;
 }
 cat.field93a3=1;
 if(groupedCatPredicate(w,19)&&roll(w)<50&&!w.debugWord&&w.retail){
  cat.targetType=15;cat.field94b5=15;global(1);return;
 }
 playOddballzAction(sprite,w.debugWord?1033:roll(w)<10?941:940,-1,body);
}

// +4f0, 1180:17f2. +28 is read even on the seven excluded types.
// The first match becomes the target without consuming a random number.
function heldObject(w){
 let chosen=0;
 for(let type=1;type<=37;type++){
  const holder=w.resolveSprite(type).holder;
  if(holder!==w.resolveSprite(8)||type===7||(type>=9&&type<=14))continue;
  if(chosen===0||roll(w)<25)chosen=type;
 }
 return chosen;
}

// 10b8:18a8. +428 appends a global and +42c a local. Duplicate entries
// occupy separate six-byte records and retain their authored weighting.
function chooseIdle(w,local,global){
 const {cat,shell}=w;
 if(targetPositionClass(w,8)===3){setupOddballzTargetAction(w,5,147,1);global(7);return;}
 const candidates=[];
 const addGlobal=id=>candidates.push({id,change:global});
 const addLocal=id=>candidates.push({id,change:local});
 cat.field94b7=0;
 const chance=selector=>groupedCatPredicate(w,selector)||roll(w)<10;
 const explore=chance(18),affection=chance(17),mischief=chance(19),gather=chance(21);
 const scary=groupedCatPredicate(w,20);
 if(w.debugWord){
  if(targetPositionClass(w,8)===3)addGlobal(7);
  else{
   addGlobal(21);addGlobal(21);addGlobal(21);addGlobal(7);
   if(shell.field2da)addGlobal(29);
   addLocal(21);
   if(explore)addLocal(15);
   if(mischief)addGlobal(37);
  }
 }else if(w.debugKeys&&shell.shiftDown){cat.targetType=26;global(15);return;}
 else if(!w.retail){addGlobal(13);addGlobal(13);addGlobal(29);addLocal(14);}
 else if(selectOddballzIdleFeeding(w)){global(3);return;}
 else if(cat.sliders[1].value<oddballzHungerThreshold(cat,6))addGlobal(8);
 else if(roll(w)<5&&!cat.field93e5){cat.field94ed=3;cat.targetType=24;addGlobal(3);}
 else{
  if(!cat.field9637){
   if(w.resolveSprite(18).holder===cat){addGlobal(33);addGlobal(33);addGlobal(33);}
  }else if(!cat.field9639)cat.field9639=1;
  else{
   cat.field9637=0;cat.field9639=0;
   if(w.resolveSprite(18).holder===cat){global(33);return;}
  }
  const r=shell.navigationRect;
  const useRect=(r.left||r.top||r.right||r.bottom)&&roll(w)<80;
  cat.field94ed=0;cat.targetType=5;
  addLocal(14);
  if(roll(w)<50){
   addLocal(21);addLocal(15);
   if(cat.sliders[1].value<75)addGlobal(8);
   if(cat.sliders[11].value>=50)addGlobal(29);
   if(heldObject(w))addGlobal(19);
   if(explore){addLocal(15);if(useRect)addLocal(15);addGlobal(12);addGlobal(36);}
   if(affection){addGlobal(13);if(!cat.field93e5)addGlobal(3);}
   if(mischief){addGlobal(31);addGlobal(32);addGlobal(37);addGlobal(42);}
   if(gather){addGlobal(12);addGlobal(24);}
   if(scary)addGlobal(37);
  }
 }
 const index=(w.random.next()<<16>>16)%candidates.length;
 const choice=candidates[index];
 choice.change(choice.id);
}

// 10e8:0000. Entry response 204 bypasses +420 and all its RNG.
export function stepOddballzIdle(w,enter,leave,local,global){
 if(enter){
  const {cat}=w;
  cat.field9737=15;cat.field9739=15;cat.field973b=15;
  if(cat.field9273===204)local(15);
  // Port addition (notice.js): with others out, a creature due to walk toward or away from one does that instead.
  else if(!takeOddballzNoticeAtIdle(w,global))chooseIdle(w,local,global);
 }else if(leave)leaveOddballzIdle(w);
}

// Local 15, 10e8:0149. For response 204 the point sprite moves before
// local 16. Ordinary exploration lets local 24 move it on entry.
export function stepOddballzPreExplore(w,enter,leave,local,global){
 const {cat,stage}=w,{sprite,body,model}=cat.being;
 if(enter){
  if(!w.retail){setupOddballzTargetAction(w,5,147,0);global(7);return;}
  if(roll(w)<Math.trunc(cat.sliders[1].value/3)&&cat.field9273!==204)playOddballzAction(sprite,319,-1,body);
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 const word=n=>n<<16>>16;
 const width=cat.baseSize.width;
 if(cat.field9273===204){
  const {x,y}=cat.middle;
  if(x>0&&x<word(2*width)){cat.field94b7=1;cat.field93a5=0;}
  else if(x<stage.width&&x>word(stage.width-2*width)){cat.field94b7=2;cat.field93a5=stage.width;}
  else{cat.field94b7=5;cat.field93a5=x;}
  cat.field93a7=word(y-word(w.random.next())%100-150);
  cat.field94b5=6;
  moveOddballzSprite(w.resolveSprite(6),cat.field93a5,cat.field93a7,stage);local(16);return;
 }
 let choice;
 if(w.debugWord){
  if(model.swatType===1){global(5);return;}
  choice=word(w.random.next())%3;
 }else if(model.swatType===1)choice=3+word(w.random.next())%2;
 else choice=word(w.random.next())%5;
 const r=w.shell.navigationRect;
 const desktop=(r.left||r.top||r.right||r.bottom)&&roll(w)<80;
 if(desktop)choice=3;
 switch(choice){
 case 0:
  cat.field94b7=1;cat.field93a5=width;cat.field93a7=cat.middle.y;break;
 case 1:
  cat.field94b7=2;cat.field93a5=word(stage.width-width);cat.field93a7=cat.middle.y;break;
 case 2:{
  cat.field94b7=5;cat.field93a5=cat.middle.x;cat.field93a7=word(cat.middle.y+250);
  const height=2*Math.trunc(cat.baseSize.height/2);
  if(cat.field93a7>word(stage.height-height))cat.field93a7=height;
  break;
 }
 case 3:case 4:{
  const rect=desktop?r:w.resolveSprite(1).rect,half=Math.trunc(width/2);
  const left=word(rect.left-width),right=word(rect.right+width);
  const canLeft=left>half&&rect.top>20,canRight=right<word(stage.width-half)&&rect.top>20;
  if(!canLeft&&!canRight){global(5);return;}
  const goLeft=canLeft&&(!canRight||roll(w)<50);
  cat.field94b7=goLeft?6:7;
  cat.field93a5=goLeft?left:right;cat.field93a7=word(rect.top+250);
  break;
 }
 }
 if(desktop){if(cat.field94b7===6)cat.field94b7=10;else if(cat.field94b7===7)cat.field94b7=11;}
 cat.field94b5=0;local(24);
}

// Cat +390, 10e8:3f23. The three outputs are stack words on the caller;
// the yaw destination at Cat +93a9 is a separate persistent field.
function exploreHeading(cat){
 const mode=cat.field94b7;
 switch(mode){
 case 1:case 7:case 11:
  cat.field93a9=64;return {min:14,max:114,next:mode===1?17:20};
 case 2:case 6:case 10:
  cat.field93a9=-64;return {min:-114,max:-14,next:mode===2?17:20};
 case 5:
  cat.field93a9=0;return {min:-25,max:25,next:17};
 default:
  throw Error('Exploration mode '+mode+' leaves the native heading and destination unwritten.');
 }
}

// Local 16, 10e8:07b3. The scripted reaction 204 skips the turn
// animations and permits the escape transition at any yaw.
export function stepOddballzExplore(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!w.retail){setupOddballzTargetAction(w,5,147,0);global(7);return;}
  lookAtOddballzSprite(w,6,2500);
  const {min,max}=exploreHeading(cat),yaw=body.state[9];
  if(cat.field9273!==204){
   if(yaw>=min&&yaw<=max)playOddballzAction(sprite,216,-1,body);
   else if(cat.field93a9===64)playOddballzAction(sprite,326,-1,body);
   else if(cat.field93a9===-64)playOddballzAction(sprite,327,-1,body);
   playOddballzAction(sprite,216,-1,body);transitionOddballzScript(sprite,133,body);
  }
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 const {min,max,next}=exploreHeading(cat),yaw=body.state[9];
 if((yaw<min||yaw>max)&&cat.field9273!==204){setupOddballzTargetAction(w,5,147,0);global(7);return;}
 moveOddballzSprite(w.resolveSprite(cat.field94b5),cat.field93a5,cat.field93a7,w.stage);
 resetNullLook(sprite,body);local(next);
}
