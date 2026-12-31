// Oddballz scripts, as the original program runs them (ODDBALLZ.WAD: XPLAT\XSCRSPRT.CPP, segments 1068 and 1070;
// XPLAT\XSTACK.CPP, segment 1088; addresses are Ghidra selector:offset). A creature's script library (SCP, 16-bit
// words) holds actions; an action is one or more scripts (variants); playing an action pushes one script's words onto
// a stack of words, and the interpreter reads that stack once an update until it reaches a frame: one animation frame
// an update. Words below 30000 are frames (global frame numbers of the ballz's animations), the others are verbs
// (ODDBALLZ_VERBS) followed by their operands. What the words do to the creature's body (frames aligned from one
// script to the next, the sprite's rectangle) is the body's (creature.js). Fudger verbs apply when the sprite supplies
// its controller bank; trace-only bodies retain the milestone-5 interface. Look tracking also uses supplied banks;
// target tracking samples the resolved stage owner twice per update, before gaze and the script layers.
import {x87Int,x87Double,x87Mul,x87Div,x87Round,x87Store,x87Chop} from './raster.js';
import {playOddballzTransformedSound} from './response-sound.js';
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
function parseScpToken16(tok){
 if(typeof tok==='number'&&Number.isInteger(tok))return s16(tok);
 if(typeof tok==='string'&&tok.startsWith('op:')){
  const ord=Number(tok.slice(3));
  if(Number.isInteger(ord)&&ord>=0&&ord<2768)return s16(ODDBALLZ_VERB_BASE+ord);
 }
 fail(`Invalid SCP token: ${tok}`);
}
export function encodeOddballzScripts(doc){
 if(!doc||doc.format!=='reframed-scp-v1'||doc.wordBits!==16||doc.signature!==ODDBALLZ_SCRIPT_TEXT||!Array.isArray(doc.actions)||!Array.isArray(doc.scripts))fail('Not an Oddballz reframed-scp-v1 script library.');
 const states=doc.stateCount|0,start=doc.startState|0,any=(doc.reservedWord??0)|0,count=doc.actions.length;
 if(states<1||count<1)fail('The script library has no states or no actions.');
 const poolWords=[],scriptOffsets=new Array(doc.scripts.length);
 for(let i=0;i<doc.scripts.length;i++){
  const tokens=doc.scripts[i]?.tokens;
  if(!Array.isArray(tokens)||tokens.length<2)fail(`Invalid script entry ${i}.`);
  scriptOffsets[i]=poolWords.length;
  poolWords.push(s16(tokens.length+1));
  for(let j=0;j<tokens.length;j++)poolWords.push(parseScpToken16(tokens[j]));
 }
 const textLen=ODDBALLZ_SCRIPT_TEXT.length,out=new Uint8Array(textLen+1+8+count*16+4+poolWords.length*2),view=new DataView(out.buffer);
 for(let i=0;i<textLen;i++)out[i]=ODDBALLZ_SCRIPT_TEXT.charCodeAt(i);
 let at=textLen+1;
 view.setInt16(at,states,true);view.setInt16(at+2,start,true);view.setInt16(at+4,any,true);view.setInt16(at+6,count,true);at+=8;
 for(let n=0;n<count;n++){
  const act=doc.actions[n],meta=Array.isArray(act.metadata)?act.metadata:[0,0,0];
  if(!act.scriptCount||act.scriptCount<1)fail(`Action ${n} has no script.`);
  const offset=act.firstScript!==undefined?scriptOffsets[act.firstScript]:(act.poolWordOffset??0);
  view.setInt16(at,act.scriptCount,true);view.setInt16(at+2,act.startState,true);view.setInt16(at+4,act.endState,true);
  view.setInt16(at+6,meta[0]??0,true);view.setInt16(at+8,meta[1]??0,true);view.setInt16(at+10,meta[2]??0,true);
  view.setUint32(at+12,offset,true);at+=16;
 }
 view.setUint32(at,poolWords.length,true);at+=4;
 for(let i=0;i<poolWords.length;i++)view.setInt16(at+2*i,poolWords[i],true);
 return out;
}
export function readOddballzScripts(bytes){
 if(bytes.length>0&&bytes[0]===0x7b){
  let doc;try{doc=JSON.parse(new TextDecoder().decode(bytes));}catch{doc=null;}
  if(!doc||doc.format!=='reframed-scp-v1'||doc.wordBits!==16||doc.signature!==ODDBALLZ_SCRIPT_TEXT||!Array.isArray(doc.actions)||!Array.isArray(doc.scripts))fail('Not an Oddballz script library.');
  const states=doc.stateCount|0,start=doc.startState|0,any=(doc.reservedWord??0)|0,rawActions=doc.actions,rawScripts=doc.scripts;
  if(states<1||rawActions.length<1)fail('The script library has no states or no actions.');
  let totalWords=0;
  for(let i=0;i<rawScripts.length;i++)totalWords+=(rawScripts[i]?.tokens?.length??0)+1;
  const pool=new Int16Array(totalWords),scriptOffsets=new Int32Array(rawScripts.length);
  let wp=0;
  for(let i=0;i<rawScripts.length;i++){
   const tokens=rawScripts[i]?.tokens;
   if(!Array.isArray(tokens))fail(`Invalid script entry ${i}.`);
   scriptOffsets[i]=wp;
   pool[wp++]=tokens.length+1;
   for(let j=0;j<tokens.length;j++)pool[wp++]=parseScpToken16(tokens[j]);
  }
  const actions=new Array(rawActions.length);
  for(let n=0;n<rawActions.length;n++){
   const act=rawActions[n],meta=Array.isArray(act.metadata)?act.metadata:[0,0,0],sc=act.scriptCount|0;
   if(sc<1)fail(`Action ${n} has no script.`);
   const offset=act.firstScript!==undefined?scriptOffsets[act.firstScript]:(act.poolWordOffset>>>0);
   let o=offset;
   for(let k=0;k<sc;k++){if(o+1>=totalWords||pool[o]<3||pool[o+1]!==30000)fail(`###WARNING corruption (action = ${n} script = ${k})`);o+=pool[o];}
   actions[n]={count:sc,start:s16(act.startState),end:s16(act.endState),glue:s16(meta[0]??0),word8:s16(meta[1]??0),transition:s16(meta[2]??0),offset};
  }
  return{text:ODDBALLZ_SCRIPT_TEXT,states,start,any,actions,pool};
 }
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),end=bytes.indexOf(0);
 if(end<0)fail('The script library\'s text is not closed.');
 let text='';for(let i=0;i<end;i++)text+=String.fromCharCode(bytes[i]);
 if(text!==ODDBALLZ_SCRIPT_TEXT)fail('Not an Oddballz script library.');
 let at=end+1;const word=()=>{if(at+2>bytes.length)fail('The script library is truncated.');const v=view.getInt16(at,true);at+=2;return v;};
 const states=word(),start=word(),any=word(),count=word();
 if(states<1||count<1)fail('The script library has no states or no actions.');
 const actions=new Array(count);
 for(let n=0;n<count;n++){
  if(at+16>bytes.length)fail('The script library is truncated.');
  actions[n]={count:view.getInt16(at,true),start:view.getInt16(at+2,true),end:view.getInt16(at+4,true),glue:view.getInt16(at+6,true),word8:view.getInt16(at+8,true),transition:view.getInt16(at+10,true),offset:view.getUint32(at+12,true)};
  at+=16;
 }
 if(at+4>bytes.length)fail('The script library is truncated.');
 const size=view.getUint32(at,true);at+=4;if(at+2*size>bytes.length)fail('The script pool runs past the end.');
 const pool=new Int16Array(size);
 for(let i=0,p=at;i<size;i++,p+=2)pool[i]=bytes[p]|(bytes[p+1]<<8);
 for(let n=0;n<count;n++){
  const row=actions[n];
  if(row.count<1)fail(`Action ${n} has no script.`);
  let o=row.offset;
  for(let k=0;k<row.count;k++){if(o+1>=size||pool[o]<3||pool[o+1]!==30000)fail(`###WARNING corruption (action = ${n} script = ${k})`);o+=pool[o];}
 }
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
const createStack=capacity=>({words:new Int16Array(capacity),pos:0,top:0,saved:[],state:0,action:0,most:0});
function pushWord(stack,word){if(stack.top>=stack.words.length)fail(`A script stack is full (${stack.words.length} words).`);stack.words[stack.top++]=word;if(stack.top>stack.most)stack.most=stack.top;}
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
// 1068:10d0 configures the script sprite, including 150 rand() values for the table.
// The raw constructor 1068:0524 does not fill it; the library comes with load (1068:2d9a).
export function createOddballzScriptSprite(random,{levels=ODDBALLZ_SCRIPT_LEVELS,layers=ODDBALLZ_SCRIPT_LAYERS,stackWords=ODDBALLZ_STACK_WORDS}={}){
 const table=new Int16Array(ODDBALLZ_RANDOM_TABLE);for(let i=0;i<table.length;i++)table[i]=random.next();
 const stack=()=>createStack(stackWords);
 return{random,table,tableIndex:0,library:null,transitions:null,states:0,start:-12,any:-11,planned:-12,current:-12,action:-1,
  frameCount:0,interruptible:0,quiet:0,align:0,loopDepth:0,loopCounts:new Int16Array(16),loopPositions:new Int16Array(16),
  history:new Int16Array(10),levels:Array.from({length:levels},stack),level:0,layers:Array.from({length:layers},stack),
  layerFirst:new Int16Array(layers).fill(-1),layerAction:new Int16Array(layers).fill(-1),layerRepeat:new Int16Array(layers),
  cues:0,layerCues:0,lookSprite:0,targetSprite:0,targetWidth:0,targetHeight:0,targetDivisor:0,swing:0,alignBall:{set:0,ball:0,x:0,y:0},alignGoal:0,
  acuteness:4,acutenessDefault:4,trackMode:0,reverseTrack:0,throwDeceleration:6,updates:0,trace:null};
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
export {pushList as pushOddballzScript,transitionTo as transitionOddballzScript};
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
// pushed. Running actions use clearOddballzScript below.
function clearForLoad(sprite,body){
 if(sprite.action>=0)fail('Clearing a playing action is not ported.');
 sprite.loopDepth=0;sprite.planned=sprite.current;sprite.quiet=0;sprite.level=0;
 const stack=stackOf(sprite);stack.pos=stack.top=0;sprite.alignGoal=0;sprite.alignBall.set=0;
 pushList(sprite,[op.disableFudgeAim,0,op.glueScriptsBall,body.defaultGlue],body);
}
// 1068:3c8d (vtable +0x70). Mode 0 keeps the current stack through actionDone0 or interruptionsEnable0, compacts
// it and swaps it into level 0, dropping parent continuations. Its tail disables fudge aim and aligns the next script.
// Mode 1 takes this path when interruption is disabled (+0x26b9, or the action's word 10) after two frames.
// Otherwise modes 1 and 2 drop the running action. The frames left in the current level's stack
// are counted up to its actionDone0 or interruptionsEnable0 (rand2 operands drawn as the interpreter draws them, other
// operands skipped by the table's counts), the read position kept; the creature is taken to be in the action's start
// state when more frames are left than it has played, else in its end state. Then loops, levels and the stack are
// emptied, the action's actionDone0 is pushed, and [disableFudgeAim1 0, glueScriptsBall1 <the action's glue ball, else
// the default one>].
export function clearOddballzScript(sprite,mode,body){
 const library=sprite.library,row=sprite.action>=0?library.actions[sprite.action]:null;
 sprite.loopDepth=0;
 if(mode===1){let free=sprite.interruptible;if(row&&row.transition!==0)free=0;if(free===0&&sprite.frameCount>1)mode=0;}
 if(mode===0){
  const stack=stackOf(sprite),keep=stack.pos;
  if(empty(stack))fail('Cannot finish an interrupted action from an empty script stack.');
  do{const w=operand(sprite,stack);if(w===op.actionDone||w===op.interruptionsEnable)break;if(w>29999)skip(stack,tableCount(w));}while(stack.pos<stack.top);
  if(stack.pos>stack.top)fail('An interrupted action has a truncated script operand.');
  stack.top=stack.pos;stack.pos=keep;stack.most=Math.max(stack.most,stack.top);compact(stack);
  if(sprite.level!==0){sprite.levels[sprite.level]=sprite.levels[0];sprite.levels[0]=stack;sprite.level=0;}
  sprite.planned=row?row.end:sprite.current;
  pushList(sprite,[op.disableFudgeAim,0,op.alignScripts],body);return;
 }
 if(mode!==1&&mode!==2)fail(`1068:3c8d mode ${mode} is not ported.`);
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
// 1070:0052 stops tilt then roll when throwMe is read; 1068:7d03 runs after
// rectangle/drawn-state publication and the done alignment tail. Bodies that only
// record script effects leave this adapter absent. A release state requires it.
export function createOddballzThrowMotion(sprite,physicalPointer){
 if(!(physicalPointer?.x?.length>=3&&physicalPointer?.y?.length>=3))fail('Throw motion requires three samples of physical pointer history.');
 const bank=i=>sprite.fudgers?.[i]??fail(`Throw motion requires fudger ${i}.`);
 const velocity=history=>{
  const first=s16(Math.trunc(0.75*s16(history[0]-history[1])));
  return Math.max(-125,Math.min(125,s16(Math.trunc(first+0.25*s16(history[1]-history[2])))));
 };
 return{
  begin(){bank(2).stop();bank(1).stop();},
  finish(){
   sprite.swing=0;
   const stack=stackOf(sprite),keep=stack.pos;let count=0;
   try{
    if(empty(stack))fail('Throw motion cannot scan an empty script stack.');
    do{const w=operand(sprite,stack);if(w===op.actionDone)break;if(w<30000)count=s16(count+1);else skip(stack,tableCount(w));}while(stack.pos<stack.top);
    if(stack.pos>stack.top)fail('Throw motion has a truncated script operand.');
   }finally{stack.pos=keep;}
   const duration=s16(count-1),tilt=bank(2),roll=bank(1);
   if(duration<1){tilt.reset();roll.reset();return;}
   tilt.saveAlignment(0);roll.saveAlignment(0);tilt.startAlignment(duration);roll.startAlignment(duration);
   const x=velocity(physicalPointer.x),y=velocity(physicalPointer.y),tx=bank(12),ty=bank(13);
   tx.setDrift(0);ty.setDrift(20);
   tx.startDeceleration(x,sprite.throwDeceleration);ty.startDeceleration(y,sprite.throwDeceleration);
  },
 };
}
//1068:3b24/3b9d copy the inline Sprite block, not its pointed-to owners.
//The random table(+2635), library, stack buffers, Ballz/cache and live RNG stay
//external. +25e1's level pointer slots DO restore, separately from the one
//current stack read-position push/pop. Port traces/update counters stay external.
const PREDICTION_SCALARS=['tableIndex','states','start','any','planned','current','action','frameCount',
 'interruptible','quiet','align','loopDepth','level','cues','layerCues','lookSprite','targetSprite','targetWidth','targetHeight','targetDivisor','swing',
 'alignGoal','acuteness','acutenessDefault','trackMode','reverseTrack','throwDeceleration','table','library','transitions'];
const PREDICTION_ARRAYS=['history','loopCounts','loopPositions','layerFirst','layerAction','layerRepeat'];
const PREDICTION_BANK_FIELDS=['name','type','mode','once','aimDisabled','target','value','velocity','reference',
 'direction','oldDirection','resumeMode','min','max','defaultTarget','alignmentValue','alignmentPending',
 'alignmentFrames','alignmentTicks','alignmentTotal','alignmentStep','swingEnergy','swingDelta','steps',
 'lookahead','damping','maxSpeed','acceleration','savedSpeed','savedAcceleration','savedDamping','drift',
 'deceleration','swingDirection','swingOlder','swingPrevious','swingUnused'];
const ALIGNMENT_FIELDS=['rateX','rateY','totalX','totalY','ticks','frames'];
let predictionSnapshot=null; //native shared DAT_6ba6/6ba8, one snapshot slot
export const isOddballzScriptPredicting=()=>predictionSnapshot!==null;
const copyFields=(owner,names)=>names.map(name=>[Object.hasOwn(owner,name),owner[name]]);
function restoreFields(owner,names,values){
 names.forEach((name,i)=>{if(values[i][0])owner[name]=values[i][1];else delete owner[name];});
}
export function saveOddballzScriptPrediction(sprite,body){
 if(predictionSnapshot)return;
 if(!body.capturePrediction||!body.restorePrediction)fail('Native prediction body snapshot is not ported.');
 const stack=stackOf(sprite);stack.saved.push(stack.pos);
 const saved={sprite,body};predictionSnapshot=saved;
 try{
  saved.scalars=copyFields(sprite,PREDICTION_SCALARS);
  saved.arrays=PREDICTION_ARRAYS.map(name=>({owner:sprite[name],words:sprite[name].slice()}));
  saved.levels={owner:sprite.levels,slots:sprite.levels.slice()};saved.layers={owner:sprite.layers,slots:sprite.layers.slice()};
  saved.banks={owner:sprite.fudgers,slots:Array.from({length:76},(_,i)=>sprite.fudgers?.[i]??fail(`Prediction requires fudger ${i}.`))};
  saved.bankValues=saved.banks.slots.map(bank=>copyFields(bank,PREDICTION_BANK_FIELDS));
  saved.alignBall={owner:sprite.alignBall,values:copyFields(sprite.alignBall,['set','ball','x','y'])};
  const request=sprite.soundActor?.soundRequest;
  if(request)saved.soundRequest={request,values:{...request}};
  saved.spatial=sprite.spatialAlignment?{owner:sprite.spatialAlignment,values:copyFields(sprite.spatialAlignment,ALIGNMENT_FIELDS)}:null;
  saved.bodyState=body.capturePrediction();
 }catch(error){predictionSnapshot=null;stack.pos=stack.saved.pop();throw error;}
}
export function restoreOddballzScriptPrediction(sprite,body){
 const saved=predictionSnapshot;if(!saved)return;
 if(saved.sprite!==sprite||saved.body!==body)fail('Prediction restore requires its original sprite/body owner.');
 predictionSnapshot=null;
 restoreFields(sprite,PREDICTION_SCALARS,saved.scalars);
 PREDICTION_ARRAYS.forEach((name,i)=>{const a=saved.arrays[i];sprite[name]=a.owner;a.owner.set(a.words);});
 for(const name of ['levels','layers']){const a=saved[name];sprite[name]=a.owner;a.owner.length=a.slots.length;a.slots.forEach((owner,i)=>{a.owner[i]=owner;});}
 sprite.fudgers=saved.banks.owner;saved.banks.slots.forEach((bank,i)=>{sprite.fudgers[i]=bank;restoreFields(bank,PREDICTION_BANK_FIELDS,saved.bankValues[i]);});
 sprite.alignBall=saved.alignBall.owner;restoreFields(sprite.alignBall,['set','ball','x','y'],saved.alignBall.values);
 if(saved.soundRequest){
  sprite.soundActor.soundRequest=saved.soundRequest.request;
  Object.assign(sprite.soundActor.soundRequest,saved.soundRequest.values);
 }
 if(saved.spatial){sprite.spatialAlignment=saved.spatial.owner;restoreFields(sprite.spatialAlignment,ALIGNMENT_FIELDS,saved.spatial.values);}else delete sprite.spatialAlignment;
 body.restorePrediction(saved.bodyState);
 const stack=stackOf(sprite);stack.pos=stack.saved.pop();
}
//1068:805d (+c8), after glue and before Y/X controller translation. Old
//accumulator truncations narrow to WORDs before the extended subtraction.
//Every accumulator update stores a float; never force the final endpoint.
const alignmentFloat=value=>Math.fround(x87Store(value,24));
export function applyOddballzSpatialAlignment(sprite,rect){
 if(!sprite.alignGoal)return;
 const a=sprite.spatialAlignment??fail('Spatial alignment accumulators are not ported.');
 const oldX=s16(x87Chop(x87Double(a.totalX))),oldY=s16(x87Chop(x87Double(a.totalY)));
 a.totalX=alignmentFloat(x87Round(x87Double(a.rateX)+x87Double(a.totalX)));
 a.totalY=alignmentFloat(x87Round(x87Double(a.rateY)+x87Double(a.totalY)));
 const dy=s16(x87Chop(x87Round(x87Double(a.totalY)-x87Int(oldY)))),dx=s16(x87Chop(x87Round(x87Double(a.totalX)-x87Int(oldX))));
 rect.left=s16(rect.left+dx);rect.top=s16(rect.top+dy);rect.right=s16(rect.right+dx);rect.bottom=s16(rect.bottom+dy);
 a.ticks=s16(a.ticks+1);if(a.ticks>=s16(a.frames))sprite.alignGoal=0;
}
// 1068:813d (+c4), after publication and the done alignment tail, before throwMe's continuation. Look ahead
// through the current stack without consuming its position; standalone rand2 consumes live RNG, but random
// operands of skipped verbs do not. The ball-count sentinel arms fudgers only, with no predictive body steps.
function finishFudgerAlignment(sprite,body){
 const stack=stackOf(sprite);stack.saved.push(stack.pos);let count=0;
 try{
  if(empty(stack))fail('Fudger alignment cannot scan an empty script stack.');
  do{
   const w=operand(sprite,stack);if(w===op.alignBallToPtStop||w===op.actionDone||w===op.actionStart)break;
   if(w<30000)count=s16(count+1);else skip(stack,tableCount(w));
  }while(stack.pos<stack.top);
  if(stack.pos>stack.top)fail('Fudger alignment has a truncated script operand.');
 }finally{stack.pos=stack.saved.pop();}
 if(count<=0)return;
 for(let i=0;i<76;i++)(sprite.fudgers[i]??fail(`Alignment requires fudger ${i}.`)).startAlignment(count);
 if(sprite.alignBall.ball!==body.ballCount){
  if(!body.predictionPoint)fail('Spatial prediction anchor geometry is not ported.');
  saveOddballzScriptPrediction(sprite,body);let point;
  try{
   for(let i=0;i<count;i++)stepOddballzScript(sprite,body);
   point=body.predictionPoint(sprite.alignBall.ball);
  }finally{restoreOddballzScriptPrediction(sprite,body);}
  sprite.alignGoal=1;
  const dx=s16(-s16(point.x-sprite.alignBall.x)),dy=s16(-s16(point.y-sprite.alignBall.y));
  sprite.spatialAlignment={rateX:alignmentFloat(x87Div(x87Int(dx),x87Int(count))),rateY:alignmentFloat(x87Div(x87Int(dy),x87Int(count))),totalX:0,totalY:0,ticks:0,frames:count};
 }
}
// 1068:4283 (vtable +0x74): reset loops, watched sprites, stack and look words, then all76 existing fudgers.
// The trace-only path keeps its established behavior until a controller bank is explicitly supplied.
export function resetOddballzScriptSprite(sprite,body){
 sprite.loopDepth=0;sprite.targetSprite=0;sprite.lookSprite=0;sprite.quiet=0;sprite.level=0;
 const stack=stackOf(sprite);stack.pos=stack.top=0;lookReset(sprite,body.state);
 sprite.alignGoal=0;sprite.alignBall.set=0;
 if(sprite.fudgers){for(let i=0;i<76;i++)(sprite.fudgers[i]??fail(`Reset requires fudger ${i}.`)).reset();sprite.acuteness=4;}
 sprite.interruptible=1;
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
 resetOddballzScriptSprite(sprite,body);
}
// 1068:6c52 (vtable +0x9c): drop this layer's stack and first frame, stop its repeats.
// The last displayed layer frame and action record remain; a negative first frame disables the layer.
export function clearOddballzScriptLayer(sprite,layer,body){
 const stack=sprite.layers[layer]??fail(`There is no layer ${layer}.`);
 stack.pos=stack.top=0;sprite.layerFirst[layer]=-1;body.state[0x41+layer]=-1;sprite.layerRepeat[layer]=0;
}
// 1068:6cc2 (vtable +0xa0): layered action on layer layer, played count times (999: for ever): the variant from the
// table, its words on the layer's stack, and its first frame looked up ahead (+0x2615; reading through rand2 operands
// there calls rand()), the stack's place kept; 0 when it has none.
function playLayered(sprite,action,script,count,layer,body){
 // 1068:6cc2 checks the script pool before choosing a variant.
 if(sprite.library===null||count===0)return;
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
// ScriptSprite +80 (1068:6a37): whether the given layer has an unread frame. The
// first frame ends the scan; only standalone rand draws live randomness.
// Restore the read position, not RNG. Malformed operands are an explicit
// port boundary rather than a read into unrelated native stack storage.
export {playLayered as playOddballzLayeredAction,emotionLayerHasFrame as oddballzLayerZeroHasFrame,emotionLayerHasFrame as oddballzLayerHasFrame};
function emotionLayerHasFrame(sprite,layer=0){
 const stack=sprite.layers[layer]??fail(`Emotion animation requires script layer${layer}.`);
 if(empty(stack))return false;
 stack.saved.push(stack.pos);
 try{
  while(stack.pos<stack.top){
   if(stack.words[stack.pos]===op.rand&&stack.pos+3>stack.top)fail('Emotion layer has a truncated rand operand.');
   const word=operand(sprite,stack);if(word<30000)return true;
   for(let n=tableCount(word);n>0;n--){
    if(stack.pos>=stack.top)fail('Emotion layer has a truncated verb operand.');
    const width=stack.words[stack.pos]===op.rand?3:1;
    if(stack.pos+width>stack.top)fail('Emotion layer has a truncated rand operand.');
    stack.pos+=width;
   }
  }
  return false;
 }finally{stack.pos=stack.saved.pop();}
}
// Cat +410 (10b8:0ea0) maps ordinary emotions to layered actions.
const EMOTION_ACTIONS=[-1,0x2df,0x30d,0x2e0,0x2e1,0x2e2,0x2e3,0x2e4,0x2e5,0x2e6,0x2e7,0x2e8,0x2e9,0x2ea,0x2eb,0x2ec,
 0x2ed,0x2ee,0x2ef,0x2f0,0x2f1,0x347,0x2f2,0x2f3,0x2f4,0x2f5,0x2f6,0x2f7,0x348,0x2f8,0x2f9,0x2fa,
 0x2fb,0x2fc,0x2fd,0x2fe,0x2ff,0x300,0x301,0x302,0x303,0x304,0x305,0x306,-1,0x370,0x406,0x407];
const EMOTION_INTERRUPTS=[24,30,32,38,41];
// Cat +414 (10b8:0c83), ordinary held/drop/funnel emotion animations.
// Queue the real layer action before the probability draw: its first-frame
// lookahead can consume RNG too. Special44 has a separate sound owner.
export function playOddballzEmotionAnimation(cat,emotion,world){
 const id=s16(emotion);if(id<1||id>=EMOTION_ACTIONS.length)fail(`Emotion animation ${id} requires an unported action or sound record.`);
 const {sprite,body,model}=cat.being??fail('Emotion animation requires a loaded creature.');
 if(emotionLayerHasFrame(sprite)){
  if(EMOTION_INTERRUPTS.includes(id))clearOddballzScriptLayer(sprite,0,body);
  else{
   if(cat.sm.state!==0x30||sprite.random.next()%101>=20||s16(cat.field94e1)<=7)return;
   clearOddballzScriptLayer(sprite,0,body);cat.field94e1=0;
  }
 }
 if(id===44){
  playLayered(sprite,0x349,-1,1,0,body);
  return playOddballzTransformedSound(cat,world);
 }
 playLayered(sprite,EMOTION_ACTIONS[id],-1,1,0,body);
 const roll=sprite.random.next()%101,probability=model.extraSounds;
 if(!Number.isInteger(probability))fail('Emotion animation requires the model Extra Sounds word.');
 if(roll<s16(probability))playLayered(sprite,0x370,-1,1,0,body);
}
// The creature's BallState words the interpreter writes (body.state): 0 frame, 9 pan (body), 0x20 eye widening, 0x2f
// look mode, 0x41..0x45 layers' first frames, 0x46..0x4a layers' frames.
const LAYER_FIRST=0x41,LAYER_FRAME=0x46,EYE_WIDEN=0x20,LOOK_MODE=0x2f;
// 1068:3c62 (vtable +0xcc), before every look-at verb: head tracking's acuteness back to its default, look mode 1, eye
// widening 0.
function lookReset(sprite,state){sprite.acuteness=sprite.acutenessDefault;state[LOOK_MODE]=1;state[EYE_WIDEN]=0;}
const lookBank=(sprite,i)=>sprite.fudgers[i]??fail(`Look tracking requires fudger ${i}.`);
const lookWrap=value=>{value=s16(value);while(value<-128)value+=256;while(value>128)value-=256;return value;};
// ScriptSprite +ac (1068:7230): neck point in the published Sprite rectangle,
// not the interpreter's working rectangle. WORD differences are stored floats;
// eye division takes AX as a signed WORD, whereas distance/acuteness is DWORD.
// atan2 is stored double; Math's transcendental results retain the same explicit
// precision boundary as the pose/raster code, not an x87 transcendental proof.
export function lookAtPoint(sprite,body,point){
 if(!sprite.fudgers)return;
 const head=lookBank(sprite,3),low=s16(head.min),high=s16(head.max),state=body.state;
 if(point===null){for(const i of [3,4,10,11])lookBank(sprite,i).setTarget(0);state[LOOK_MODE]=1;return;}
 // +30 returns both point words before +ac invokes the posing callback.
 const tx=s16(point.x),ty=s16(point.y),origin=(body.lookPoint??fail('Look tracking requires the projected neck point.'))();
 let x=Math.fround(s16(origin.x-tx)),y=Math.fround(s16(origin.y-ty));
 if(sprite.reverseTrack){x=Math.fround(-x);y=Math.fround(-y);}
 lookBank(sprite,10).setTarget(Math.trunc(s16(-x)/10)|0);lookBank(sprite,11).setTarget(Math.trunc(s16(-y)/10)|0);state[LOOK_MODE]=1;
 let rotation=0,tilt=0;
 if(x!==0||y!==0){
  const divisor=s16(sprite.acuteness);if(divisor===0)fail('Look tracking requires nonzero acuteness divisor.');
  // Both signed WORD differences (also after reversal) are exact, so their squared sum is an integer <= 2^31.
  // Squares have exact integer roots. Every nonsquare root differs from the nearest integer k by
  // |n-k*k|/(sqrt(n)+k) > 1/92700, well above one double or extended-precision rounding step here.
  const angle=Math.atan2(y,x),distance=Math.trunc(Math.sqrt(x*x+y*y));
  const radius=Math.max(-64,Math.min(64,Math.trunc(distance/divisor)));
  rotation=s16(x87Chop(x87Mul(x87Int(radius),x87Double(Math.cos(angle)))));
  tilt=s16(x87Chop(x87Mul(x87Int(radius),x87Double(Math.sin(angle)))));
  const pan=state[9];
  if(sprite.trackMode===1)rotation=lookWrap(pan<-64||pan>64?s16(128-pan-rotation):s16(rotation-pan));
  else rotation=s16(rotation-pan);
 }
 if(sprite.trackMode===0){
  if(rotation>high&&rotation>130&&lookWrap(s16(high-state[9]))<-64)rotation=high;
  if(rotation<high&&rotation<-130&&lookWrap(s16(low-state[9]))>64)rotation=low;
 }
 head.setTarget(lookWrap(rotation));lookBank(sprite,4).setTarget(tilt);
}
// Sprite +23a9 points to the sound owner; +23ad is a separate inline request.
// The original shares the request with direct physical calls and all script layers.
export function bindOddballzScriptSound(sprite,actor,shell){
 actor.soundRequest??={loop:0,pan:0,pitch:100,volume:100,id:0,filenameFlag:0};
 sprite.soundActor=actor;sprite.soundShell=shell;
}
function restoreSoundDefaults(actor){
 const request=actor.soundRequest,defaults=actor.sound.requestDefaults;
 request.loop=defaults.field3a;request.pan=defaults.field3c;
 request.pitch=defaults.field40;request.volume=defaults.field44;request.filenameFlag=0;
}
// 1070:3d8c handles both the main and layered streams. Queues retain the
// scripted pan. 1068:85aa computes direct playback pan on a local request.
function soundVerb(sprite,w,stack){
 const name=ODDBALLZ_VERBS[w-30000]?.name??'',actor=sprite.soundActor;
 if(w===op.soundEmptyQueue||w===op.soundStop){
  if(w===op.soundEmptyQueue)actor?.sound.clear();
  else if(actor)actor.sound.stop();
  else sprite.random.next();
  note(sprite,'sound',name);return true;
 }
 if(w===op.soundLoop||w===op.soundSetPan||w===op.soundSetDefltVocPitch||w===op.soundSetPitch||w===op.soundSetVolume){
  const value=operand(sprite,stack);
  if(actor){
   if(w===op.soundLoop)actor.soundRequest.loop=value;
   else if(w===op.soundSetPan)actor.soundRequest.pan=value;
   else if(w===op.soundSetPitch)actor.soundRequest.pitch=value;
   else if(w===op.soundSetVolume)actor.soundRequest.volume=value;
   else actor.sound.requestDefaults.field40=value;
  }
  note(sprite,'sound',name,value);return true;
 }
 const play=w>=SOUND_PLAY&&w<SOUND_PLAY+5,queue=w>=SOUND_QUEUE&&w<SOUND_QUEUE+5;
 if(!play&&!queue)return false;
 const count=w-(play?SOUND_PLAY:SOUND_QUEUE)+1,kept=[];
 for(let i=0;i<count;i++){const v=operand(sprite,stack);if(v>-1)kept.push(v);}
 if(!kept.length){note(sprite,'sound',name,-1);return true;}
 const id=kept[sprite.random.next()%kept.length];
 if(actor){
  const request=actor.soundRequest;request.id=id;
  if(play){
   const shell=sprite.soundShell;
   const pan=Math.max(-100,Math.min(100,Math.trunc(s16(actor.middle.x)*200/shell.width)-100));
   sprite.random.next(); // The native call still draws when the pitch range is zero.
   actor.sound.admit({...request,pan},shell);
  }else actor.sound.enqueueIndexed(request);
  restoreSoundDefaults(actor);
 }else if(play)sprite.random.next();
 note(sprite,'sound',name,id);
 return true;
}
// The verbs that set fudgers (1068:79fa picks them: one of 76, or a group) or that need head tracking, sprites or
// aiming: their operands are read as the interpreter reads them (rand2 calls rand()) and recorded.
const RECORDED=new Set(['alignFudgeBallToPtSetup','disableFudgeAim','enableFudgeAim','resetFudger','resumeFudging','setFudgeAimDefaults',
 'setFudgerDrift','setFudgerRate','setFudgerTarget','setFudgerNow','stopFudging','suspendFudging','lookAtLocation','lookAtSprite','enableSwing'].map(name=>op[name]));
const FUDGE_METHODS=new Map([
 ['alignFudgeBallToPtSetup','saveAlignment'],['disableFudgeAim','disableAim'],['enableFudgeAim','enableAim'],
 ['resetFudger','reset'],['resumeFudging','resume'],['setFudgeAimDefaults','configure'],['setFudgerDrift','setDrift'],
 ['setFudgerRate','setRate'],['setFudgerTarget','setTarget'],['setFudgerNow','setNow'],['stopFudging','stop'],['suspendFudging','suspend'],
].map(([verb,method])=>[op[verb],method]));
// 1068:79fa builds a sparse selection table, then the verb scans its slots in
// order. Selector82 deliberately stores bank21 in slot22 (7b90..7ba7).
const FUDGE_GROUPS=[[6,7],[8,9],[19,20],[21,22],[23,24],[21,23],[21,24],[21,22,23,24],
 [25,26],[27,28],[25,27],[26,28],[25,26,27,28],Array.from({length:76},(_,i)=>i)];
function applyFudgerVerb(sprite,word,values){
 const method=FUDGE_METHODS.get(word);if(!sprite.fudgers||!method)return;
 const [selector,...args]=values;
 if(selector<0)fail(`Negative native fudger selector ${selector} is not ported.`);
 const selected=selector<76?[selector]:FUDGE_GROUPS[selector-76]??[];
 for(const index of selected){
  const controller=sprite.fudgers[index]??fail(`Script requires fudger ${index}.`);
  controller[method](...args);
 }
}
// 1070:0052, one update of the script sprite: read the stack until a frame (BallState word 0) or the end of what was
// pushed. The body (creature.js, or a test's) provides state (the BallState words), frameFlags(frame), defaultGlue,
// stage {width, height}, alignedFrame(frame) (a frame read while alignScripts is pending) and endOfUpdate(glue) (the
// sprite's rectangle; glue: the ball glued this update or -1). Answers bit 1 when nothing is left to play.
export function stepOddballzScript(sprite,body){
 const state=body.state;let glue=-1,answer=0,lookUser=false,alignGo=false,throwMe=false;
 if(sprite.soundActor){sprite.soundActor.sound.drain();restoreSoundDefaults(sprite.soundActor);}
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
    sprite.lookSprite=0;lookAtPoint(sprite,body,{x,y});note(sprite,'verb','lookAtRandomPt0',x,y);break;
   }
   case op.lookAtUser:
    lookReset(sprite,state);lookUser=true;
    if(sprite.fudgers){lookBank(sprite,3).setTarget(s16(-state[9]));lookBank(sprite,4).setTarget(0);}
    sprite.lookSprite=0;state[LOOK_MODE]=2;state[EYE_WIDEN]=0;note(sprite,'verb','lookAtUser0');break;
   case op.lookFoward:lookReset(sprite,state);lookAtPoint(sprite,body,null);sprite.lookSprite=0;note(sprite,'verb','lookFoward0');break;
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
    const type=operand(sprite,stack);
    if(type===0){
     sprite.targetSprite=0;
     const width=operand(sprite,stack),height=operand(sprite,stack),divisor=operand(sprite,stack);
     note(sprite,'verb','targetSprite4',type,width,height,divisor);
    }else{
     sprite.targetSprite=sprite.fudgers?body.resolveSprite(type):type;
     sprite.targetWidth=operand(sprite,stack);
     sprite.targetHeight=operand(sprite,stack);
     sprite.targetDivisor=operand(sprite,stack);
     note(sprite,'verb','targetSprite4',type,sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor);
    }
    break;
   }
   case op.throwMe:body.throwMotion?.begin();throwMe=true;note(sprite,'verb','throwMe0');break;
   default:
    if(RECORDED.has(w)){
     if(w===op.lookAtLocation||w===op.lookAtSprite)lookReset(sprite,state);
     if(w===op.alignFudgeBallToPtSetup){sprite.alignBall.set=1;sprite.alignBall.ball=body.ballCount;}
     const values=Array.from({length:tableCount(w)},()=>operand(sprite,stack));
     // Effectful swing keeps the resolved stage owner, whose stored point the
     // body samples before updating roll/tilt. Trace-only bodies stay unchanged.
     if(w===op.lookAtLocation&&sprite.fudgers){lookAtPoint(sprite,body,{x:values[0],y:values[1]});sprite.lookSprite=0;}
     if(w===op.lookAtSprite){
      if(sprite.fudgers&&values[0]!==0){const resolve=body.resolveSprite??fail('Look tracking requires the native stage sprite resolver.');sprite.lookSprite=resolve(values[0])||resolve(5);}
      else sprite.lookSprite=0;
     }
     if(w===op.enableSwing)sprite.swing=sprite.fudgers
      ?(body.resolveSprite??fail('Swing requires the native stage sprite resolver.'))(values[0]):0;
     applyFudgerVerb(sprite,w,values);
     note(sprite,'verb',ODDBALLZ_VERBS[w-30000].name,...values);
    }else if(!soundVerb(sprite,w,stack))note(sprite,'warning','verb not recognized',w);
  }
 }
 sprite.frameCount++;
 if(empty(stackOf(sprite))){sprite.planned=sprite.current;answer|=1;}
 // 1070:27f4..290f. Posing may move the owner. +30 returns two WORDs
 // by value before +a8, then supplies a fresh point for the inclusive test.
 if(sprite.fudgers&&sprite.targetSprite){
  const first=sprite.targetSprite.middle;
  body.aimAtTarget({x:s16(first.x),y:s16(first.y)});
  const rect=body.targetRectangle(sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor);
  const second=sprite.targetSprite.middle,x=s16(second.x),y=s16(second.y);
  if(x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)answer|=2;
 }
 // 1070:291c..2960: persistent look owner, then swing, then layer execution.
 if(sprite.fudgers&&sprite.lookSprite)lookAtPoint(sprite,body,sprite.lookSprite.middle??fail('Look tracking requires the native stored sprite point.'));
 body.prepareSwing?.();
 stepLayers(sprite,state,body);
 body.endOfUpdate(glue,{lookUser,alignGo,throwMe});
 if(answer&1){pushList(sprite,[op.alignScripts],body);note(sprite,'done');}
 if(alignGo&&sprite.fudgers)finishFudgerAlignment(sprite,body);
 if(throwMe)body.throwMotion?.finish();
 body.updateAttachment?.();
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
