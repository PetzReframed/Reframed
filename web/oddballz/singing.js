import {ODDBALLZ_OPCODES as OP,oddballzLayerHasFrame,playOddballzAction,playOddballzLayeredAction,pushOddballzScript,stepOddballzScript} from './script.js';
import {setupOddballzTargetAction} from './states.js';

const word=n=>n<<16>>16;
const draw=w=>word(w.random.next());
const roll=w=>draw(w)%101;

// 10e8:1d8f. Only global entry requests the tip and changes the local state.
export function stepOddballzGlobalSinging(w,enter,changeLocal){
 if(!enter)return;
 if(w.resolveSprite(30)?.field7f73)w.resolveSprite(30).showTip?.(9100);
 changeLocal(86);
}

// 10e8:2854. Each of five songs arranges four phrases from the three
// eight-note rows. A cue outside its phrase returns to global idle.
const phrases=[[0,0,0,1],[0,1,0,1],[0,0,1,0],[0,0,1,1],[0,0,1,2]];
function singCue(w,cues,changeGlobal){
 const {cat}=w,{sprite,model,body}=cat.being;
 let beat=0;
 while(!(cues&(1<<(8+beat))))beat++;
 if(beat===0)cat.field93e7=word(cat.field93e7+1);
 let action=764;
 if(!cat.field94df){
  const phrase=phrases[cat.field9809-1]?.[cat.field93e7-1];
  if(phrase===undefined){changeGlobal(5);action=cat.songNotes[0];}
  else action=cat.songNotes[8*phrase+beat];
 }
 playOddballzLayeredAction(sprite,action,-1,1,0,body);
 if(!oddballzLayerHasFrame(sprite,1)&&model.vocalType===2)playOddballzLayeredAction(sprite,857,-1,1,1,body);
}

// 10e8:1e37..2853. Sound comes from the selected layer's SCP verbs.
export function stepOddballzSingASong(w,enter,leave,changeGlobal){
 const {cat}=w,{sprite,body,model}=cat.being;
 if(enter){
  cat.field94e1=roll(w)<50?775:776;
  if(model.singType===1&&roll(w)<75)cat.field94e1=879;
  cat.field94df=Number(roll(w)<10);cat.field9809=0;cat.field93a3=0;
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(cat.field93a3&&(sprite.cues&0xff00))singCue(w,sprite.cues,changeGlobal);
 if(!(result&1))return;
 if(roll(w)<20&&cat.field9809){setupOddballzTargetAction(w,5,147,1);changeGlobal(7);return;}
 cat.field93e7=0;cat.field9809=draw(w)%5+1;
 cat.songNotes??=new Int16Array(24);
 for(let i=0;i<24;i++)cat.songNotes[i]=draw(w)%9+870;
 cat.field93a3=1;
 if(roll(w)<10)pushOddballzScript(sprite,[OP.lookAtUser],body);
 else if(roll(w)<10)pushOddballzScript(sprite,[OP.lookAtRandomPt],body);
 const play=action=>playOddballzAction(sprite,action,-1,body);
 play(cat.field94e1);
 if(roll(w)<75)play(714);
 for(let n=0;n<3;n++)play(cat.field94e1);
 play(459);play(216);
 if(roll(w)<20)play(216);
 if(roll(w)<75)pushOddballzScript(sprite,[OP.lookFoward],body);
}
