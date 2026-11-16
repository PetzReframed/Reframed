// The creature's state machines and the states milestone 6 runs (ODDBALLZ.WAD; addresses are Ghidra selector:offset):
// the program's creature (CatSprite, PETZ\CATSPRT.CPP) has a global state machine (-0x736b, GlobalCatStateMachine,
// vtable 10c0:5360) and a state machine of its own (+0x7f73, state at +0x7fad), both XSTATE.CPP's StateMachine
// (segment 1088). A global state's handler is the creature's virtual 0x260 + 4 n (10c0:0158), a state's its own
// table's (10c0:3c0b); each is called with (enter, leave): (1, 0) once on entering, (0, 1) once on leaving, (0, 0)
// on every update. Ported here: the egg global state (0x1c, 10d8:0000) with the creature's states in its egg (inEgg
// 0x54, 10d8:0386) and hatching (exitEgg 0x53, 10d8:0626). Every other global state is the brain (milestone 7) and
// runs the stand-in of milestone 5 (passTheTime's last choice) in state 0x15.
import {playOddballzAction,stepOddballzScript,clearOddballzScript} from './script.js';
import {ODDBALLZ_PASS_THE_TIME} from './creature.js';
import {oddballzEggOut,wobbleOddballzEgg,openOddballzEgg,putOddballzSpriteAway} from './egg.js';
const fail=message=>{throw Error(message);};
export const ODDBALLZ_GLOBAL=Object.freeze({idling:5,petting:6,lazy:9,emotional:0x1a,egg:0x1c});
export const ODDBALLZ_STATE=Object.freeze({passTheTime:0x15,dangling:0x23,postDangling:0x24,suckedIntoFunnel:0x25,enterEgg:0x52,exitEgg:0x53,inEgg:0x54,jumpInFunnel:0x55});
// 1088:05dc / 07ec: a state machine: its state (+0x3a), the one it is going to (+0x3c), the last ten (+0x3e), and the
// flags of a change under way (+0x5e entering, +0x60 leaving).
export const createOddballzStateMachine=()=>({state:0,next:0,history:new Int16Array(10),entering:0,leaving:0});
// 1088:07ec: leave the state (handler(0, 1)), then enter next (handler(1, 0)). Asked for while a state is being entered
// (that state's enter asks for another), the state just entered is left again first.
export function setOddballzState(m,next,handler){
 if(m.entering===0){m.leaving=1;m.next=next;handler(m.state,0,1);m.leaving=0;m.history.copyWithin(1,0,9);m.history[0]=next;m.state=next;m.entering=1;}
 else{m.entering=0;m.leaving=1;m.next=next;handler(m.state,0,1);m.leaving=0;m.entering=1;m.history.copyWithin(1,0,9);m.history[0]=next;m.state=next;}
 handler(m.state,m.entering,m.leaving);m.entering=0;
}
// 1088:09e9: an update of the state (handler(entering, leaving), both 0 outside a change).
export const tickOddballzState=(m,handler)=>handler(m.state,m.entering,m.leaving);

// The creature (the parts milestone 6 runs). Made at start-up by 10c0:4a16: hidden, held by the egg sprite, in its egg
// (-0x6e61), global state egg. being: what milestone 5 draws and moves (creature.js), made when an egg hatches (10c0:1408
// loads the egg's creature); null before the first. sprite: its script sprite, made once at start-up (1068:10d0: the
// table of 150 random numbers), so a creature loaded later does not draw them again.
export function createOddballzCat(){
 return{type:8,gs:createOddballzStateMachine(),sm:createOddballzStateMachine(),inEgg:1,request:0,out:0,ticks:0,justHatched:0,age:0,fear:0,
  tray:-1,slot:-1,code:null,shown:0,holder:'egg',z:0,being:null,events:new Int16Array(10).fill(-1),heard:[],active:0,dangling:0,trace:null};
}
// 10e0:2a94: an event for the brain (ten places; full: MessageBeep and "### WARNING: Too many events in one frame").
export function queueOddballzEvent(cat,event){
 const at=cat.events.indexOf(-1);if(at<0){cat.heard.push(['warning','too many events',event]);return;}
 cat.events[at]=event;cat.heard.push(['event',event]);
}
const note=(cat,...what)=>{if(cat.trace)cat.trace.push(what);};
// 10d8:10d5 (virtual +0x24c): the creature is not out while it is in or entering its egg, or hatching and not yet out.
export const oddballzCatOut=cat=>!(cat.sm.state===0x52||cat.sm.state===0x54||cat.sm.state===0x55||(cat.sm.state===0x53&&cat.out===0));

// The world these take: {cat, egg, crate, shell, stage, random, cursor(base, reset), loadCreature(code) (10c0:1408: the
// egg's creature made into cat.being, at the egg's middle), screenSaver: false, retail: true, note(...)}.
function setState(w,next){setOddballzState(w.cat.sm,next,(state,enter,leave)=>stateHandler(w,state,enter,leave));}
export function setOddballzGlobal(w,next){setOddballzState(w.cat.gs,next,(state,enter,leave)=>globalHandler(w,state,enter,leave));}
function globalHandler(w,state,enter,leave){
 if(state===0)return;
 if(state===ODDBALLZ_GLOBAL.egg)return globalEgg(w,enter,leave);
 // The brain's global states (milestone 7): the stand-in.
 if(enter)setState(w,ODDBALLZ_STATE.passTheTime);
}
function stateHandler(w,state,enter,leave){
 switch(state){
  case 0:return;
  case ODDBALLZ_STATE.inEgg:return inEgg(w,enter,leave);
  case ODDBALLZ_STATE.exitEgg:return exitEgg(w,enter,leave);
  case ODDBALLZ_STATE.passTheTime:return passTheTime(w,enter,leave);
  default:fail(`The creature's state ${state} is not ported.`);
 }
}
// The egg global state (10d8:0000). Entering it: the request (-0x6e69) is taken and cleared, the creature stops looking
// at a sprite (+0xdc, recorded); request 0 with the creature in its egg: an egg out of every holder is moved to the stage's
// middle, then inEgg; out of its egg: enterEgg (milestone 6's funnel step, not ported yet).
function globalEgg(w,enter,leave){
 const {cat,egg,stage}=w;
 if(!enter)return;
 const request=cat.request;cat.request=0;note(cat,'stop looking at a sprite');
 if(request!==0)fail(`The egg global state's request ${request} is not ported.`);
 if(!cat.inEgg)fail('Entering the egg (enterEgg) is not ported.');
 if(egg.holder===null)w.moveEgg(Math.trunc((stage.width-0)/2)+0,Math.trunc((stage.height-0)/2)+0);
 setState(w,ODDBALLZ_STATE.inEgg);
}
// inEgg (10d8:0386). Entering: hidden, held by the egg, the egg's tray and slot kept (-0x6e5f, -0x6e5d). Each update:
// the interpreter once; then, with probability 2 in 101 (rand() % 101 <= 1), while an egg is out: the creature's
// emotion 12 (recorded), the egg wobbles, and when the egg is not falling into the funnel and the creature is not too
// fearful (its Fear slider below 50, or the Starter Kit) and nobody holds the egg (10c0:4cd4), it hatches (exitEgg).
function inEgg(w,enter,leave){
 const {cat,egg,shell,random}=w;
 if(enter){cat.shown=0;cat.holder='egg';cat.tray=shell.eggTray;cat.slot=shell.eggSlot;note(cat,'in egg');}
 if(leave)return;
 if(cat.being)stepOddballzScript(cat.being.sprite,cat.being.body);
 if(1<random.next()%101&&!w.screenSaver)return;
 if(!oddballzEggOut(w.crate))return;
 note(cat,'emotion',0xc);wobbleOddballzEgg(egg,random);note(cat,'fear slider +0x18',1);
 if(egg.falling)return;
 const c=random.next()%101<(w.retail?1:0)?5:20;
 // (Port's limit: an egg whose creature the port cannot draw yet stays shut; w.canHatch.)
 if(c!==0&&(cat.fear<50||!w.retail||w.screenSaver)&&!(egg.shown&&egg.held)&&w.canHatch(egg.code))setState(w,ODDBALLZ_STATE.exitEgg);
}
// exitEgg (10d8:0626). Entering: the egg's creature is loaded (10c0:1408), held by nothing, z 0, its middle on the egg's,
// action 152 (0x98) played, its name shown (the text sprite, recorded), the egg may not be taken and opens ("DroppedA"),
// "just hatched" (-0x6d7f). Leaving: the egg may be taken again. Each update (the first right after entering): on the
// second, what it is playing is dropped (1068:3c8d mode 2) for its first moment, played without transitions (+0xa4):
// action 0x3fc for a creature of age 0 (0x3f0 in the Starter Kit; else 720 (0x2d0) one time in three, or 0x3f0 or
// 0x3f2, 1090:1f6d) and, one time in five (retail), action 347 (0x15b); on the third it is shown; on the fourth two fudgers move
// (recorded); while its egg still holds it, its middle is the egg's;
// at cue 0 it is out: the egg is put away, and a creature of age 0 becomes age 1 and goes to the global state lazy (9);
// when its scripts are done, global state idling (5) with event 0x2b (or a remembered event's emotional state).
function exitEgg(w,enter,leave){
 const {cat,egg,random}=w;
 if(enter){
  cat.out=0;w.loadCreature(egg.code);cat.holder=null;cat.z=0;w.centreCat(egg.middle.x,egg.middle.y);
  playOddballzAction(cat.being.sprite,0x98,-1,cat.being.body);note(cat,'name shown',cat.tray,cat.slot);
  cat.ticks=0;egg.takeable=0;openOddballzEgg(egg);cat.justHatched=1;
 }
 if(leave){egg.takeable=1;return;}
 // (Entering goes on to an update at once, as the handler does.)
 const sprite=cat.being.sprite,body=cat.being.body;
 if(cat.ticks===1){
  // +0xa4 (1068:714e) sets +0x26bb: the next action is played without transitions.
  note(cat,'scale fudgers',-100);clearOddballzScript(sprite,2,body);sprite.quiet=1;
  if(!w.retail)playOddballzAction(sprite,0x3f0,-1,body);
  else if(cat.age===0)playOddballzAction(sprite,0x3fc,-1,body);
  else{const a=random.next()%101<0x21?0x2d0:(random.next()%2===1?0x3f2:0x3f0);playOddballzAction(sprite,a,-1,body);}
  if(random.next()%101<0x14&&w.retail)playOddballzAction(sprite,0x15b,-1,body);
 }else if(cat.ticks===2){cat.shown=1;note(cat,'after showing (+0x5b4)');}
 else if(cat.ticks===3)note(cat,'fudgers',9,-100,1500,90,7);
 cat.ticks++;
 if(sprite.cues&1){
  cat.out=1;cat.inEgg=0;putOddballzSpriteAway(egg,1);
  if(cat.age<1){cat.age=1;setOddballzGlobal(w,ODDBALLZ_GLOBAL.lazy);return;}
 }
 if(cat.out===0)w.centreCat(egg.middle.x,egg.middle.y);
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(!(answer&1))return;
 queueOddballzEvent(cat,0x2b);setOddballzGlobal(w,ODDBALLZ_GLOBAL.idling);
}
// passTheTime as milestone 5's stand-in (10e8:1925's last choice): when nothing is left, 941 if rand() % 101 < 10, else 940.
function passTheTime(w,enter,leave){
 const {cat,random}=w;
 if(enter||leave)return;
 const answer=stepOddballzScript(cat.being.sprite,cat.being.body);w.afterScript();
 if(answer&1){const p=ODDBALLZ_PASS_THE_TIME;playOddballzAction(cat.being.sprite,random.next()%101<p.percent?p.rare:p.usual,-1,cat.being.body);}
}
// The creature's update (10c0:28a9, the parts ported): a left double click calls it (the hand snaps its fingers:
// cursor run 0, then the pointing hand; event 0xf, except while it sleeps), the grab's wait counts down, the hand
// points again whenever no button is down, the events of the update before are gone (10e0:2e37 empties the queue,
// +0x238), then the global state's update and the state's.
export function tickOddballzCat(w){
 const {cat,shell}=w;
 if(shell.leftDouble[0]!==0&&w.grabWait===0){w.cursorReset(0);w.cursorRun(0,1);w.cursorGo(0);note(cat,'sound',w.random.next()%2===1?0x8c:0x8b);if(cat.gs.state!==0x1e)queueOddballzEvent(cat,0xf);}
 if(0<w.grabWait)w.grabWait--;
 if(shell.left[0]===0&&shell.right[0]===0)w.cursorGo(0);
 cat.events.fill(-1);
 tickOddballzState(cat.gs,(state,enter,leave)=>globalHandler(w,state,enter,leave));
 tickOddballzState(cat.sm,(state,enter,leave)=>stateHandler(w,state,enter,leave));
}
// Start-up (10c0:4a16 at a first start, then the global state set by 11a0:1bbb): hidden, held by the egg, in its egg,
// global state egg (which enters inEgg).
export function startOddballzCat(w){const {cat}=w;cat.inEgg=1;cat.shown=0;cat.holder='egg';setOddballzGlobal(w,ODDBALLZ_GLOBAL.egg);}
