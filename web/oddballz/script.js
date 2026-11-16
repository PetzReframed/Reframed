// Oddballz scripts, as the original program runs them (ODDBALLZ.WAD: XPLAT\XSCRSPRT.CPP, segments 1068 and 1070;
// XPLAT\XSTACK.CPP, segment 1088; addresses are Ghidra selector:offset). A creature's script library (SCP, 16-bit
// words) holds actions; an action is one or more scripts (variants); playing an action pushes one script's words onto
// a stack of words, and the interpreter reads that stack once an update until it reaches a frame: one animation frame
// an update. Words below 30000 are frames (global frame numbers of the ballz's animations), the others are verbs
// (ODDBALLZ_VERBS) followed by their operands. What the words do to the creature's body (frames aligned from one
// script to the next, the sprite's rectangle) is the body's (creature.js); what they would do to fudgers, head
// tracking, sounds and other sprites is read, evaluated (with the random numbers the original draws) and recorded in
// the trace, not applied (milestone 5).
const fail=message=>{throw Error(message);};
const s16=v=>(v<<16)>>16;
export const ODDBALLZ_VERB_BASE=30000;
// The verb table (DS:1412, 44-byte records: operand count (a word, name - 12), type letters, name); opcode = 30000 +
// place. The count is the table's, which every piece of code that skips a verb's operands reads (1088:0473 callers):
// targetSprite4's says 3 although the interpreter reads 4 operands (ODDBALLZ_VERB_READS).
export const ODDBALLZ_VERBS=Object.freeze([
 ['startPos',0],['actionDone0',0],['actionStart1',1],['alignScripts0',0],['alignBallToPtSetup3',3],['alignBallToPtGo0',0],
 ['alignBallToPtStop0',0],['alignFudgeBallToPtSetup2',2],['cueCode1',1],['debugCode1',1],['disableFudgeAim1',1],
 ['disableSwing0',0],['enableFudgeAim1',1],['enableSwing1',1],['endLoop0',0],['endLoopAlign0',0],['glueScripts0',0],
 ['glueScriptsBall1',1],['interruptionsDisable0',0],['interruptionsEnable0',0],['lookAtLocation2',2],['lookAtRandomPt0',0],
 ['lookAtSprite1',1],['lookAtUser0',0],['lookFoward0',0],['playAction2',2],['playLayeredAction3',3],
 ['playTransitionToAction1',1],['rand2',2],['resetFudger1',1],['resumeFudging1',1],['sequence2',2],['sequenceToEnd1',1],
 ['sequenceToStart1',1],['setFudgeAimDefaults5',5],['setFudgerDrift2',2],['setFudgerRate2',2],['setFudgerTarget2',2],
 ['setFudgerNow2',2],['setHeadTrackAcuteness1',1],['setHeadTrackMode1',1],['setReverseHeadTrack1',1],['soundEmptyQueue0',0],
 ['soundLoop1',1],['soundSetPan1',1],['soundPlay1',1],['soundPlay2',2],['soundPlay3',3],['soundPlay4',4],['soundPlay5',5],
 ['soundQueue1',1],['soundQueue2',2],['soundQueue3',3],['soundQueue4',4],['soundQueue5',5],['soundSetDefltVocPitch1',1],
 ['soundSetPitch1',1],['soundSetVolume1',1],['soundStop0',0],['startLoop1',1],['stopFudging1',1],['suspendFudging1',1],
 ['targetSprite4',3],['throwMe0',0],['endPos',0]].map(([name,count])=>Object.freeze({name,count})));
export const ODDBALLZ_VERB_READS=Object.freeze(ODDBALLZ_VERBS.map(({name,count})=>name==='targetSprite4'?4:count));
// Opcodes by name without the operand count (soundPlay1..5 and soundQueue1..5 by number: SOUND_PLAY + n - 1).
const op=Object.fromEntries(ODDBALLZ_VERBS.map(({name},i)=>[name.replace(/\d$/,''),30000+i]).filter(([name])=>name!=='soundPlay'&&name!=='soundQueue'));
const SOUND_PLAY=30045,SOUND_QUEUE=30050;
export const ODDBALLZ_OPCODES=Object.freeze(op);
const tableCount=word=>ODDBALLZ_VERBS[word-30000]?.count??fail(`Word ${word} is not a verb.`);
// The text every script library begins with; 1068:2d9a compares it (strcmp) and stops on any other.
export const ODDBALLZ_SCRIPT_TEXT='(c) 1996 PF. Magic, Inc.  Lets not talk about me.';
// The script sprite of a creature (1068:10d0 mode 2, at 1068:1250): six stack levels, five layers, stacks of 5,000
// words.
export const ODDBALLZ_SCRIPT_LEVELS=6,ODDBALLZ_SCRIPT_LAYERS=5,ODDBALLZ_STACK_WORDS=5000,ODDBALLZ_RANDOM_TABLE=150;
// A script library as 1068:2d9a reads it: the text (NUL-ended), then words: state count (+0x26c1), start state
// (+0x26c3), the "any" state (+0x26c5; 0 in every file), action count (+0x266f); 16 bytes an action: script count,
// start state, end state, glue ball (67, the ball count, means the default one: 1068:3c25), a word (0), the transition
// flag, the 32-bit word offset of its first script in the pool; the pool's word count (32 bits) and the pool. Every
// script must begin with startPos ("###WARNING corruption (action = %d script = %d)", then the program stops).
export function readOddballzScripts(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),end=bytes.indexOf(0);
 if(end<0)fail('The script library\'s text is not closed.');
 const text=String.fromCharCode(...bytes.subarray(0,end));if(text!==ODDBALLZ_SCRIPT_TEXT)fail('Not an Oddballz script library.');
 let at=end+1;const word=()=>{if(at+2>bytes.length)fail('The script library is truncated.');const v=view.getInt16(at,true);at+=2;return v;};
 const states=word(),start=word(),any=word(),count=word();
 if(states<1||count<1)fail('The script library has no states or no actions.');
 const actions=Array.from({length:count},()=>{const row={count:word(),start:word(),end:word(),glue:word(),word8:word(),transition:word()};if(at+4>bytes.length)fail('The script library is truncated.');row.offset=view.getUint32(at,true);at+=4;return row;});
 if(at+4>bytes.length)fail('The script library is truncated.');
 const size=view.getUint32(at,true);at+=4;if(at+2*size>bytes.length)fail('The script pool runs past the end.');
 const pool=Int16Array.from({length:size},(_,i)=>view.getInt16(at+2*i,true));
 actions.forEach((row,n)=>{
  if(row.count<1)fail(`Action ${n} has no script.`);
  let o=row.offset;
  for(let k=0;k<row.count;k++){if(o+1>=size||pool[o]<3||pool[o+1]!==30000)fail(`###WARNING corruption (action = ${n} script = ${k})`);o+=pool[o];}
 });
 return{text,states,start,any,actions,pool};
}
// The script words of action a's script k (from startPos, endPos excluded and not read): the pool from the script's size
// word on, walked by sizes as 1068:6fb0 walks them.
export function oddballzScriptAt(library,action,script){
 const row=library.actions[action]??fail(`The script library has no action ${action}.`);
 let at=row.offset;for(let k=0;k<script;k++)at+=library.pool[at];
 return at;
}
// One script decoded with the interpreter's operand counts: [{at, word, name, operands: [word | [lo, hi] for rand2]}],
// frames as {at, frame}. For tests and traces; the interpreter itself reads the stack word by word.
export function decodeOddballzScript(library,at){
 const {pool}=library,size=pool[at],out=[];let i=at+1;
 while(i<at+size){
  const w=pool[i];
  if(w<30000){out.push({at:i,frame:w});i++;continue;}
  const verb=ODDBALLZ_VERBS[w-30000]??fail(`Word ${w} at ${i} is not a verb.`),operands=[];i++;
  for(let k=0;k<ODDBALLZ_VERB_READS[w-30000];k++){if(pool[i]===op.rand){operands.push([pool[i+1],pool[i+2]]);i+=3;}else operands.push(pool[i++]);}
  out.push({at:i,word:w,name:verb.name,operands});
 }
 if(i!==at+size)fail(`The script at ${at} does not end where its size says.`);
 return out;
}
// An XStack (1088): words, the read position (+0x8a), the top (+0x84), a stack of saved positions (+0x8c, +0xa0) and the
// state and action a level keeps while a deeper one plays (+0x3a, +0x3c).
const createStack=()=>({words:new Int16Array(ODDBALLZ_STACK_WORDS),pos:0,top:0,saved:[],state:0,action:0,most:0});
function pushWord(stack,word){if(stack.top>=ODDBALLZ_STACK_WORDS)fail('A script stack is full (5,000 words).');stack.words[stack.top++]=word;if(stack.top>stack.most)stack.most=stack.top;}
// 1088:0548: the unread words to the front.
function compact(stack){if(stack.pos!==0){stack.words.copyWithin(0,stack.pos,stack.top);stack.top-=stack.pos;stack.pos=0;}}
const empty=stack=>stack.top===stack.pos;
// 1088:0473: skip count operands (a rand2 is three words, not evaluated).
function skip(stack,count){for(let i=0;i<count;i++){const w=stack.words[stack.pos++];if(w===op.rand)stack.pos+=2;}}
// The interpreter's operand (the inline read of 1070:0052): a rand2 is evaluated by 1088:04b4 with the C library's rand():
// n = hi - lo + 1; n < 0: rand() % -n + hi; else rand() % max(n, 1) + lo (16-bit).
function operand(sprite,stack){
 if(stack.words[stack.pos]!==op.rand)return stack.words[stack.pos++];
 stack.pos++;const lo=stack.words[stack.pos++],hi=stack.words[stack.pos++],n=s16(hi-lo+1);
 return n<0?s16(sprite.random.next()%s16(-n)+hi):s16(sprite.random.next()%Math.max(n,1)+lo);
}
// 1068:2755: the next of the 150 random values made at the start (the index wraps from 149 to 0).
function tableValue(sprite){if(sprite.tableIndex>149)sprite.tableIndex=0;return sprite.table[sprite.tableIndex++];}
// 1068:10d0 (the creature's script sprite, mode 2) and the constructor 1068:0524: 150 rand() values for the table;
// the library comes with load (1068:2d9a).
export function createOddballzScriptSprite(random,{levels=ODDBALLZ_SCRIPT_LEVELS,layers=ODDBALLZ_SCRIPT_LAYERS}={}){
 const table=new Int16Array(ODDBALLZ_RANDOM_TABLE);for(let i=0;i<table.length;i++)table[i]=random.next();
 return{random,table,tableIndex:0,library:null,transitions:null,states:0,start:-12,any:-11,planned:-12,current:-12,action:-1,
  frameCount:0,interruptible:0,quiet:0,align:0,loopDepth:0,loopCounts:new Int16Array(16),loopPositions:new Int16Array(16),
  history:new Int16Array(10),levels:Array.from({length:levels},createStack),level:0,layers:Array.from({length:layers},createStack),
  layerFirst:new Int16Array(layers).fill(-1),layerAction:new Int16Array(layers).fill(-1),layerRepeat:new Int16Array(layers),
  cues:0,layerCues:0,lookSprite:0,targetSprite:0,swing:0,alignBall:{set:0,ball:0,x:0,y:0},alignGoal:0,
  acuteness:4,acutenessDefault:4,trackMode:0,reverseTrack:0,updates:0,trace:null};
}
const stackOf=sprite=>sprite.levels[sprite.level];
const note=(sprite,...event)=>{if(sprite.trace)sprite.trace.push(event);};
// 1068:76a6 (vtable +0x90): push words onto a stack (compacted first) up to endPos, which is not pushed. sequence2(a, b)
// pushes the frames a..b in either direction, sequenceToEnd1(a) a, a + 1, ... up to the frame whose flags have bit 2
// (the last of its animation), sequenceToStart1(a) down to bit 1 (the first): the ballz's +0x70 (1030:2fd4), the frame
// header's seventh word. Their operands are read by 1068:7629: a rand2 there takes the next table value, v % max(1, hi
// - lo + 1) + lo. Every other word, operands included, is pushed as it is (so a rand2 elsewhere is evaluated later).
function pushWords(sprite,stack,words,at,body){
 compact(stack);
 const value=()=>{const w=words[at++];if(w!==op.rand)return w;const lo=words[at++],hi=words[at++];return s16(tableValue(sprite)%Math.max(1,s16(hi-lo+1))+lo);};
 for(;;){
  const w=words[at++];
  if(w===op.endPos)return;
  if(w===op.sequence){const a=value(),b=value();if(a<=b)for(let f=a;f<=b;f++)pushWord(stack,f);else for(let f=a;f>=b;f--)pushWord(stack,f);}
  else if(w===op.sequenceToEnd){let f=s16(value()-1);do{f=s16(f+1);pushWord(stack,f);}while(!(body.frameFlags(f)&2));}
  else if(w===op.sequenceToStart){let f=s16(value()+1);do{f=s16(f-1);pushWord(stack,f);}while(!(body.frameFlags(f)&1));}
  else pushWord(stack,w);
 }
}
const pushList=(sprite,list,body)=>pushWords(sprite,stackOf(sprite),[...list,op.endPos],0,body);
// 1068:4ff4: a chain of up to five transition actions from state from to state to, through the table T[start * S +
// end] (32-bit index), nested loops over the states in order, each link checked through the action records (an empty
// entry reads action 0's): direct, then two, three, four, five actions. Fills out; answers whether one was found.
function searchTransitions(sprite,out,from,to){
 const T=sprite.transitions,S=sprite.states,A=sprite.library.actions,t=(r,c)=>T[r*S+c],end=a=>A[a].end,start=a=>A[a].start;
 if(t(from,to)!==0){out[0]=t(from,to);return true;}
 for(let i=0;i<S;i++)if(t(from,i)!==0&&t(i,to)!==0&&end(t(from,i))===start(t(i,to))){out[0]=t(from,i);out[1]=t(i,to);return true;}
 for(let i=0;i<S;i++)if(t(from,i)!==0)for(let j=0;j<S;j++)if(t(j,to)!==0&&end(t(from,i))===start(t(i,j))&&end(t(i,j))===start(t(j,to))){out[0]=t(from,i);out[1]=t(i,j);out[2]=t(j,to);return true;}
 for(let i=0;i<S;i++)if(t(from,i)!==0)for(let j=0;j<S;j++)if(t(j,to)!==0)for(let k=0;k<S;k++)if(t(i,k)!==0&&end(t(from,i))===start(t(i,k))&&end(t(i,k))===start(t(k,j))&&end(t(k,j))===start(t(j,to))){
  out[0]=t(from,i);out[1]=t(i,k);out[2]=t(k,j);out[3]=t(j,to);return true;}
 for(let i=0;i<S;i++)if(t(from,i)!==0)for(let j=0;j<S;j++)if(t(j,to)!==0)for(let k=0;k<S;k++)if(t(i,k)!==0)for(let l=0;l<S;l++)if(t(k,l)!==0&&end(t(from,i))===start(t(i,k))&&end(t(i,k))===start(t(k,l))&&end(t(k,l))===start(t(l,j))&&end(t(l,j))===start(t(j,to))){
  out[0]=t(from,i);out[1]=t(i,k);out[2]=t(k,l);out[3]=t(l,j);out[4]=t(j,to);return true;}
 return false;
}
// 1068:68b4: from the planned state to target. Nothing when they are equal, while +0x26bb is set, or when either is the
// "any" state; the library's start state takes any other at once; else the transition actions found are played (-1:
// a variant from the table), "###WARNING: no transition for %d to %d" when there are none.
function transitionTo(sprite,target,body){
 if(sprite.planned===target||sprite.quiet!==0||sprite.any===target||sprite.planned===sprite.any)return;
 if(sprite.start===target||sprite.planned===sprite.start){sprite.planned=sprite.start;return;}
 const found=new Int16Array(5).fill(-1);
 if(!searchTransitions(sprite,found,sprite.planned,target))note(sprite,'warning','no transition',sprite.planned,target);
 for(const a of found)if(a>=0)playOddballzAction(sprite,a,-1,body);
}
// 1068:6fb0 (vtable +0x94): play action (script: a variant, or -1 for the next table value modulo the action's count).
// The history (+0x2671) takes it first; the transitions to its start state are pushed (1068:69ee); then [actionStart1
// action], its script's words, [alignScripts0 actionDone0]; the planned state becomes its end state unless that is the
// "any" state.
export function playOddballzAction(sprite,action,script,body){
 const library=sprite.library??fail('The creature has no script library.'),row=library.actions[action]??fail(`The script library has no action ${action}.`);
 sprite.history.copyWithin(1,0,9);sprite.history[0]=action;
 if(script===-1)script=tableValue(sprite);
 const at=oddballzScriptAt(library,action,script%row.count);
 note(sprite,'play',action,script%row.count);
 transitionTo(sprite,row.start,body);
 sprite.quiet=0;
 pushList(sprite,[op.actionStart,action],body);
 pushWords(sprite,stackOf(sprite),library.pool,at+1,body);
 pushList(sprite,[op.alignScripts,op.actionDone],body);
 if(row.end!==sprite.any)sprite.planned=row.end;
}
// 1068:3c8d mode 2 (vtable +0x70, as 1068:2d9a calls it, with no action playing): the planned state is the current one,
// loops and levels are dropped, the stack is emptied and [disableFudgeAim1 0, glueScriptsBall1 <default glue ball>] is
// pushed. (Its other modes interrupt a running action; they belong to the brain.)
function clearForLoad(sprite,body){
 if(sprite.action>=0)fail('Clearing a playing action is not ported.');
 sprite.loopDepth=0;sprite.planned=sprite.current;sprite.quiet=0;sprite.level=0;
 const stack=stackOf(sprite);stack.pos=stack.top=0;sprite.alignGoal=0;sprite.alignBall.set=0;
 pushList(sprite,[op.disableFudgeAim,0,op.glueScriptsBall,body.defaultGlue],body);
}
// 1068:3c8d modes 1 and 2 (vtable +0x70) with an action playing or not: what the creature is doing is dropped. Mode 1
// does nothing to an action that may not be interrupted (+0x26b9, or its record's word 10) once it has played two
// frames (it goes on as mode 0, not ported). With an action playing, the frames left in the current level's stack
// are counted up to its actionDone0 or interruptionsEnable0 (rand2 operands drawn as the interpreter draws them, other
// operands skipped by the table's counts), the read position kept; the creature is taken to be in the action's start
// state when more frames are left than it has played, else in its end state. Then loops, levels and the stack are
// emptied, the action's actionDone0 is pushed, and [disableFudgeAim1 0, glueScriptsBall1 <the action's glue ball, else
// the default one>].
export function clearOddballzScript(sprite,mode,body){
 const library=sprite.library,row=sprite.action>=0?library.actions[sprite.action]:null;
 sprite.loopDepth=0;
 if(mode===1){let free=sprite.interruptible;if(row&&row.transition!==0)free=0;if(free===0&&sprite.frameCount>1)fail('Interrupting an action that may not be interrupted (1068:3c8d mode 0) is not ported.');}
 else if(mode!==2)fail(`1068:3c8d mode ${mode} is not ported.`);
 let state;
 if(!row)state=sprite.current;
 else{
  const stack=stackOf(sprite),keep=stack.pos;let left=0;
  while(!empty(stack)){const w=operand(sprite,stack);if(w===op.actionDone||w===op.interruptionsEnable)break;if(w<30000)left++;else skip(stack,tableCount(w));}
  stack.pos=keep;state=sprite.frameCount<left?row.start:row.end;sprite.current=state;
 }
 sprite.planned=state;sprite.loopDepth=0;sprite.quiet=0;sprite.level=0;
 const stack=stackOf(sprite);stack.pos=stack.top=0;sprite.alignGoal=0;sprite.alignBall.set=0;
 if(row)pushList(sprite,[op.actionDone],body);
 let glue=row?(row.glue===body.ballCount?body.defaultGlue:row.glue):body.defaultGlue;if(glue<0||glue>=body.ballCount)glue=body.defaultGlue;
 pushList(sprite,[op.disableFudgeAim,0,op.glueScriptsBall,glue],body);
}
// 1068:4283 (vtable +0x74): reset: loops, sprites watched, levels and the stack, the look words (1068:3c62), the
// fudgers (not ported: idle anyway).
function reset(sprite,body){
 sprite.loopDepth=0;sprite.targetSprite=0;sprite.lookSprite=0;sprite.quiet=0;sprite.level=0;
 const stack=stackOf(sprite);stack.pos=stack.top=0;lookReset(sprite,body.state);
 sprite.alignGoal=0;sprite.alignBall.set=0;sprite.interruptible=1;
}
// 1068:2d9a (vtable +0x68): load the library. rand() % 150 is the table's index. Then, for each action whose start or end
// state is the "any" state, each of its scripts is played (with +0x26bb set, so without transitions) after clearing the
// stack, and every word pushed is read back (a rand2 at an operand's place calls rand(), 1088:04b4): a frame there is
// "ERROR: Bad AUTO frame. Action = %d, Script = %d", and the action's start and end become 0, or 0x84 in a library of
// more than 0x85 states. Then T (+0x26bd): for each action with start != end and its transition flag set, in order,
// T[start * S + end] = action if still 0. Then cleared, its states set to the start state, and reset.
export function loadOddballzScripts(sprite,library,body){
 sprite.library=library;sprite.tableIndex=sprite.random.next()%ODDBALLZ_RANDOM_TABLE;
 sprite.states=library.states;sprite.start=library.start;sprite.any=library.any;
 library.actions.forEach((row,a)=>{
  if(row.start!==sprite.any&&row.end!==sprite.any)return;
  for(let k=0;k<row.count;k++){
   clearForLoad(sprite,body);sprite.quiet=1;playOddballzAction(sprite,a,k,body);
   const stack=stackOf(sprite);
   do{
    const w=operand(sprite,stack);
    if(w<30000){row.start=row.end=sprite.states<0x86?0:0x84;note(sprite,'error','Bad AUTO frame',a,k);break;}
    for(let n=tableCount(w);n>0;n--)operand(sprite,stack);
   }while(!empty(stack));
  }
 });
 const S=library.states,T=new Int16Array(S*S);
 library.actions.forEach((row,a)=>{if(row.start!==row.end&&row.transition!==0&&T[row.start*S+row.end]===0)T[row.start*S+row.end]=a;});
 sprite.transitions=T;
 clearForLoad(sprite,body);
 sprite.planned=sprite.current=library.start;sprite.action=-1;sprite.swing=0;sprite.trackMode=0;
 reset(sprite,body);
}
// 1068:6cc2 (vtable +0xa0): layered action on layer layer, played count times (999: for ever): the variant from the
// table, its words on the layer's stack, and its first frame looked up ahead (+0x2615; reading through rand2 operands
// there calls rand()), the stack's place kept; 0 when it has none.
function playLayered(sprite,action,script,count,layer,body){
 if(count===0)return;
 const library=sprite.library,row=library.actions[action]??fail(`The script library has no action ${action}.`),stack=sprite.layers[layer]??fail(`There is no layer ${layer}.`);
 sprite.layerRepeat[layer]=count;sprite.layerAction[layer]=action;
 if(script===-1)script=tableValue(sprite);
 const at=oddballzScriptAt(library,action,script%row.count);
 note(sprite,'layer play',layer,action,script%row.count,count);
 pushWords(sprite,stack,library.pool,at+1,body);
 stack.saved.push(stack.pos);
 // The count of words left is the top less the table's operand count + 1 a verb, which a rand2 operand (three words)
 // does not match: the look-ahead can read past the words pushed, into what the stack held before (here as there).
 let left=stack.top;
 for(;left!==0;){
  const w=operand(sprite,stack);sprite.layerFirst[layer]=w;
  if(w<30000)break;
  const n=tableCount(w);skip(stack,n);left=left-n-1;
 }
 if(stack.pos>stack.top)note(sprite,'error','layer look-ahead past its words',layer);
 stack.pos=stack.saved.pop();
 if(left===0)sprite.layerFirst[layer]=0;
}
// The creature's BallState words the interpreter writes (body.state): 0 frame, 9 pan (body), 0x20 eye widening, 0x2f
// look mode, 0x41..0x45 layers' first frames, 0x46..0x4a layers' frames.
const LAYER_FIRST=0x41,LAYER_FRAME=0x46,EYE_WIDEN=0x20,LOOK_MODE=0x2f;
// 1068:3c62 (vtable +0xcc), before every look-at verb: head tracking's acuteness back to its default, look mode 1, eye
// widening 0.
function lookReset(sprite,state){sprite.acuteness=sprite.acutenessDefault;state[LOOK_MODE]=1;state[EYE_WIDEN]=0;}
// 1070:3d8c: the sound verbs, reading from stack (the main one or a layer's). A play or queue verb reads its operands,
// keeps those >= 0 and, if any, picks one with rand() % count; a play goes on to 1068:85aa, which draws one more rand()
// for its pitch (100 + 0 - rand() % 1). Milestone 5 plays no sound: each is recorded. Answers whether it was a sound verb.
function soundVerb(sprite,w,stack){
 const name=ODDBALLZ_VERBS[w-30000]?.name??'';
 if(w===op.soundEmptyQueue||w===op.soundStop){note(sprite,'sound',name);return true;}
 if(w===op.soundLoop||w===op.soundSetPan||w===op.soundSetDefltVocPitch||w===op.soundSetPitch||w===op.soundSetVolume){note(sprite,'sound',name,operand(sprite,stack));return true;}
 const play=w>=SOUND_PLAY&&w<SOUND_PLAY+5,queue=w>=SOUND_QUEUE&&w<SOUND_QUEUE+5;
 if(!play&&!queue)return false;
 const count=w-(play?SOUND_PLAY:SOUND_QUEUE)+1,kept=[];
 for(let i=0;i<count;i++){const v=operand(sprite,stack);if(v>-1)kept.push(v);}
 if(kept.length){const sound=kept[sprite.random.next()%kept.length];if(play)sprite.random.next();note(sprite,'sound',name,sound);}
 else note(sprite,'sound',name,-1);
 return true;
}
// The verbs that set fudgers (1068:79fa picks them: one of 76, or a group) or that need head tracking, sprites or
// aiming: their operands are read as the interpreter reads them (rand2 calls rand()) and recorded.
const RECORDED=new Set(['alignFudgeBallToPtSetup','disableFudgeAim','enableFudgeAim','resetFudger','resumeFudging','setFudgeAimDefaults',
 'setFudgerDrift','setFudgerRate','setFudgerTarget','setFudgerNow','stopFudging','suspendFudging','lookAtLocation','lookAtSprite','enableSwing'].map(name=>op[name]));
// 1070:0052, one update of the script sprite: read the stack until a frame (BallState word 0) or the end of what was
// pushed. The body (creature.js, or a test's) provides state (the BallState words), frameFlags(frame), defaultGlue,
// stage {width, height}, alignedFrame(frame) (a frame read while alignScripts is pending) and endOfUpdate(glue) (the
// sprite's rectangle; glue: the ball glued this update or -1). Answers bit 1 when nothing is left to play.
export function stepOddballzScript(sprite,body){
 const state=body.state;let glue=-1,answer=0,lookUser=false,alignGo=false,throwMe=false;
 sprite.cues=0;sprite.layerCues=0;sprite.updates++;
 for(;;){
  let stack=stackOf(sprite);
  if(empty(stack)){
   if(sprite.level!==0){const up=sprite.levels[--sprite.level];sprite.planned=up.state;sprite.action=up.action;continue;}
   break;
  }
  const w=operand(sprite,stack);
  // A frame ends the update; a frame read while alignScripts0 is pending is only used to align the new script with
  // the frame drawn last (body.alignedFrame), and the reading goes on (1070:0052 at 1070:23a7: [bp-6] stays 0).
  if(w<30000){
   if(sprite.align===0){state[0]=w;note(sprite,'frame',w);break;}
   sprite.align=0;body.alignedFrame(w,lookUser);note(sprite,'aligned frame',w);continue;
  }
  switch(w){
   case op.startPos:case op.endPos:break;
   case op.actionDone:{
    if(sprite.action>=0){const row=sprite.library.actions[sprite.action];if(row.end!==sprite.any)sprite.current=row.end;}
    sprite.interruptible=1;note(sprite,'action done',sprite.action);sprite.action=-1;break;
   }
   case op.actionStart:{
    sprite.action=operand(sprite,stack);sprite.frameCount=0;const row=sprite.library.actions[sprite.action]??fail(`actionStart names no action (${sprite.action}).`);
    sprite.interruptible=row.glue!==body.ballCount+1?1:0;if(row.start!==sprite.any)sprite.current=row.start;note(sprite,'action start',sprite.action);break;
   }
   case op.alignScripts:sprite.align=1;break;
   case op.alignBallToPtSetup:sprite.alignBall={set:1,ball:operand(sprite,stack),x:operand(sprite,stack),y:operand(sprite,stack)};alignGo=false;note(sprite,'verb','alignBallToPtSetup3',sprite.alignBall.ball,sprite.alignBall.x,sprite.alignBall.y);break;
   case op.alignBallToPtGo:if(sprite.alignBall.set){alignGo=true;sprite.alignBall.set=0;}note(sprite,'verb','alignBallToPtGo0');break;
   case op.alignBallToPtStop:break;
   case op.cueCode:{const c=operand(sprite,stack);sprite.cues=(sprite.cues|(1<<(c&31)))>>>0;note(sprite,'cue',c);break;}
   case op.debugCode:note(sprite,'debug',operand(sprite,stack));break;
   case op.disableSwing:sprite.swing=0;break;
   case op.endLoop:case op.endLoopAlign:{
    const d=sprite.loopDepth;if(d===0)break;
    if(sprite.loopCounts[d]!==999)sprite.loopCounts[d]--;
    if(sprite.loopCounts[d]<1)sprite.loopDepth--;else{stack.pos=sprite.loopPositions[d];if(w===op.endLoopAlign)glue=body.defaultGlue;}
    break;
   }
   case op.glueScripts:glue=body.defaultGlue;break;
   case op.glueScriptsBall:{const b=operand(sprite,stack);glue=b<0||b===body.ballCount?body.defaultGlue:b;break;}
   case op.lookAtRandomPt:{
    lookReset(sprite,state);const x=sprite.random.next()%body.stage.width,y=sprite.random.next()%body.stage.height;
    sprite.lookSprite=0;note(sprite,'verb','lookAtRandomPt0',x,y);break;
   }
   case op.lookAtUser:lookReset(sprite,state);lookUser=true;sprite.lookSprite=0;state[LOOK_MODE]=2;state[EYE_WIDEN]=0;note(sprite,'verb','lookAtUser0');break;
   case op.lookFoward:lookReset(sprite,state);sprite.lookSprite=0;note(sprite,'verb','lookFoward0');break;
   case op.playAction:{
    const a=operand(sprite,stack),n=operand(sprite,stack);note(sprite,'verb','playAction2',a,n);
    if(n!==0){pushLevel(sprite);for(let i=n;i>0;i--)playOddballzAction(sprite,a,-1,body);transitionTo(sprite,sprite.planned,body);}
    break;
   }
   case op.playLayeredAction:{const a=operand(sprite,stack),n=operand(sprite,stack),layer=operand(sprite,stack);note(sprite,'verb','playLayeredAction3',a,n,layer);playLayered(sprite,a,-1,n,layer,body);break;}
   case op.playTransitionToAction:{const a=operand(sprite,stack);note(sprite,'verb','playTransitionToAction1',a);pushLevel(sprite);transitionTo(sprite,(sprite.library.actions[a]??fail(`No action ${a}.`)).start,body);break;}
   case op.setHeadTrackAcuteness:{const v=operand(sprite,stack);sprite.acuteness=v<1?sprite.acutenessDefault:v;break;}
   case op.setHeadTrackMode:sprite.trackMode=operand(sprite,stack);break;
   case op.setReverseHeadTrack:sprite.reverseTrack=operand(sprite,stack);break;
   case op.startLoop:{
    const n=operand(sprite,stack);
    if(n===0){
     let depth=0;
     do{
      const v=operand(sprite,stack);
      if(v===op.endLoop||v===op.endLoopAlign){if(depth--===0)break;}
      if(v===op.startLoop)depth++;
      if(v>29999)skip(stack,tableCount(v));
     }while(!empty(stack));
    }else{
     const d=++sprite.loopDepth;if(d>=10)note(sprite,'error','loop nesting overflow');if(d>=sprite.loopCounts.length)fail('Loops nest too deep.');
     sprite.loopCounts[d]=n;sprite.loopPositions[d]=stack.pos;
    }
    break;
   }
   case op.targetSprite:{
    const a=operand(sprite,stack),x=operand(sprite,stack),y=operand(sprite,stack),z=operand(sprite,stack);
    sprite.targetSprite=a===0?0:a;note(sprite,'verb','targetSprite4',a,x,y,z);break;
   }
   case op.throwMe:throwMe=true;note(sprite,'verb','throwMe0');break;
   default:
    if(RECORDED.has(w)){
     if(w===op.lookAtLocation||w===op.lookAtSprite)lookReset(sprite,state);
     const values=Array.from({length:tableCount(w)},()=>operand(sprite,stack));
     // lookAtSprite1 and enableSwing1 look the sprite up on the stage (1080:17dc): no other sprite is ported, so none
     // is found and none is followed.
     if(w===op.lookAtSprite)sprite.lookSprite=0;
     if(w===op.enableSwing)sprite.swing=0;
     if(w===op.alignFudgeBallToPtSetup)sprite.alignBall.set=1;
     note(sprite,'verb',ODDBALLZ_VERBS[w-30000].name,...values);
    }else if(!soundVerb(sprite,w,stack))note(sprite,'warning','verb not recognized',w);
  }
 }
 sprite.frameCount++;
 if(empty(stackOf(sprite))){sprite.planned=sprite.current;answer|=1;}
 stepLayers(sprite,state,body);
 body.endOfUpdate(glue,{lookUser,alignGo,throwMe});
 if(answer&1){pushList(sprite,[op.alignScripts],body);note(sprite,'done');}
 return answer;
}
// 1068:4eaf (vtable +0xe4): a deeper level for playAction2 / playTransitionToAction1: this level keeps the planned
// state and the action; the new level starts empty with the planned state the current one.
function pushLevel(sprite){
 const here=stackOf(sprite);here.state=sprite.planned;here.action=sprite.action;
 if(++sprite.level>=sprite.levels.length)fail('Scripts nest deeper than the six levels.');
 const next=stackOf(sprite);next.pos=next.top=0;sprite.planned=sprite.current;
}
// The layers, at the end of 1070:0052: each one playing reads its stack to its next frame (BallState words 0x41 + i =
// its first frame, 0x46 + i = this frame); cueCode1 there sets the second cue word (+0x7e31); a sound verb plays as on
// the main stack; any other verb is skipped with the table's operand count. A layer whose stack is empty counts its
// repeats down (999 stays): played again, or switched off (its words -1).
function stepLayers(sprite,state,body){
 sprite.layers.forEach((stack,i)=>{
  if(sprite.layerFirst[i]<0)return;
  if(!empty(stack)){
   do{
    const w=operand(sprite,stack);
    if(w<30000){state[LAYER_FIRST+i]=sprite.layerFirst[i];state[LAYER_FRAME+i]=w;note(sprite,'layer frame',i,w);return;}
    if(w===op.cueCode){const c=operand(sprite,stack);sprite.layerCues=(sprite.layerCues|(1<<(c&31)))>>>0;note(sprite,'layer cue',i,c);}
    else if(!soundVerb(sprite,w,stack))skip(stack,tableCount(w));
   }while(!empty(stack));
  }
  if(--sprite.layerRepeat[i]<1){state[LAYER_FRAME+i]=state[LAYER_FIRST+i]=-1;sprite.layerFirst[i]=-1;sprite.layerAction[i]=-1;note(sprite,'layer off',i);}
  else{if(sprite.layerRepeat[i]===998)sprite.layerRepeat[i]++;playLayered(sprite,sprite.layerAction[i],-1,sprite.layerRepeat[i],i,body);}
 });
}
