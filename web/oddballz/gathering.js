import {detachOddballzCatTarget} from './cat-attachment.js';
import {playOddballzAction,stepOddballzScript} from './script.js';

const word=value=>value<<16>>16;
const transformerEntryTargets=[9,10,11,17,18,19,20,21,22,23,24,25];
const transformerCarryTargets=[9,10,11,22,19,18,17,21,20,23,24,25];

// These activities pursue physical objects and detach the Cat's target on exit.
export function isOddballzCollectionActivity(state){
 return state===24||state===30||state===31||state===32||state===42;
}

function outsideShelf(w,type){
 const holder=w.resolveSprite(type).holder;
 return holder==null||(holder!==w.resolveSprite(1)&&holder!==w.resolveSprite(3));
}

// 1198:07f4, GS42. The Cat needs both a target and an available Transformer.
export function stepOddballzTransformerGathering(w,enter,leave,local,global){
 if(!enter){if(leave)detachOddballzCatTarget(w);return;}
 if(!w.retail){global(5);return;}
 const hasTarget=transformerEntryTargets.some(type=>outsideShelf(w,type));
 if(!outsideShelf(w,16)||!hasTarget){global(5);return;}
 const {cat}=w;
 cat.field9503=16;w.resolveSprite(cat.field9503).field7e67=0;
 cat.field94b5=cat.field9503;cat.targetType=cat.field9503;cat.field94f9=0;local(24);
}

// 1128:0442. After pickup the Cat checks the Grubs first, then the toys
// in a different order. Only the toy branch rejects the Funnel as holder.
export function oddballzTransformerCarryTarget(w){
 return transformerCarryTargets.find(type=>outsideShelf(w,type)&&
  (type<=11||w.resolveSprite(type).holder==null||w.resolveSprite(type).holder!==w.resolveSprite(4)));
}

// 10c0:07fa. These words belong to the Cat, across selected-egg setup.
export function createOddballzGatheringMemory(){
 return {field94fb:0,field94fd:0,field94ff:-1,field9501:-1,field9503:0,
  field9505:new Int16Array(38),field9551:new Int16Array(76).fill(-1),field95e9:new Int16Array(38)};
}

// GS24, 1128:0000. The stage rectangle is published at 11a0:40ab..40d9.
export function stepOddballzGathering(w,enter,leave,local){
 if(!enter){
  if(leave)detachOddballzCatTarget(w);
  return;
 }
 const {cat,stage}=w;
 cat.field9503=0;cat.field94fb=0;
 const cap=()=>Math.trunc(word(cat.sliders[5].value)/5);
 cat.field94fd=cap()<3?3:cap();
 const coordinate=size=>{
  const half=Math.trunc(word(size)/2),random=word(w.random.next());
  if(!half)throw Error('Gathering requires a nonzero half-stage dimension.');
  return word(random%half+half-Math.trunc(half/2));
 };
 const y=coordinate(stage.height),x=coordinate(stage.width);
 cat.field94ff=x;cat.field9501=y;
 cat.field9505.fill(0);cat.field9551.fill(-1);
 cat.field94f7=0;cat.field94f9=0;local(69);
}

// 1128:23f4. GS31 and GS32 share this receiver. Neither writes the GS24 limit.
export function stepOddballzMakeAMessOrEatEverything(w,enter,leave,local){
 if(enter){
  const {cat}=w;
  cat.field94fb=0;cat.field9503=0;cat.field9505.fill(0);cat.field95e9.fill(0);
  local(69);
 }else if(leave)detachOddballzCatTarget(w);
}

// 1128:30c4 (+528) checks distance to the recorded middle; 3233 (+52c)
// checks the visited word. A moved toy can have another record later in the bank.
function remembersTarget(w,type){
 const {cat}=w;
 for(let slot=0;slot<38;slot++){
  if(cat.field9505[slot]!==type)continue;
  if(cat.gs.state!==24){
   if(cat.field95e9[slot])return true;
   continue;
  }
  const {x,y}=w.resolveSprite(type).middle,at=slot*2;
  const dx=word(x)-cat.field9551[at],dy=word(y)-cat.field9551[at+1];
  if(Math.sqrt(Math.fround(dx*dx+dy*dy))<64)return true;
  cat.field9505[slot]=0;cat.field9551[at]=-1;cat.field9551[at+1]=-1;
 }
 return false;
}

// Cat +530, 1128:3271. Once full, the original retains all earlier entries.
export function markOddballzGatheringTargetVisited(cat){
 const slot=cat.field9505.indexOf(0);
 if(slot>=0){cat.field9505[slot]=cat.field9503;cat.field95e9[slot]=1;}
}

// Local 69, 1128:0191. The script advances on entry and subsequent ticks.
export function stepOddballzGatheringDecide(w,enter,leave,local,global){
 if(leave)return;
 const {cat}=w,{sprite,body}=cat.being;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 playOddballzAction(sprite,450,-1,body);
 const candidates=[];
 for(let type=16;type<=26;type++){
  const remembered=remembersTarget(w,type);
  const holder=w.resolveSprite(type).holder;
  if(holder!=null&&(holder===w.resolveSprite(1)||holder===w.resolveSprite(3)||holder===w.resolveSprite(4)))continue;
  if(!remembered)candidates.push(type);
 }
 if(!candidates.length){global(7);return;}
 const previous=word(cat.field94fb);
 cat.field94fb=word(previous+1);
 if(previous>=word(cat.field94fd)){global(7);return;}
 const index=word(w.random.next())%candidates.length;
 if(index<0)throw Error('Gathering selection precedes the native candidate array.');
 cat.field9503=candidates[index];cat.field94b5=cat.targetType=cat.field9503;
 cat.field94f9=cat.sm.state;local(24);
}
