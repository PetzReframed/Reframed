import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetTrickSelection} from './native-pet-trick-selection.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {randomSample} from './goal-selection.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeVoiceDictionaryHasConcept} from '../shared/native-voice-dictionary.js';
import {nativeVoiceWordConcept,NATIVE_VOICE_NAME_LIMIT} from './native-voice-vocabulary.js';

// Port of Petz 4's voice pipeline (Petz 4.exe 6f492e37...bdae) onto Petz 5's
// native goals. Petz 5.exe has none of it; tests/petz/test_native_voice_evidence.py pins
// every constant below to the Petz 4 bytes and each Petz 5 id to Petz 5.exe.
// It exists only while the voice option is on (world.nativeVoiceRecognition);
// otherwise no hook runs and the shared RNG and state are untouched.
// - beginFrame/endFrame, PetModule::DoDrawFrame 4ed2bd..4ed32f: one heard word
//   per update (the engine's single +c slot), else a sound event when the mic
//   level is 3 or more and more than 28 updates passed since the last one;
//   the slot is cleared after the world update.
// - deliver, PetSprite::HandleEvents 4f9d32..4fa0f2: no delivery while +3ee8
//   (Petz 5 +3ee4) or +3e10 (+3e0c) is set, nor to a newborn (+3ea5, Petz 5
//   +3ea1). Word: a token {word, frame ShlGlobals+360 (Petz 5 +368), handled}
//   at the front of the pet's list (+4b5c). Sound: the noise flag (+4917).
// - handleTask, HandleVoiceRecognition 4ea650, from RunUpdate 4ce636 just
//   before HandleMiscEnvironment: tokens oldest first; a token at least 20 s old
//   (GetSecondsSinceFrame, Petz 5 4b5fa0) and not among the 3 newest is
//   deleted, otherwise an unhandled one reacts (4b6750 concept) and is marked.
//   With none handled, the noise flag reacts as -2.
//   Bug fix: Petz 4 never clears +4917 after InitPetSprite
//   (4ccce3), so one sound made every later update retry the reaction. The
//   port clears the flag when its reaction runs.
// - reactTask, ReactToVoiceInterpretation 4ea790 (jump table 4eba2c), with
//   Petz 5 ids: goal reactToSound 75 (Petz 4 76), reactToYesNo 76 (77),
//   bringSpriteToSprite 7, plans followSprite 29 (30) and affectionToCursor 2,
//   trick plan trickSlideOnWall 104 (105). GoalToken priority 100 via
//   GoalManager +10; "no" first calls +34(-1,0). Pet virtuals: percentChance
//   +2b8, MapTraitToRange +410, GetRandomNewTrickForThisGesture +898,
//   GenericFindToyMatch +83c, GetAdjValue +18c, AreWeAsleep +260,
//   GetSpriteHoldingSprite1 +33c (Petz 4 +2bc/+414/+894/+838/+18c/+264/+340).
//   Bug fix: every toy word searched for adjective 2 == 26
//   (shells). The port searches the named toy's class instead; see TOY_CLASSES.
// PORT EXTENSION (holdCommandsAfterName, off unless the caller asks): Petz 4
// drops a command spoken in the same breath as a pet's name, because the name's
// reactToSound clears +139 before the command is handled. With the extension, a
// command that followed a name in the same utterance (one queueWords call) is
// held, unhandled, by the pet that has the voice focus while its active goal
// has +139 clear, for at most NATIVE_VOICE_NAME_HOLD_UPDATES; then the native
// path handles it (and still drops it if +139 is clear). Other pets and every
// other token follow the native path unchanged.
// Port-owned state: the per-pet token lists, noise flags and the voice focus
// (Petz 4 globals 638a1c/638a28; its timestamp 638a2c is never read). None of
// it is saved. Tests may route GoalManager slots through
// world.invokeNativeVoiceManagerVirtual and pet or target virtuals through
// world.invokeNativeVoiceVirtual. Not reproduced: a sound event reaching a pet whose RunUpdate
// does not run in that update (the native event would wait in its queue).
export const NATIVE_VOICE_GOALS=Object.freeze({bringSpriteToSprite:7,reactToSound:75,reactToYesNo:76});
export const NATIVE_VOICE_PLANS=Object.freeze({affectionToCursor:2,followSprite:29,trickSlideOnWall:104});
export const NATIVE_VOICE_TRICK_ACTIONS=Object.freeze({sit:27,rolloverA:552,rolloverB:553,playDead:551,hold:389,speak:463,slide:531,beg:525,sound:400,toy:402});
// Toy word -> adjective 2 of the toy class to fetch (Petz 5 module values:
// balls 1, Stick 29, Milk Bottle 18, flying disks and boomerang 34, bowls 5,
// brush 6, chew toys and dolls 7, garments 9, shells 26). Petz 4 used 26 for
// all. Its jump table also sends chewMan (25) nowhere and clothes (26) to the
// toy search; the fix gives chewMan its toy search as well.
export const NATIVE_VOICE_TOY_CLASSES=Object.freeze({19:1,20:29,21:18,22:34,23:5,24:6,25:7,26:9,27:26});
export const NATIVE_VOICE_SHELL_CLASS=26;
export const NATIVE_VOICE_NAME_HOLD_UPDATES=300;
const EVENT_WORD=0x35,EVENT_SOUND=0x34;
export function createNativeVoiceRecognition(world,{dictionary,adoptedName,holdCommandsAfterName=false}){
 if(!dictionary||typeof adoptedName!=='function')throw TypeError('Native voice recognition requires a dictionary and adopted names.');
 const fail=name=>{throw new Error(`Native voice recognition requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined;
 const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),targets=createNativeGoalGiftFilter(world);
 const empty=()=>'global66acf8' in world?world.global66acf8:call('getNativeNullSprite');
 const cursor=()=>'global66a338' in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const pending=[],pets=new WeakMap();
 let level=0,heard=-1,heardAfterName=false,lastSound=0,frameEvent=null,serial=0,shell=null,focus=null,lastWord=null,lastConcept=null;
 const petState=actor=>{let s=pets.get(actor);if(!s){s={tokens:[],noise:false,delivered:0};pets.set(actor,s);}return s;};
 const live=actor=>{try{return !nil(actor)&&Boolean(nativeRuntimeMemoryFor(actor)?.bytes(actor,0,4));}catch{return false;}};
 const frameCounter=()=>{const value=(shell??call('getScriptCallbackGlobals')).field368;if(!Number.isInteger(value))fail('ShlGlobals frame counter +368');return value;};
 // Page input: recognized base-list indices and adopted-name ids (1000+i), and
 // the 0..10 microphone level (SmGetAudioLevel).
 function queueWords(ids,micLevel){
  let named=false;
  for(const id of ids??[]){if(!Number.isInteger(id)||id<-2||id>=NATIVE_VOICE_NAME_LIMIT+1000)throw TypeError('Voice word ids must be integers.');const name=id>=1000;pending.push({id,afterName:named&&!name});if(name)named=true;}
  if(pending.length>16)pending.splice(0,pending.length-16);
  if(micLevel!==undefined){if(!Number.isInteger(micLevel)||micLevel<0||micLevel>10)throw TypeError('Voice level must be 0..10.');level=micLevel;}
 }
 function beginFrame(liveShell){
  shell=liveShell;frameEvent=null;
  if(heard===-1&&pending.length){const next=pending.shift();heard=next.id;heardAfterName=next.afterName;}
  if(heard!==-1){frameEvent=EVENT_WORD;serial++;lastWord=heard;}
  else if(level>=3&&frameCounter()>lastSound+0x1c){frameEvent=EVENT_SOUND;serial++;lastSound=frameCounter();}
 }
 function endFrame(){heard=-1;heardAfterName=false;frameEvent=null;}
 function deliver(actor){
  if(frameEvent===null)return;const s=actor.execution,state=petState(actor);
  if(state.delivered===serial)return;state.delivered=serial;
  if((s.field3ee4|0)!==0||low(s.flag3e0c)||low(s.flag3ea1))return;
  if(frameEvent===EVENT_WORD)state.tokens.unshift({word:heard,frame:frameCounter(),handled:false,afterName:heardAfterName});
  else state.noise=true;
 }
 // GoalToken(id, 100, first, second, a, b, c) through GoalManager +10; the
 // second reference is built first, as the arguments are pushed.
 function* addGoalTask(actor,id,firstSprite,secondSprite,a28,a2c,a30){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  let argumentsLive=true,goal=null;
  try{
   links.assign(second,secondSprite);links.assign(first,firstSprite);
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,100,first,second,a28,a2c,a30);argumentsLive=false;goal=token;
   yield* managerTask(actor,0x10,token);
   notifications.destroyGoal(token);goal=null;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsLive){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
 }
 // GoalManager +c GetActiveGoalToken, +10 AddGoal, +34 DeleteAllGoalsBeyondIndex.
 function* managerTask(actor,slot,...args){
  const m=actor.execution.field3d50,t=m?.field0;
  if(world.invokeNativeVoiceManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeVoiceManagerVirtual',actor,m,t,slot,...args));
  if(t?.address!==0x5bf1ec)fail('canonical GoalManager');
  if(slot===0xc)return createNativeGoalManagerQueries(world).invoke(m,t,0xc);
  if(slot===0x10)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);
  if(slot===0x34)return createNativePetAreaExit(world).invoke(actor,m,t,0x34,...args);
  fail(`GoalManager slot 0x${slot.toString(16)}`);
 }
 const manager=(actor,slot,...args)=>{const task=managerTask(actor,slot,...args),step=task.next();if(!step.done)fail('synchronous GoalManager slot');return step.value;};
 // Pet virtuals: percentChance +2b8 (420b90), MapTraitToRange +410 (4b8b40),
 // GetRandomNewTrickForThisGesture +898 (57a2f0); others (+18c, +260, +33c,
 // +83c) through the shared candidate dispatcher, for pets and targets alike.
 function v(sprite,slot,...args){
  const t=sprite.execution.field0;
  if(world.invokeNativeVoiceVirtual!==undefined)return call('invokeNativeVoiceVirtual',sprite,t,slot,...args);
  if(slot===0x2b8)return draw()%100<args[0];
  if(slot===0x410)return createNativeTraitMapping(sprite,world).map(...args);
  if(slot===0x898)return createNativePetTrickSelection(sprite,world).select(...args);
  return targets.child(sprite,t,slot,...args);
 }
 // 4b86a0(drama +4bd0 (Petz 5 +4bc0), row 1): 100 for an empty row. Nothing in
 // either game ever adds a row entry, so the rand2 branch is unreachable.
 function dramaRowEmpty(actor){
  const vector=actor.execution.field4bc0,storage=vector?.field0,heap=nativeRuntimeMemoryFor(storage);
  if(!heap||vector.field4<2)fail('Drama manager row 1');
  const bytes=heap.bytes(storage,32+0xc,4),count=new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true);
  if(count!==0)fail('an empty Drama manager row 1 (no original writer exists)');
 }
 function trickAction(actor){
  const row=v(actor,0x898,1);
  return row.field0===NATIVE_VOICE_PLANS.trickSlideOnWall?NATIVE_VOICE_TRICK_ACTIONS.slide:row.field4;
 }
 // GenericFindToyMatch(AdjMatch{adjective 2 == class}, 0); predicate as the
 // play selection builds it.
 function findToy(actor,toyClass){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(60)),social=createNativePetSocialObjects(world);
  const local=new Proxy(world,{get(target,key){if(key==='invokeNativeAdjectivePredicateActorVirtual')return social.actorVirtual;return Reflect.get(target,key);}}),predicates=createNativeAdjectivePredicate(local);
  let predicate=null;
  try{predicate=predicates.construct(heap.bytes(raw,8,52),0);predicates.append(predicate,2,0,toyClass);
   const toy=v(actor,0x83c,predicate,0),retiring=predicate;predicate=null;predicates.destroy(retiring);heap.releaseStackStorage(raw);return toy;}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)predicates.destroy(predicate);heap.releaseStackStorage(raw);}throw error;}
 }
 function* reactTask(actor,concept){
  const s=actor.execution,flag=low(manager(actor,0xc).flag139),chance=n=>low(v(actor,0x2b8,n));lastConcept=concept;
  if(concept>18&&!nativeVoiceDictionaryHasConcept(dictionary,concept))return;
  if(focus!==null&&!live(focus))focus=null;
  if(focus===actor&&concept!==-2&&concept!==0&&concept!==2)focus=actor;
  if(concept!==1&&focus!==null&&focus!==actor)return;
  const E=empty(),sound=NATIVE_VOICE_TRICK_ACTIONS.sound;
  switch(concept){
   case -2:case 2:dramaRowEmpty(actor);if(flag&&low(s.flag3ea0))yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToSound,E,E,sound,0,0);return;
   case 0:if(flag)yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToSound,E,E,sound,0,0);return;
   case 1:focus=actor;if(flag)yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToSound,E,E,sound,0,0);return;
   case 3:case 4:
    if(concept===4)manager(actor,0x34,-1,0);
    if(flag)yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToYesNo,E,E,sound,concept===3?1:0,0);return;
   case 7:{
    if(!flag)return;
    const likely=v(actor,0x18c,1)===0?50:80,c=chance(likely)?1:27,b=Math.trunc((s.field3e04|0)/2),a=chance(40)?NATIVE_VOICE_PLANS.followSprite:NATIVE_VOICE_PLANS.affectionToCursor,C=cursor();
    yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToSound,C,C,a,b,c);return;}
   case 9:case 10:case 11:case 12:case 13:case 14:case 15:case 16:case 17:{
    const t=NATIVE_VOICE_TRICK_ACTIONS;let action;
    if(concept===9)action=t.sit;else if(concept===10)action=chance(50)?t.rolloverA:t.rolloverB;else if(concept===11)action=t.playDead;else if(concept===12)action=t.hold;else if(concept===13)action=t.speak;else if(concept===17)action=t.beg;
    else{action=concept===14?trickAction(actor):-1;if(action===-1){action=trickAction(actor);if(action===-1)action=t.beg;}}
    if(flag)yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToSound,E,E,action,0,0);return;}
   case 19:case 20:case 21:case 22:case 23:case 24:case 25:case 26:case 27:{
    if(!flag)return;
    const toy=findToy(actor,NATIVE_VOICE_TOY_CLASSES[concept]);
    if(nil(toy)){yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToSound,E,E,sound,0,0);return;}
    const mapped=v(actor,0x410,10,30,85);
    if(chance(mapped)&&v(toy,0x18c,8)<100&&!low(v(toy,0x260))&&nil(v(actor,0x33c,toy)))yield* addGoalTask(actor,NATIVE_VOICE_GOALS.bringSpriteToSprite,toy,cursor(),0,-1,-1);
    else yield* addGoalTask(actor,NATIVE_VOICE_GOALS.reactToSound,toy,E,NATIVE_VOICE_TRICK_ACTIONS.toy,0,0);
    return;}
   default:return; // -1, 5, 6, 8, 18 and 28.. add nothing.
  }
 }
 function* handleTask(actor){
  const state=petState(actor),tokens=state.tokens,now=frameCounter();let handled=false;
  for(let i=tokens.length-1;i>=0;i--){
   const token=tokens[i];
   if(Math.trunc((now-token.frame)/20)>=20&&i>=3){tokens.splice(i,1);continue;}
   if(token.handled)continue;
   // PORT EXTENSION: see holdCommandsAfterName above.
   if(holdCommandsAfterName&&token.afterName&&focus===actor&&now-token.frame<NATIVE_VOICE_NAME_HOLD_UPDATES&&!low(manager(actor,0xc).flag139))continue;
   const name=token.word>=1000?nativeRuntimeMemoryFor(actor).bytes(actor,0x3696,256):null,concept=nativeVoiceWordConcept(dictionary,token.word,name,adoptedName);
   yield* reactTask(actor,concept);token.handled=true;handled=true;
  }
  if(!handled&&state.noise){state.noise=false;yield* reactTask(actor,-2);}
 }
 function snapshot(){
  let focusName=null;
  if(focus!==null&&live(focus)){const bytes=nativeRuntimeMemoryFor(focus).bytes(focus,0x3696,256),end=bytes.indexOf(0);focusName=String.fromCharCode(...bytes.subarray(0,end<0?0:end));}
  return{pending:pending.length,level,lastWord,lastConcept,focus:focusName};
 }
 const inspect=actor=>{const state=pets.get(actor);return state?{tokens:state.tokens.map(t=>({...t})),noise:state.noise}:{tokens:[],noise:false};};
 return{queueWords,beginFrame,endFrame,deliver,handleTask,reactTask,snapshot,inspect,get focus(){return focus;}};
}
