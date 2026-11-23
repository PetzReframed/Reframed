import {oddballzCreaturePetBall} from './creature.js';
import {clearOddballzScript} from './script.js';
import {reinforceOddballzCat} from './cat-reinforcement.js';
import {pushOddballzDriftingCat} from './flying.js';
import {isOddballzCollectionActivity} from './gathering.js';
import {isOddballzWrestleTarget} from './cat-attachment.js';

const shakeEvents=new Map([[5,0x10],[9,0x17],[10,0x1c],[11,0x21],
 [16,0x3d],[17,0x48],[18,0x52],[19,0x68],[20,0x72],[21,0x7e],[22,0x91],[23,0x9c],[24,0x33],[25,0x5d]]);
const signedWord=value=>value<<16>>16;
// These normal activities have verified exit handlers when +208 enters petting.
// The original shares its coat-contact path across them.
// GS2 (1198:0596) releases the carried object from the mouth on exit.
// GS3 (10d0:00d8) runs only on entry. Its current local owns the feeding
// exit, including the bowl's depth; a completed swallow retains its owner.
// GS39/40 (10d8:116e/130d) leave through the current local's normal cleanup.
// GS23 (1170:191a) runs on entry only; its ride local (1170:1a20)
// restores depth, stops rotation drift and releases aim when it leaves.
// GS16 (10c8:0043) is entry-only. Its catch, hold and wrestling locals
// each run their ordinary attachment cleanup when petting enters local 47.
// GS14 (1178:128f) restores body controllers and gaze when the player
// strokes a creature following its target. The gait local releases its aim.
// GS19 restores its body controllers. Local 62 (1180:10a1) releases
// swallowed items on cue 3 only; leaving it for petting keeps them inside.
// Toy inspection (1178:18d4 / 1917) has no exit work. Its saved
// previous activity is resumed only when action 698 finishes normally.
// Singing (10e8:1d8f / 1e37) has no leave work. The regular stroke
// can reward the Pop Box song before entering petting.
// Sprayed (1180:0d3b) clears coat fuzz and settles repeated Snow hits on exit.
// GS34 enters the Gravitron push reaction (1138:13c8). Its local 91
// clears +9635 on leave; 10e0:0000 still requires a free player hand.
const pettableActivities=new Set([2,3,5,7,8,9,10,11,12,13,14,15,16,17,18,19,23,29,34,36,37,39,40]);

// 10e0:052f (+20c) collects twenty Cursor middles. The following update
// examines the completed block without acquiring another Cursor position.
export function updateOddballzCursorMotion(w,queueEvent,expireEmotion){
 const {cat}=w,directions=cat.cursorDirections;
 if(cat.field93ab<20){
  const middle=w.resolveSprite(5).middle,x=signedWord(middle.x),y=signedWord(middle.y);
  if(x===cat.field93d5&&y===cat.field93d7){
   cat.field93d9=signedWord(cat.field93d9+1);
   if(cat.field93d9>0&&cat.field93d9%0x9d8===0)queueEvent(cat,0x15);
  }else cat.field93d9=0;
  directions[cat.field93ab]=Number(x>=cat.field93d5)+2*Number(y>=cat.field93d7);
  cat.field93d5=x;cat.field93d7=y;cat.field93ab++;
  return;
 }
 cat.field93ab=0;cat.field917b=1;
 let shortChanges=0,repeats=0;
 for(let i=1;i<20;i++){
  if(directions[i]===directions[i-1]){repeats++;continue;}
  if(repeats<4)shortChanges++;
  repeats=0;cat.field917b=0;
 }
 if(shortChanges<10||cat.sm.state===0x36||cat.gs.state===6)return;
 // Port addition (units.js): another creature in the hand is not this one being shaken; it counts as the bare hand.
 const held=w.list.find(owner=>owner.field5b&&owner.held);
 const type=(held?.type===8&&held!==cat&&w.allUnits?.length>1?0:held?.type)||5;
 if(cat.sm.state===0x4f&&[0xd6,0x5b,0x5f,0x5c,0x5d].includes(cat.field9273))return;
 if(type===8){
  cat.field94df=1;
  // ScriptSprite Fudgers begin at +26df, stride 122h. The native +ca
  // LONG accessor tests banks 49, 50 and 51 in that order.
  for(let bank=49;bank<=51;bank++){
   if(cat.being.sprite.fudgers[bank].value===100){expireEmotion(w,0x24+bank-49);return;}
  }
 }else if(type>=9&&type<=11&&cat.sm.state===0x63){
  clearOddballzScript(cat.being.sprite,0,cat.being.body);
 }else if(shakeEvents.has(type))queueEvent(cat,shakeEvents.get(type));
}

// Cat +208 (10e0:0000) also accepts contact during ordinary emotional actions. The caller owns
// 10c0:28a9's activity gates and the preceding +20c hand-motion dispatch.
// 10e0:0000 and 5bc5 build the same local packet. Its event and cooldown
// words are unwritten, in contrast to an ordinary selected Brain response.
export function interruptOddballzFrozen(w,changeGlobal){
 const {cat}=w;
 cat.responsePacket=[5,undefined,95,100,-1,100,undefined];
 clearOddballzScript(cat.being.sprite,2,cat.being.body);changeGlobal(w,26);
}
export function tryOddballzIdlePetting(w,changeGlobal,enterMagnetContact){
 const {cat,shell}=w;
 const emotional=cat.gs.state===26&&cat.sm.state===79;
 // 10c0:2ddc..2ead admits +208 again once all three Grubs are hidden.
 // Local 7 can still be chewing after its cue returned the captured Grub.
 const finishingGrub=cat.gs.state===1&&cat.sm.state===7&&cat.targetType>=9&&cat.targetType<=11;
 // GS1 restores gaze on exit. The stalking prelude (10b0:04bd) has no
 // exit work; stalking (10b0:063b) restores head tilt before the coat stroke.
 const attackApproach=cat.gs.state===1&&(cat.sm.state===1||cat.sm.state===2||cat.sm.state===24||cat.sm.state===25);
 // Pouncing (10b0:0ca1) releases its attachment on exit to petting.
 // Only a transition to holding or eating can retain the captured target.
 const pouncing=cat.gs.state===1&&cat.sm.state===3;
 // Local 5 (10c8:0963) grips a physical toy at ball 66. Its leave handler
 // at 0bcf releases the saved toy when a coat stroke interrupts the attack.
 const holdingToy=cat.gs.state===1&&cat.sm.state===5&&cat.targetType>=16&&cat.targetType<=25&&cat.attachedType===cat.targetType;
 // 10c8:12ff releases the captured target when +208 interrupts wrestling.
 const wrestlingTarget=cat.gs.state===1&&cat.sm.state===6&&cat.attachedType===cat.targetType&&isOddballzWrestleTarget(cat.targetType);
 // 10c8:1822 (throwing) releases the attached target through +358 on
 // exit. If cue 5 has already thrown it, the same exit skips that push.
 const throwingTarget=cat.gs.state===1&&cat.sm.state===8;
 // Approach (1190:0260) sends a distant toy to locomotion 24/25. The
 // ordinary gait leave restores aim. Self-feeding (1190:073f) releases
 // its mouth attachment. The global leave (1190:0052) restores toy depth.
 const feedingOnLollipop=cat.gs.state===4&&cat.targetType===25&&[24,25,44,45].includes(cat.sm.state);
 if(!pettableActivities.has(cat.gs.state)&&!isOddballzCollectionActivity(cat.gs.state)&&!emotional&&!attackApproach&&!pouncing&&!finishingGrub&&!holdingToy&&!wrestlingTarget&&!throwingTarget&&!feedingOnLollipop&&cat.gs.state!==38&&cat.sm.state!==101)return;
 const shelf={...w.resolveSprite(1).rect},middle={...cat.middle};
 if(oddballzCreaturePetBall(cat.being,shell)===-1)return;
 if(cat.z===-20000&&middle.x>=shelf.left&&middle.x<=shelf.right&&middle.y>=shelf.top&&middle.y<=shelf.bottom)return;
 if(cat.gs.state===38){
  if(cat.sm.state!==96){
   if(signedWord(w.random.next())%101<2)enterMagnetContact(w);
   else pushOddballzDriftingCat(w,5);
  }
  return;
 }
 if(cat.sm.state===101)return interruptOddballzFrozen(w,changeGlobal);
 if(cat.sm.state===0x4f&&[0xd6,0x5b,0x5f,0x5c,0x5d].includes(cat.field9273))return;
 // 1130:06ab scans the physical held word +7e43. The left-press claim
 // at +7e53 can already be set and does not veto a stationary touch.
 if(w.list.some(owner=>owner.field5b&&owner.held))return;
 cat.petBalls??=new Int16Array(3);cat.petStrengths??=new Int16Array(3);
 cat.petBalls.fill(-1);cat.petStrengths.fill(0);
 reinforceOddballzCat(cat,1,w);
 clearOddballzScript(cat.being.sprite,1,cat.being.body);
 cat.field9457=Number(cat.gs.state===8);
 changeGlobal(w,6);
}

// Ongoing +208 branch: WORDs +9459..5d retain three contacted balls,
// +945f..63 their strengths. 10e0:0423 clears 67 base-ball fuzz WORDs.
export function updateOddballzPettingCoat(cat,shell){
 const hit=oddballzCreaturePetBall(cat.being,shell),balls=cat.petBalls,strengths=cat.petStrengths;
 if(hit!==balls[0]&&![37,14,15,27,28].includes(hit)){
  balls.copyWithin(1,0,2);strengths.copyWithin(1,0,2);balls[0]=hit;
 }
 strengths[0]++;
 if(strengths[0]>8)strengths[0]-=2;
 for(let i=1;i<3;i++){strengths[i]--;if(strengths[i]<0)strengths[i]=0;}
 const fuzz=cat.being.model.extraFuzz;
 fuzz.fill(0,0,67);
 for(let i=0;i<3;i++)if(balls[i]!==-1)fuzz[balls[i]]=strengths[i];
}
