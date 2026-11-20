import {ODDBALLZ_OPCODES as OP,playOddballzAction,pushOddballzScript,stepOddballzScript} from './script.js';
import {lookAtOddballzSprite} from './petting.js';

const word=value=>value<<16>>16;
const roll=w=>word(w.random.next())%101;
const stareOffsets=[0,-25,10,-40,35,-15,25,-30,15];

// Cat +524, 1128:2f74. Reading +128 clears the target's movement flag.
export function redirectOddballzCuriousTarget(w,local,global){
 const {cat}=w,owner=w.resolveSprite(cat.field9503),moved=owner.field7e67;
 owner.field7e67=0;
 if(!moved&&w.resolveSprite(cat.field9503).holder==null)return false;
 if([30,31,36,42].includes(cat.gs.state)){
  if(roll(w)<word(cat.sliders[1].value))local(24);
  else global(7);
 }else local(69);
 return true;
}

// 1128:2988 and 2c4d. Returning from walking resumes with the saved counter.
export function stepOddballzCuriousAction(w,state,leave,local,global){
 if(leave)return;
 const {cat}=w,{sprite,body}=cat.being,result=stepOddballzScript(sprite,body);
 w.afterScript();
 if(!(result&1))return;
 const phase=cat.field94f7,staring=state===76;
 cat.field94f7=word(phase+1);
 if(phase===0){
  cat.field94f9=cat.sm.state;cat.field94b5=cat.targetType=cat.field9503;
  if(staring)cat.field9733=word(w.random.next())%7;
  local(24);return;
 }
 const play=action=>playOddballzAction(sprite,action,-1,body);
 if(phase===1){
  if(redirectOddballzCuriousTarget(w,local,global))return;
  const {x,y}=w.resolveSprite(cat.field9503).middle;
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,66,x,y],body);
  play(404);play(staring?146:797);
 }
 if(cat.field94f7<=Math.trunc(word(cat.sliders[1].value)/26)+2){
  if(staring){
   play(216);
   if(roll(w)<80){
    lookAtOddballzSprite(w,cat.field9503,2000);sprite.fudgers[5].setTarget(stareOffsets[cat.field94f7]);
   }else{
    lookAtOddballzSprite(w,5,2000);sprite.fudgers[5].setTarget(0);
    cat.field94f7=word(cat.field94f7-1);
   }
  }else if(roll(w)<80)play(roll(w)<word(cat.sliders[7].value)?798:799);
  else{play(800);play(450);play(797);cat.field94f7=word(cat.field94f7-1);}
  return;
 }
 if(staring){play(148);sprite.fudgers[5].reset();}
 else play(roll(w)<word(cat.sliders[7].value)?801:800);
 if(roll(w)<50){cat.targetType=0;global(36);}
 else global(7);
}
