import {applyOddballzBaseResponse,changeOddballzGlobalMachine,groupedCatPredicate,isOddballzActionOnlyResponse,oddballzCatOut,setOddballzGlobal,startOddballzGrubTrick,targetPositionClass} from './states.js';
import {clearOddballzScript,playOddballzAction,playOddballzEmotionAnimation} from './script.js';
import {lookAtOddballzSprite} from './petting.js';
import {oddballzLollipopPredicate} from './food-targets.js';
import {reinforceOddballzCat} from './cat-reinforcement.js';
import {oddballzMindToy} from './toy-copies.js';

const collectionResponses=new Map([[195,30],[221,31],[222,32],[223,24]]);
// 10e0:3aa5 maps all 198 event numbers to the source sprite of the response.
// Each row ends at the inclusive upper bound of one jump-table run.
const sources=[
 [1,5],[12,1],[14,23],[21,5],[26,9],[31,10],[36,11],[44,14],
 [55,24],[66,16],[76,17],[87,18],[98,25],[108,19],[120,20],
 [139,21],[150,22],[160,23],[164,26],[173,8],[197,5],
];
const mayDivert=new Set([9,10,11,16,17,19,24,25,27]);
const pendingDirect=new Set([10,11,70,71,72,73,87,88,89,90,91,92]);
const windowEvents=new Set([1,7,8,20]);
// 3770..3798 supplies the target independently of the base response source.
const toyTargets=new Map([[56,16],[59,16],[67,17],[70,17],[75,17],[77,18],[80,18],
 [99,19],[102,19],[108,19],[109,20],[112,20],[120,20],[121,21],[124,21],[134,21]]);
const roll=w=>(w.random.next()<<16>>16)%101;

// 10b8:0220..0301 computes predicate 1, then predicate 8. The latter
// reads two more live sliders only if the first predicate failed.
function afraidOfToy(w){
 const s=w.cat.sliders;
 if((s[0].value>=50&&s[2].value>=50&&s[3].value>=50)||roll(w)<10)return true;
 return roll(w)<100-s[7].value&&roll(w)<Math.trunc((100-s[4].value)/2);
}

// Cat +3d4 (1178:1a25). A newly arrived toy cannot interrupt the inspection
// of a live grub. Store the two target words before clearing the script.
function inspectToy(w,type){
 const cat=w.cat,current=cat.targetType;
 if(cat.sm.state===30||current===type||cat.gs.state===17)return;
 if(current>=9&&current<=11&&w.resolveSprite(current).sm.state!==1)return;
 if(targetPositionClass(w,8)===3||cat.field94c3===type)return;
 cat.field94c3=type;cat.field94c1=type;
 if(cat.gs.state!==11)cat.field94c5=cat.gs.state;
 clearOddballzScript(cat.being.sprite,1,cat.being.body);
 setOddballzGlobal(w,11);
}

// 10e0:379f..39f4 evaluates both predicates even when the global-state
// table will decline the toy. The script clear can change the local state.
function reactToToy(w,type){
 const cat=w.cat,play=groupedCatPredicate(w,9),afraid=afraidOfToy(w),global=cat.gs.state;
 if(!(global===3&&cat.targetType===24)&&global!==5&&(global<7||global>13))return;
 const approach=play||(roll(w)<50&&!afraid&&cat.sliders[7].value<75);
 if(!approach){
  if(!afraid){inspectToy(w,type);return;}
  if(global===3&&roll(w)<75)return;
 }
 cat.targetType=type;
 const {body,sprite}=cat.being;
 clearOddballzScript(sprite,1,body);
 if(cat.sm.state===30){
  lookAtOddballzSprite(w,cat.targetType,3000);
  playOddballzAction(sprite,492,-1,body);
 }
 // 10e0:38fa..390f and 39ac. The alternate approach keeps this toy as the attack target.
 setOddballzGlobal(w,approach&&roll(w)<80?15:1);
}

// 1110:1af4, +588, through the local-state gates. The caller continues its
// ordinary post-response checks even when this virtual returns immediately.
export function applyOddballzSpecialResponse(w,packet){return specialResponse(w,packet);}
function specialResponse(w,packet,sourceToy){
 const {cat}=w,local=cat.sm.state;
 if(packet[2]===181||!oddballzCatOut(cat)||local===37||(local===35&&packet[1]!==18))return;
 if(local===30&&roll(w)>=Math.trunc(cat.sliders[0].value/2))return;
 if(local===101)return;
 const [source,event,id,,,priority]=packet,stored=cat.responsePacket;
 if(cat.field9273!==-1&&priority<stored[5]&&priority<100&&cat.emotionCooldown>0)return;
 if(cat.field9273===id&&cat.emotionCooldown>0&&stored[0]===source&&priority<100&&![214,91,92,95,93,94].includes(id))return;
 if([91,92,95].includes(cat.field9273)&&cat.gs.state===26)return;
 if(id===198&&local===68)return;
 const trick=id>=252&&id<=281,collection=collectionResponses.get(id);
 const playWithLightSwitch=id===226||id===227||id===228;
 const strongMood=id===192||id===243; // 1110:1e34, cases c0 and f3.
 const emotionOnly=isOddballzActionOnlyResponse(id)||[203,205,230,231,241,244,250].includes(id); // 1110:1e34 case cd joins 1f6e.
 // 1110:1e34 (decompiled.c 68935 to 69325) has a case for every response from 182 to 301, so nothing is refused here.
 {
  const ignoreLearning=(source===22&&[140,142,143,144,147,148,149].includes(event))||
   (source===21&&[121,123,124,125,126,133,134,139].includes(event))||
   (source===17&&[67,69,74].includes(event))||
   (source===25&&[88,90,91,95,96,97,98].includes(event))||
   (source===24&&[45,47,49].includes(event))||event===17||
   (source===9&&event===22)||(source===10&&event===27)||(source===11&&event===32);
  for(let i=0;i<7;i++)stored[i]=packet[i];
  if(id===250)cat.songResponseBox=sourceToy?.type===20?sourceToy:null;
  cat.emotionCooldown=112;
  if(!ignoreLearning&&event!==-2){cat.learningPacket=packet.slice();cat.learningCooldown=280;}
  // 1110:1e34. Cases bd and d7 modify the live XSliders before
  // handing their selected destination to the shared source-sprite tail.
  let next,target=source;
  if(collection!==undefined){
   // 1110:1e34, cases c3/dd/de/df. Fetch updates the two sliders before clearing the script.
   if(id===195){cat.sliders[11].add(20);cat.sliders[7].subtract(25);}
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=collection;
  }else if(id===182){
   // 1110:1f55 sets Energy on admission. Local 79 sets Fear after action 704.
   cat.sliders[11].setValue(0);cat.sliders[1].setValue(100);next=26;
  }else if(id===183){
   const fear=cat.sliders[7];
   if(fear.value<50)fear.setValue(70);else fear.add(10);
   clearOddballzScript(cat.being.sprite,1,cat.being.body);next=17;
  }else if(id===184){
   cat.sliders[11].setValue(10);cat.sliders[1].setValue(90);next=26;
  }else if(id===185){
   cat.sliders[11].setValue(20);cat.sliders[1].setValue(80);next=26;
  }else if(id===186){
   cat.sliders[11].setValue(30);next=26;
  }else if(id===187){
   // 1110:1e34 case bb finishes the interrupted script before snubbing its source.
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=10;
  }else if(id===206||id===207||id===208){
   // 1110:1f3a..1f6e writes Cat+902f, then Cat+8cfb.
   cat.sliders[11].setValue(id===207?0:20);cat.sliders[1].setValue(20);next=26;
  }else if(id===188){
   cat.sliders[11].setValue(50);next=26;
  }else if(id===189){
   if(event===70)clearOddballzScript(cat.being.sprite,2,cat.being.body);
   cat.sliders[11].setValue(60);next=26;
  }else if(id===190||id===191||strongMood||id===193||id===239||id===242){
   // 1110:1ee2 sets 70 for response 190 before the common fear decrease.
   cat.sliders[11].setValue(id===190?70:id===191?80:strongMood?100:90);
   cat.sliders[7].subtract(strongMood?50:25);next=26;
  }else if(id===198||playWithLightSwitch){
   if(playWithLightSwitch)cat.field94b3=26; // 1110:1e34 cases e2..e4 join c6 after targeting the switch.
   // 1110:1e34, case c6. Handle the source through the common target tail.
   cat.sliders[11].add(10);cat.sliders[7].subtract(10);
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=15;
  }else if(id===200){
   // 1110:1e34, case c8: raise slider 11, lower fear, then approach the source.
   cat.sliders[11].add(30);cat.sliders[7].subtract(25);
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=14;
  }else if(id===194||id===201||id===202){
   // Case ca overrides the destination sprite with the Slime Tube (24)
   // before joining 1110:213f. The stored Brain packet keeps its original source.
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=id===201?4:3;
   if(id===202)target=24;
  }else if(id===196||id===197){
   // 1110:1e34 cases c4/c5 use the same interruption and source-target handoff.
   clearOddballzScript(cat.being.sprite,1,cat.being.body);next=id===196?1:16;
  }else if(id===204){
   // 1110:2160 clears mode 1, then the common target tail enters idle.
   clearOddballzScript(cat.being.sprite,1,cat.being.body);next=5;
  }else if(id===211){
   // 1110:1af4 case d3 interrupts in mode zero before entering grooming.
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=12;
  }else if(id===212){
   // 1110:1e34 case d4 finishes the interrupted action before entering Resting.
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=8;
  }else if(id===213){
   // 1110:1af4 case d5, before the shared source and global-state handoff.
   cat.sliders[7].subtract(25);
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=13;
  }else if(id===214){
   // 1110:1e34 case d6. A loose Robo Pogo can hit the Cat without
   // counting as punishment from the player. The slider test reads +42.
   if(source===22||(source===21&&w.resolveSprite(21).field5b&&w.resolveSprite(21).held))
    reinforceOddballzCat(cat,2,w);
   if(cat.sliders[7].center>49)cat.sliders[7].add(25);
   next=18;
  }else if(id===224){
   cat.sliders[11].add(20);cat.sliders[7].subtract(25);
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=42;
  }else if(id===215){
   cat.sliders[11].setValue(80);cat.sliders[7].subtract(25);next=18;
  }else if(id===216){
   clearOddballzScript(cat.being.sprite,0,cat.being.body);
   // 1090:2013 returns its first argument for a negative signed remainder.
   const choice=(w.random.next()<<16>>16)%5;
   cat.field94c7=1+Math.max(0,choice);
   next=9;
  }else if(id===217){
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=19;
  }else if(id===199||id===218){
   // 1110:1e34 cases c7 and da (decompiled.c 69043 and 69207): finish the script, then ignore (global 11) or
   // blind (global 27) through the shared source tail.
   clearOddballzScript(cat.being.sprite,0,cat.being.body);next=id===199?11:27;
  }else if(emotionOnly){
   next=26;
  }else if(id===219){
   next=33;
  }else if(id===236){
   clearOddballzScript(cat.being.sprite,1,cat.being.body);
   next=38;
  }else if(id===251){
   cat.sliders[11].add(20);cat.sliders[7].subtract(20);
   clearOddballzScript(cat.being.sprite,0,cat.being.body);
   next=29;
  }else{
   clearOddballzScript(cat.being.sprite,0,cat.being.body);
   if(trick){startOddballzGrubTrick(w);return;}
   next=id===238?40:id===237?39:id===225?37:id===209?36:34;
  }
  if(target!==0){cat.field94b3=target;setOddballzGlobal(w,next);}
  return;
 }
}

// 2e6c..3063. Clear the live queue before Brain calls; those calls update
// learned selection history even for a losing slot. A tied priority retains
// the earlier winner. takePending consumes the sole group before any scoring.
export function selectOddballzCatEvent(cat,brain){
 const events=cat.events;
 let first=0;while(first<events.length&&events[first]===-1)first++;
 // An empty queue has nothing to snapshot. The live slots and toy ownership
 // are still cleared before the Brain can enqueue anything for the next tick.
 const snapshot=first===events.length?null:events.slice();
 const toys=cat.eventToys;
 if(toys)cat.eventToys=null;
 cat.events.fill(-1);
 if(brain.pendingCount!==0){
  const packet=brain.takePending();
  packet[0]=5;
  return packet;
 }
 if(snapshot===null)return null;
 let winner=null,priority=0,winningSlot=-1;
 for(let i=first;i<snapshot.length;i++){
  const event=snapshot[i];
  if(event===-1)continue;
  const packet=brain.chooseEvent(event);
  if(packet[5]>priority){winner=packet;priority=packet[5];winningSlot=i;}
 }
 if(winner===null||winner[2]===-1)return null;
 winner[0]=sources.find(([last])=>winner[1]<=last)[1];
 // The native source word identifies one toy. With copies, keep the physical sprite of the winning slot.
 const toy=toys?.[winningSlot];
 if(toy?.type===winner[0]){
  sourceToys.set(winner,toy);
  oddballzMindToy(cat,toy);
 }
 return winner;
}
const sourceToys=new WeakMap();

// 2e37..39f4. Each winning response runs before its target-specific reaction.
// A state transition can suppress that reaction on the same tick.
export function processOddballzCatEvents(w){
 const {cat,brain}=w,next=cat.gs.next;
 const packet=selectOddballzCatEvent(cat,brain);
 if(packet===null)return;
 const [source,event,id]=packet,pending=event===-2;
 if(id>=0&&id<=178){
  if(cat.gs.state===28&&id!==101&&!(pending&&cat.sm.state===83&&cat.field93a3))return;
  const divert=pending?roll(w)<20&&!pendingDirect.has(id):mayDivert.has(source)&&roll(w)<20&&id<87;
  if(divert){
   cat.field9283=packet.slice();
   setOddballzGlobal(w,25);
   return;
  }
  applyOddballzBaseResponse(w,packet);
 }else if(id>=181&&id<302)specialResponse(w,packet,sourceToys.get(packet));
 if(pending)return;
 const global=cat.gs.state,local=cat.sm.state;
 if(global===28||global===41||global===27)return;
 if((global===16||global===1)&&(cat.targetType===12||cat.targetType===13))return;
 if(cat.gs.next!==next||local===101)return;
 if(local===30&&roll(w)>=cat.sliders[0].value)return;
 if(event===45||event===48){
  // 10e0:32ed..3444. An ongoing local25 walk to the tube takes priority.
  if(local===25&&cat.field94b5===24)return;
  const {sprite,body}=cat.being;
  if(groupedCatPredicate(w,12)){
   cat.field94f1=(cat.field94f1+1)<<16>>16;
   clearOddballzScript(sprite,1,body);
   if(cat.sm.state===30){lookAtOddballzSprite(w,24,3000);playOddballzAction(sprite,492,-1,body);}
   cat.targetType=24;setOddballzGlobal(w,3);
  }else if(groupedCatPredicate(w,9)&&roll(w)<50&&cat.sm.state!==30){
   clearOddballzScript(sprite,1,body);cat.targetType=24;setOddballzGlobal(w,15);
  }else inspectToy(w,24);
  return;
 }
 if(event===88||event===90){
  // 10e0:3447..3527. Only the winning Brain packet reaches this decision.
  cat.field94f1=(cat.field94f1+1)<<16>>16;
  if(!oddballzLollipopPredicate(w,13)||!groupedCatPredicate(w,12)){inspectToy(w,25);return;}
  const {sprite,body}=cat.being;
  clearOddballzScript(sprite,1,body);
  if(cat.sm.state===30){lookAtOddballzSprite(w,25,3000);playOddballzAction(sprite,492,-1,body);}
  setOddballzGlobal(w,4);return;
 }
 // 10e0:32af. The music stopped. Interrupt only the current singing
 // reaction, after the winning packet has had its own chance to redirect.
 if(event===118){
  if(local===79&&cat.field9273===250){
   clearOddballzScript(cat.being.sprite,0,cat.being.body);setOddballzGlobal(w,5);
  }
  return;
 }
 // 10e0:36ad..374c. Pose after a retail photograph if the Cat is awake,
 // on the stage, and its slider1 roll succeeds.
 if(event===9){
  if(local!==30&&w.retail&&targetPositionClass(w,8)!==3&&roll(w)<cat.sliders[1].value){
   const {sprite,body}=cat.being;
   clearOddballzScript(sprite,1,body);playOddballzAction(sprite,983,-1,body);setOddballzGlobal(w,5);
  }
  return;
 }
 // 10e0:352a..367e. Fire's shelf and loose pickup events share this case.
 if(event===140||event===142){
  if(cat.sliders[7].value<50||targetPositionClass(w,8)===3)return;
  const {sprite,body}=cat.being;
  clearOddballzScript(sprite,1,body);
  if(cat.sm.state===30){lookAtOddballzSprite(w,22,3000);playOddballzAction(sprite,492,-1,body);}
  cat.targetType=22;
  if(cat.sliders[7].value>80){setOddballzGlobal(w,17);return;}
  lookAtOddballzSprite(w,22,3000);
  const startle=roll(w)>=50;
  if(startle)playOddballzEmotionAnimation(cat,1,w);
  playOddballzAction(sprite,startle?547:548,-1,body);setOddballzGlobal(w,5);
  return;
 }
 const toy=toyTargets.get(event);
 if(toy!==undefined){reactToToy(w,toy);return;}
 // 10e0:3681 clears the script before sending state 20 directly to the global machine.
 if(windowEvents.has(event)){
  clearOddballzScript(cat.being.sprite,1,cat.being.body);
  changeOddballzGlobalMachine(w,20);
 }
}
