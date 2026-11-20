import {ODDBALLZ_OPCODES as OP,playOddballzAction,pushOddballzScript,stepOddballzScript} from './script.js';

const word=n=>n<<16>>16;
const roll=(w,range)=>word(w.random.next())%range;

// 1148:0052, global 37. The two locals share the phase counter.
export function enterOddballzScary(w,local,global){
 w.cat.field94f7=0;w.cat.field94f9=0;
 if(!w.retail){global(5);return;}
 local(roll(w,2)===0?93:94);
}

// 1148:00f0 and 04c2. The script's completion bit advances each phase.
export function stepOddballzScary(w,state,enter,leave,local,global){
 const {cat,stage}=w,{sprite,body}=cat.being;
 if(state===93&&enter)cat.field94f7=0;
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 const phase=cat.field94f7;
 cat.field94f7=word(phase+1);
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(state===94){
  if(phase===0)play(roll(w,101)<50?834:833);
  else if(phase===1)global(roll(w,101)<Math.trunc(word(cat.sliders[0].value)/2)?37:7);
  return;
 }
 switch(phase){
 case 0:
  cat.field9735=roll(w,2);
  play(cat.field9735===0?838:837);
  break;
 case 1:
 case 3:{
  const r=cat.being.publishedRect;
  if(Math.max(0,r.left)<Math.min(stage.width,r.right)&&Math.max(0,r.top)<Math.min(stage.height,r.bottom)){
   play(phase===1?532:35);cat.field94f7=phase;
  }
  break;
 }
 case 2:{
  const left=cat.field9735===0,edge=left?0:stage.width;
  body.state[9]=left?-64:64;
  const y=word(roll(w,Math.trunc(stage.height/2))+Math.trunc(stage.height/4));
  w.centreCat(word(edge+(left?-1:1)*cat.baseSize.width),y);
  if(roll(w,101)<50){
   pushOddballzScript(sprite,[OP.alignBallToPtSetup,66,word(edge+(left?100:-100)),y],body);
   play(836);
  }else{cat.field94f7=5;play(835);}
  break;
 }
 case 4:
  if(roll(w,101)<Math.trunc(word(cat.sliders[1].value)/2))cat.field94f7=2;
  else play(835);
  break;
 case 5:
  cat.field94f7=0;local(94);
  break;
 }
}
