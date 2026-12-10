import test from 'node:test';import assert from 'node:assert/strict';import {TEST_PETS} from './test-pets.js';
import {createNativeVoiceRecognition,NATIVE_VOICE_TOY_CLASSES,NATIVE_VOICE_GOALS,NATIVE_VOICE_PLANS,NATIVE_VOICE_NAME_HOLD_UPDATES} from '../../web/petz/native-voice-recognition.js';
import {createNativeVoiceDictionary,nativeVoiceResourceText} from '../../web/shared/native-voice-dictionary.js';
import {parseNativeVoiceVocabulary,NATIVE_VOICE_CONCEPTS as C} from '../../web/petz/native-voice-vocabulary.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_BEHAVIOR_REGISTRY_DATA} from '../../web/petz/native-behavior-registry-data.js';
// Petz 4 HandleEvents/HandleVoiceRecognition/ReactToVoiceInterpretation rules
// with hooked GoalManager and pet virtuals (tests/petz/test_native_voice_evidence.py pins
// the bytes). Goals record [id, first, second, +28, +2c, +30].
const vocabulary=['sit','rollover','playDead','hold','speak','up','down','hide','beg','comeHere','positiveFeedback','negativeFeedback','ball','shell','chewMan','clothes','userName'];
function dictionary(){const d=createNativeVoiceDictionary();parseNativeVoiceVocabulary(d,nativeVoiceResourceText(Uint8Array.from(vocabulary.map(c=>`eWordConceptIndex_${c} "${c}" ""`).join('\n'),c=>c.charCodeAt(0))));return d;}
const word=concept=>vocabulary.indexOf(concept);
// The pets are named after the test cat pair: A is the first, B the second (A sorts first).
const A=TEST_PETS.femaleCat.name,B=TEST_PETS.maleCat.name;
const linked=o=>{const head={};head.field4=head;head.field8=head;return Object.assign(o,{field130:{field4:0},head});};
function fixture({names=[A,B],random=[],hold=false}={}){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field368:1000},goals=[],calls=[],E=linked({empty:true}),cursor=linked({cursor:true}),draws=[...random];
 const pet=name=>{const actor=createNativeActorStorage(h,h.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;s.field0={address:0x5b88c0};s.field3d50={field0:{address:0x5bf1ec},active:{flag139:1}};s.flag3ea0=1;s.field3e04=40;
  const drama=h.hostServices.allocateNativePetConstruction(96);s.field4bc0={field0:drama,field4:3,field8:3};h.bytes(actor,0x3696,16).set(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));return actor;};
 const pets=names.map(pet),label=x=>x===E?'E':x===cursor?'C':x?.toy??x;
 const world={...h.hostServices,resolveReferenceLinkHead:a=>a.head,global66acf8:E,global66a338:cursor,getScriptCallbackGlobals:()=>shell,nextRandom:()=>{if(!draws.length)throw Error('unexpected draw');return draws.shift();},
  invokeNativeVoiceManagerVirtual:(actor,m,t,slot,...args)=>{if(slot===0xc)return m.active;if(slot===0x34){calls.push(['clear',names[pets.indexOf(actor)],...args]);return;}const g=args[0];goals.push([names[pets.indexOf(actor)],g.field4,label(g.field8.fieldc),label(g.field18.fieldc),g.field28,g.field2c,g.field30,g.field38]);},
  invokeNativeVoiceVirtual:(sprite,t,slot,...args)=>{calls.push([label(sprite.execution?(names[pets.indexOf(sprite)]??sprite):sprite),slot,...args.map(a=>a?.field0?.address===undefined?a:'match')]);const handler=world.virtuals[slot];if(!handler)throw Error('virtual '+slot.toString(16));return handler(sprite,...args);},
  virtuals:{}};
 const voice=createNativeVoiceRecognition(world,{dictionary:dictionary(),holdCommandsAfterName:hold,adoptedName:i=>names[i]?Uint8Array.from(names[i]+'\0',c=>c.charCodeAt(0)):null});
 const frame=(updatePets=pets)=>{shell.field368++;voice.beginFrame(shell);for(const p of updatePets){voice.deliver(p);runNativeSynchronousTask(voice.handleTask(p));}voice.endFrame();};
 return{h,shell,pets,world,voice,goals,calls,frame,E,cursor,react:(p,concept)=>runNativeSynchronousTask(voice.reactTask(p,concept))};
}
test('voice goal and plan ids are Petz 5 registry indices',()=>{
 const goal=NATIVE_BEHAVIOR_REGISTRY_DATA.goal.map(g=>g.name),plan=NATIVE_BEHAVIOR_REGISTRY_DATA.plan.map(g=>g.name);
 assert.deepEqual([goal[NATIVE_VOICE_GOALS.bringSpriteToSprite],goal[NATIVE_VOICE_GOALS.reactToSound],goal[NATIVE_VOICE_GOALS.reactToYesNo]],['bringSpriteToSprite','reactToSound','reactToYesNo']);
 assert.deepEqual([plan[NATIVE_VOICE_PLANS.affectionToCursor],plan[NATIVE_VOICE_PLANS.followSprite],plan[NATIVE_VOICE_PLANS.trickSlideOnWall],plan[71]],['affectionToCursor','followSprite','trickSlideOnWall','reactToSound']);
});
test('one word per update reaches every pet, newest first, and reacts once',()=>{
 const f=fixture();f.voice.queueWords([word('sit'),word('beg')]);f.frame();
 assert.deepEqual(f.goals,[[A,75,'E','E',27,0,0,100],[B,75,'E','E',27,0,0,100]]);
 f.frame();assert.deepEqual(f.goals.slice(2).map(g=>g[4]),[525,525]);
 assert.deepEqual(f.voice.inspect(f.pets[0]).tokens.map(t=>[t.word,t.frame,t.handled]),[[word('beg'),1002,true],[word('sit'),1001,true]]);
 f.frame();assert.equal(f.goals.length,4,'handled tokens do not react again');
});
test('HandleEvents gates: busy, +3e0c and newborn pets receive nothing',()=>{
 for(const [field,value] of [['field3ee4',1],['flag3e0c',1],['flag3ea1',1]]){const f=fixture();f.pets[1].execution[field]=value;f.voice.queueWords([word('sit')]);f.frame();assert.deepEqual(f.goals.map(g=>g[0]),[A],field);assert.equal(f.voice.inspect(f.pets[1]).tokens.length,0);}
});
test('tokens 20 s old are deleted unless among the three newest',()=>{
 const f=fixture({names:[A]});for(let i=0;i<5;i++){f.voice.queueWords([word('hold')]);f.frame();}
 assert.equal(f.voice.inspect(f.pets[0]).tokens.length,5);
 f.shell.field368+=394;f.frame();assert.equal(f.voice.inspect(f.pets[0]).tokens.length,5,'19.95 s');
 f.frame();assert.equal(f.voice.inspect(f.pets[0]).tokens.length,4,'the oldest token turns 20 s');
 f.shell.field368+=40;f.frame();assert.equal(f.voice.inspect(f.pets[0]).tokens.length,3);
 f.shell.field368+=4000;f.frame();assert.equal(f.voice.inspect(f.pets[0]).tokens.length,3,'the three newest stay');
});
test('a loud sound without a word reacts once (fixed sticky flag) and repeats only after 28 updates',()=>{
 const f=fixture({names:[A]});f.voice.queueWords([],3);f.frame();
 assert.deepEqual(f.goals,[[A,75,'E','E',400,0,0,100]]);assert.equal(f.voice.inspect(f.pets[0]).noise,false);
 for(let i=0;i<28;i++)f.frame();assert.equal(f.goals.length,1,'no event within 28 updates, and the flag stays cleared');
 f.frame();assert.equal(f.goals.length,2);
 f.voice.queueWords([],2);for(let i=0;i<40;i++)f.frame();assert.equal(f.goals.length,2,'level 2 is quiet');
 const g=fixture({names:[A]});g.pets[0].execution.flag3ea0=0;g.voice.queueWords([],5);g.frame();assert.equal(g.goals.length,0,'sound needs +3ea0');
});
test('names give voice focus; then only the focused pet hears commands',()=>{
 const f=fixture();f.voice.queueWords([1001,word('sit')]);f.frame();
 // B hears its own name (myName); A hears another pet's name (otherName).
 assert.deepEqual(f.goals,[[A,75,'E','E',400,0,0,100],[B,75,'E','E',400,0,0,100]]);assert.equal(f.voice.focus,f.pets[1]);
 f.frame();assert.deepEqual(f.goals.slice(2),[[B,75,'E','E',27,0,0,100]]);
 f.voice.queueWords([1000,word('hold')]);f.frame();f.frame();assert.equal(f.voice.focus,f.pets[0]);
 assert.deepEqual(f.goals.slice(3).map(g=>[g[0],g[4]]),[[A,400],[A,389]],'focus moves and never expires');
});
test('no goal is added while the active goal has +139 clear; random tricks still draw',()=>{
 const f=fixture({names:[A]});f.pets[0].execution.field3d50.active.flag139=0;f.world.virtuals[0x2b8]=(_s,n)=>{assert.equal(n,50);return 1;};
 f.react(f.pets[0],C.rollover);f.react(f.pets[0],C.sit);f.react(f.pets[0],C.comeHere);f.react(f.pets[0],C.ball);
 assert.deepEqual(f.goals,[]);assert.deepEqual(f.calls,[[A,0x2b8,50]]);
});
test('trick actions, gesture-1 draws and the trickSlideOnWall action',()=>{
 const f=fixture({names:[A]}),rows=[];f.world.virtuals[0x898]=(_s,g)=>{assert.equal(g,1);return rows.shift();};f.world.virtuals[0x2b8]=()=>0;
 for(const c of [C.sit,C.rollover,C.playDead,C.hold,C.speak,C.beg])f.react(f.pets[0],c);
 rows.push({field0:104,field4:3});f.react(f.pets[0],C.up);
 rows.push({field0:102,field4:-1},{field0:102,field4:-1});f.react(f.pets[0],C.up);
 rows.push({field0:102,field4:546});f.react(f.pets[0],C.down);
 rows.push({field0:102,field4:-1});f.react(f.pets[0],C.hide);
 assert.deepEqual(f.goals.map(g=>g[4]),[27,553,551,389,463,525,531,525,546,525]);
});
test('feedback: no clears the queue first; yes and no add reactToYesNo',()=>{
 const f=fixture({names:[A]});f.react(f.pets[0],C.positiveFeedback);f.react(f.pets[0],C.negativeFeedback);
 assert.deepEqual(f.calls,[['clear',A,-1,0]]);assert.deepEqual(f.goals,[[A,76,'E','E',400,1,0,100],[A,76,'E','E',400,0,0,100]]);
 const g=fixture({names:[A]});g.pets[0].execution.field3d50.active.flag139=0;g.react(g.pets[0],C.negativeFeedback);assert.deepEqual(g.calls,[['clear',A,-1,0]],'cleared even when no goal is added');assert.deepEqual(g.goals,[]);
});
test('come here: species chance, then 40 % followSprite, toward the cursor',()=>{
 for(const [species,chances,expected] of [[0,[1,0],[2,20,1]],[1,[0,1],[29,20,27]]]){
  const f=fixture({names:[A]}),seen=[];f.world.virtuals[0x18c]=(_s,i)=>{assert.equal(i,1);return species;};f.world.virtuals[0x2b8]=(_s,n)=>{seen.push(n);return chances.shift();};
  f.react(f.pets[0],C.comeHere);assert.deepEqual(seen,[species===0?50:80,40]);assert.deepEqual(f.goals,[[A,75,'C','C',...expected,100]]);
 }
});
test('toy words search the named class (bug fix) and fetch, look or react',()=>{
 const toy=linked({toy:'ball',execution:{field0:{address:0x1234}}}),f=fixture({names:[A]}),predicates=[];let found=toy;
 f.world.virtuals[0x83c]=(_s,p,flag)=>{assert.equal(flag,0);const words=k=>[...new Int32Array(f.h.bytes(p[k]).slice().buffer)].slice(0,p[`field${(parseInt(k.slice(5),16)+4).toString(16)}`]);predicates.push([words('field10'),words('field1c'),words('field28')]);return found;};
 f.world.virtuals[0x410]=(_s,...a)=>{assert.deepEqual(a,[10,30,85]);return 60;};let roll=1,adjective8=50,asleep=0,holder=null;
 f.world.virtuals[0x2b8]=(_s,n)=>{assert.equal(n,60);return roll;};f.world.virtuals[0x18c]=(_s,i)=>{assert.equal(i,8);return adjective8;};f.world.virtuals[0x260]=()=>asleep;f.world.virtuals[0x33c]=(_s,t)=>{assert.equal(t,toy);return holder;};
 f.react(f.pets[0],C.ball);assert.deepEqual(f.goals.at(-1),[A,7,'ball','C',0,-1,-1,100]);
 for(const change of [()=>{roll=0;},()=>{roll=1;adjective8=100;},()=>{adjective8=50;asleep=1;},()=>{asleep=0;holder={};}]){change();f.react(f.pets[0],C.ball);assert.deepEqual(f.goals.at(-1),[A,75,'ball','E',402,0,0,100]);}
 found=null;f.react(f.pets[0],C.shell);assert.deepEqual(f.goals.at(-1),[A,75,'E','E',400,0,0,100]);
 f.react(f.pets[0],C.chewMan);f.react(f.pets[0],C.clothes);
 assert.deepEqual(predicates.map(p=>p[2][0]),[1,1,1,1,1,26,7,9]);assert.ok(predicates.every(([a,o])=>a[0]===2&&o[0]===0),'adjective 2, equality');
 assert.deepEqual(NATIVE_VOICE_TOY_CLASSES,{19:1,20:29,21:18,22:34,23:5,24:6,25:7,26:9,27:26});
 // A toy concept with no dictionary token is ignored before any search (4b65c0).
 const before=predicates.length;f.react(f.pets[0],C.stick);assert.equal(predicates.length,before);
});
test('unrecognized and empty concepts add nothing',()=>{
 const f=fixture({names:[A]});for(const c of [-1,C.getAttention,C.beQuiet,C.fetchPrefix,C.userName,40])f.react(f.pets[0],c);assert.deepEqual(f.goals,[]);assert.deepEqual(f.calls,[]);
 f.react(f.pets[0],C.generalSound);assert.deepEqual(f.goals,[[A,75,'E','E',400,0,0,100]]);
});
test('word ids are validated',()=>{const f=fixture();assert.throws(()=>f.voice.queueWords([1.5]),TypeError);assert.throws(()=>f.voice.queueWords([],11),TypeError);});
// "<name>, sit" in one utterance. The name's reactToSound clears +139 (here the
// hooked AddGoal does it), so Petz 4 drops the sit; the labelled port extension
// holds it for the focused pet until +139 is set again.
function breath(hold){
 const f=fixture({hold}),add=f.world.invokeNativeVoiceManagerVirtual;
 f.world.invokeNativeVoiceManagerVirtual=(actor,m,t,slot,...args)=>{const r=add(actor,m,t,slot,...args);if(slot===0x10&&args[0].field4===75)m.active.flag139=0;return r;};
 f.voice.queueWords([1001,word('sit')]);f.frame();f.frame();return f;
}
test('native path: a command in the same breath as a name is dropped while the pet reacts',()=>{
 const f=breath(false);assert.deepEqual(f.goals.map(g=>[g[0],g[4]]),[[A,400],[B,400]]);
 assert.deepEqual(f.voice.inspect(f.pets[1]).tokens.map(t=>[t.word,t.handled,t.afterName]),[[word('sit'),true,true],[1001,true,false]]);
 f.pets[1].execution.field3d50.active.flag139=1;f.frame();assert.equal(f.goals.length,2,'the dropped command does not come back');
});
test('PORT EXTENSION: the focused pet keeps the command until it can be interrupted',()=>{
 const f=breath(true);assert.equal(f.goals.length,2);
 assert.deepEqual(f.voice.inspect(f.pets[1]).tokens.map(t=>t.handled),[false,true],'held by the focused pet');
 assert.equal(f.voice.inspect(f.pets[0]).tokens[0].handled,true,'other pets take the native path');
 for(let i=0;i<20;i++)f.frame();assert.equal(f.goals.length,2);
 f.pets[1].execution.field3d50.active.flag139=1;f.frame();
 assert.deepEqual(f.goals.slice(2),[[B,75,'E','E',27,0,0,100]]);assert.equal(f.voice.inspect(f.pets[1]).tokens[0].handled,true);
 // Only words after a name in the same utterance are held.
 const g=fixture({hold:true});g.voice.queueWords([word('sit')]);g.frame();assert.equal(g.voice.inspect(g.pets[0]).tokens[0].afterName,false);
});
test('PORT EXTENSION: a held command falls back to the native path after the hold limit',()=>{
 const f=breath(true);for(let i=0;i<NATIVE_VOICE_NAME_HOLD_UPDATES;i++)f.frame();
 assert.equal(f.voice.inspect(f.pets[1]).tokens[0].handled,true);assert.equal(f.goals.length,2,'still dropped: +139 stayed clear');
});
test('a general sound (-2) reacts like Petz 4 generalSound',()=>{
 const f=fixture({names:[A]});f.voice.queueWords([-2]);f.frame();assert.deepEqual(f.goals,[[A,75,'E','E',400,0,0,100]]);
});
