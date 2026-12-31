// Oddballz scripts (web/oddballz/script.js): the script libraries (SCP, 16-bit), the interpreter and its random numbers,
// against tests/oddballz/oddballz_script_reference.mjs, a second writing of the same decompiled statements, and against hand-made
// libraries whose updates are worked out here from 1070:0052. With the asset tree: every script of every creature.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ODDBALLZ_VERBS,ODDBALLZ_VERB_READS,ODDBALLZ_OPCODES as OP,ODDBALLZ_SCRIPT_TEXT,readOddballzScripts,decodeOddballzScript,createOddballzScriptSprite,loadOddballzScripts,playOddballzAction,stepOddballzScript,oddballzScriptAt} from '../../web/oddballz/script.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {readOddballzBallzHeader,readOddballzBallzFrames} from '../../web/oddballz/ballz.js';
import {referenceScriptSprite,REFERENCE_VERB_COUNTS,REFERENCE_VERB_NAMES} from './oddballz_script_reference.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),tree=path.join(root,'resources/oddballz');
const V=name=>30000+ODDBALLZ_VERBS.findIndex(verb=>verb.name===name),R=(lo,hi)=>[V('rand2'),lo,hi];
// A script library's bytes: actions {start, end, glue, transition, scripts: [[the words between startPos and endPos]]}.
function oddballzLibrary({states,start,any=0,actions,text=ODDBALLZ_SCRIPT_TEXT}){
 const pool=[],rows=actions.map(a=>{const offset=pool.length;for(const words of a.scripts)pool.push(words.length+3,30000,...words,30064);return{...a,offset};});
 const bytes=new Uint8Array(text.length+1+8+16*actions.length+4+2*pool.length),view=new DataView(bytes.buffer);let at=0;
 for(const c of text)bytes[at++]=c.charCodeAt(0);at++;
 const word=v=>{view.setInt16(at,v,true);at+=2;};
 word(states);word(start);word(any);word(actions.length);
 for(const a of rows){word(a.scripts.length);word(a.start);word(a.end);word(a.glue??67);word(0);word(a.transition??0);view.setUint32(at,a.offset,true);at+=4;}
 view.setUint32(at,pool.length,true);at+=4;for(const w of pool)word(w);
 return bytes;
}
// A body for the interpreter alone: the BallState words, frame flags of animations of ten frames (1 first, 2 last), a 640
// by 480 stage, the alignment and the rectangle recorded in the trace (an aligned frame is stored in word 0, as the
// creature's body does).
function testBody(trace,frameFlags=f=>(f%10===0?1:0)|(f%10===9?2:0)){
 const state=new Int16Array(0x5cc);
 return{state,ballCount:67,defaultGlue:6,stage:{width:640,height:480},frameFlags,
  alignedFrame:frame=>{state[0]=frame;trace.push(['body aligned',frame]);},endOfUpdate:(glue,x)=>trace.push(['body end',glue,x.lookUser,x.alignGo,x.throwMe])};
}
// The port and the second writing side by side, each with its own Borland rand() stream from the same seed.
function pair(bytes,seed=1){
 const trace=[],body=testBody(trace),random=createOddballzRandom(seed),sprite=createOddballzScriptSprite(random);sprite.trace=trace;
 const rtrace=[],rbody=testBody(rtrace),rrandom=createOddballzRandom(seed),ref=referenceScriptSprite(()=>rrandom.next(),rbody);ref.m.trace=rtrace;
 loadOddballzScripts(sprite,readOddballzScripts(bytes),body);ref.load(readOddballzScripts(bytes));
 return{sprite,body,trace,random,ref,rbody,rtrace,rrandom,play:(a,k=-1)=>{playOddballzAction(sprite,a,k,body);ref.play(a,k);},
  step:()=>{const a=stepOddballzScript(sprite,body),b=ref.step();assert.equal(a,b);return a;}};
}
const frames=trace=>trace.filter(e=>e[0]==='frame').map(e=>e[1]),aligned=trace=>trace.filter(e=>e[0]==='aligned frame').map(e=>e[1]);

test('the verb table: 65 verbs from 30000, the operand counts the code skips by and the ones the interpreter reads',()=>{
 assert.equal(ODDBALLZ_VERBS.length,65);
 assert.deepEqual(ODDBALLZ_VERBS.map(v=>v.name),REFERENCE_VERB_NAMES);assert.deepEqual(ODDBALLZ_VERBS.map(v=>v.count),REFERENCE_VERB_COUNTS);
 // Every name ends in its operand count but targetSprite4, whose table entry says 3; the interpreter reads 4.
 assert.deepEqual(ODDBALLZ_VERBS.filter(v=>/\d$/.test(v.name)&&Number(v.name.at(-1))!==v.count).map(v=>v.name),['targetSprite4']);
 assert.deepEqual(ODDBALLZ_VERB_READS.map((n,i)=>n-ODDBALLZ_VERBS[i].count).filter(Boolean),[1]);
 assert.deepEqual([OP.startPos,OP.rand,OP.playAction,OP.sequence,OP.startLoop,OP.throwMe,OP.endPos],[30000,30028,30025,30031,30059,30063,30064]);
});

test('the verb table against the program\'s own (DS:1412: operand count, type letters, name), when the unpacked program is at hand',{skip:!fs.existsSync(path.join(root,'local/oddballz/unpacked/ODDLINGZ/ODDBALLZ.WAD'))&&'no unpacked ODDBALLZ.WAD under local/oddballz/'},()=>{
 const wad=fs.readFileSync(path.join(root,'local/oddballz/unpacked/ODDLINGZ/ODDBALLZ.WAD')),at=wad.indexOf('startPos\0');
 assert.equal(wad.indexOf('startPos\0',at+1),-1);
 ODDBALLZ_VERBS.forEach((verb,i)=>{const o=at+44*i;assert.equal(wad.subarray(o,o+32).toString('latin1').split('\0')[0],verb.name);assert.equal(wad.readInt16LE(o-12),verb.count,verb.name);});
});

test('a script library is read as 1068:2d9a reads it, and refused when damaged',()=>{
 const bytes=oddballzLibrary({states:4,start:3,actions:[{start:1,end:2,transition:1,scripts:[[5,6],[7]]},{start:0,end:0,glue:12,scripts:[[V('debugCode1'),9]]}]});
 const lib=readOddballzScripts(bytes);
 assert.deepEqual([lib.states,lib.start,lib.any,lib.actions.length],[4,3,0,2]);
 assert.deepEqual(lib.actions.map(({count,start,end,glue,word8,transition,offset})=>[count,start,end,glue,word8,transition,offset]),[[2,1,2,67,0,1,0],[1,0,0,12,0,0,9]]);
 assert.deepEqual(Array.from(lib.pool),[5,30000,5,6,30064,4,30000,7,30064,5,30000,30009,9,30064]);
 assert.equal(oddballzScriptAt(lib,0,1),5);
 assert.throws(()=>readOddballzScripts(bytes.slice(0,-1)),/runs past the end/);
 assert.throws(()=>readOddballzScripts(oddballzLibrary({states:4,start:3,text:'(c) 1997 PF. Magic',actions:[{start:1,end:2,scripts:[[5]]}]})),/Not an Oddballz script library/);
 const broken=bytes.slice();new DataView(broken.buffer).setInt16(broken.length-2*13,29999,true);
 assert.throws(()=>readOddballzScripts(broken),/corruption \(action = 0 script = 0\)/);
 assert.throws(()=>readOddballzScripts(oddballzLibrary({states:4,start:3,actions:[{start:1,end:2,scripts:[]}]})),/has no script/);
});

test('script pools retain private signed words when loaded from offset byte views',()=>{
 const bytes=oddballzLibrary({states:2,start:1,actions:[{start:1,end:1,scripts:[[V('rand2'),-32768,32767]]}]});
 for(const offset of [1,2]){
  const storage=new Uint8Array(bytes.length+4),source=storage.subarray(offset,offset+bytes.length);
  source.set(bytes);
  const first=readOddballzScripts(source),second=readOddballzScripts(source);
  first.pool[3]=91;source.fill(0);
  assert.deepEqual([...second.pool],[6,30000,V('rand2'),-32768,32767,30064]);
  assert.equal(first.pool[3],91);
 }
});

test('a script decodes with the interpreter\'s operand counts: rand2 is three words, targetSprite4 reads four',()=>{
 const lib=readOddballzScripts(oddballzLibrary({states:2,start:1,actions:[{start:0,end:0,scripts:[[3,V('playAction2'),12,...R(1,4),V('targetSprite4'),1,2,3,4,V('soundPlay2'),5,-1,7]]}]}));
 assert.deepEqual(decodeOddballzScript(lib,0).map(i=>i.frame!==undefined?i.frame:[i.name,...i.operands]),[['startPos'],3,['playAction2',12,[1,4]],['targetSprite4',1,2,3,4],['soundPlay2',5,-1],7,['endPos']]);
});

test('one frame an update; a script\'s first frame after alignScripts0 only aligns it and the reading goes on',()=>{
 // State 1 is the library's start state. Action 0 plays frames 10..13, action 1 frames 20, 21, 22; each time nothing is
 // left, action 1 is played.
 const p=pair(oddballzLibrary({states:3,start:1,actions:[{start:2,end:2,scripts:[[V('sequence2'),10,13]]},{start:2,end:2,scripts:[[20,21,22]]}]}));
 p.play(0,0);
 const shown=[];
 for(let u=0;u<9;u++){if(p.step()&1)p.play(1,0);shown.push(p.body.state[0]);}
 // 10..13 one an update; then the end of action 0 (no new frame: 13 stays, and alignScripts0 is pushed); action 1's 20
 // aligns it to 13 and 21 is shown in the same update, then 22, then the end again; then 20 aligns, 21 is shown.
 assert.deepEqual(shown,[10,11,12,13,13,21,22,22,21]);
 assert.deepEqual(aligned(p.trace),[20,20]);assert.deepEqual(p.trace,p.rtrace);
});

test('loops: a count, 0 skips the body (operands skipped by the table\'s counts), 999 runs on, nesting',()=>{
 const p=pair(oddballzLibrary({states:3,start:1,actions:[
  {start:2,end:2,scripts:[[V('startLoop1'),3,5,V('endLoop0'),V('startLoop1'),0,6,V('playAction2'),1,1,V('startLoop1'),2,V('endLoop0'),V('endLoop0'),7,V('startLoop1'),2,V('startLoop1'),2,8,V('endLoop0'),9,V('endLoop0')]]},
  {start:2,end:2,scripts:[[40]]},{start:2,end:2,scripts:[[V('startLoop1'),999,50,51,V('endLoop0')]]}]}));
 p.play(0,0);
 for(let u=0;u<12;u++)p.step();
 assert.deepEqual(frames(p.trace),[5,5,5,7,8,8,9,8,8,9]);
 // 999 never runs out: 50 aligns the new script, then 51, 50, 51 ... and nothing is ever left to play.
 p.play(2,0);
 for(let u=0;u<30;u++)assert.equal(p.step(),0);
 assert.deepEqual(frames(p.trace).slice(-6),[51,50,51,50,51,50]);assert.deepEqual(p.trace,p.rtrace);
});

test('playAction2 plays another action in a deeper level and the caller goes on after it; transitions are found in state order',()=>{
 // States 0 (any), 1 (start), 2..5. Transition actions: 2->3 (action 2), 3->4 (3), 4->5 (4), 2->4 (5, no transition
 // flag), 3->5 (6). From 2 to 5 there is none direct; 2->3->5 is the first chain of two (its middle state found first).
 const p=pair(oddballzLibrary({states:6,start:1,actions:[
  {start:0,end:0,scripts:[[V('playAction2'),1,2,90,V('playAction2'),7,1,91]]},{start:2,end:2,scripts:[[10,11]]},
  {start:2,end:3,transition:1,scripts:[[20]]},{start:3,end:4,transition:1,scripts:[[30]]},{start:4,end:5,transition:1,scripts:[[40]]},
  {start:2,end:4,scripts:[[50]]},{start:3,end:5,transition:1,scripts:[[60]]},{start:5,end:5,scripts:[[70,71]]}]}));
 // From the library's start state any action is played without transitions.
 p.play(0,0);
 const shown=[];for(let u=0;u<8;u++){p.step();shown.push(p.body.state[0]);}
 // 10, 11, then the second play's 10 aligns and 11 is shown; back in action 0, 90 aligns, and action 7 brings its
 // transitions 2 (from 2 to 3, its 20 shown) and 6 (3 to 5, 60 aligns), then 70 aligns and 71 is shown; back in action 0,
 // 91 aligns; then nothing is left.
 assert.deepEqual(shown,[10,11,11,20,71,91,91,91]);
 assert.deepEqual(frames(p.trace),[10,11,11,20,71]);assert.deepEqual(aligned(p.trace),[10,90,60,70,91]);
 // The first play is the load's (action 0 is of the "any" state); then action 0 and what it plays.
 assert.deepEqual(p.trace.filter(e=>e[0]==='play').map(e=>e[1]),[0,0,1,1,7,2,6]);
 assert.deepEqual(p.trace,p.rtrace);
 // No chain at all: "no transition", and the action plays from where the creature is.
 const q=pair(oddballzLibrary({states:4,start:1,actions:[{start:2,end:3,scripts:[[5]]},{start:3,end:3,scripts:[[6]]},{start:2,end:2,scripts:[[7]]}]}));
 q.play(0,0);q.play(2,0);
 assert.deepEqual(q.trace.filter(e=>e[0]==='warning'),[['warning','no transition',3,2]]);assert.deepEqual(q.trace,q.rtrace);
});

test('the random numbers: the table of 150 made at the start and its index, rand2 at push time from the table, at run time from rand()',()=>{
 const random=createOddballzRandom(7),copy=createOddballzRandom(7),sprite=createOddballzScriptSprite(random);
 assert.deepEqual(Array.from(sprite.table),Array.from({length:150},()=>copy.next()));
 const body=testBody([]),bytes=oddballzLibrary({states:3,start:1,actions:[{start:2,end:2,scripts:[[V('sequence2'),...R(10,12),...R(20,22)],[V('cueCode1'),...R(1,30),5]]},{start:2,end:2,scripts:[[1]]}]});
 loadOddballzScripts(sprite,readOddballzScripts(bytes),body);
 // The load draws one rand() for the index (no action has the "any" state here).
 const index=copy.next()%150;assert.equal(sprite.tableIndex,index);assert.equal(random.state,copy.state);
 // Variant -1: the next table value, modulo the count; the sequence's two rand2 operands: the next two table values.
 const t=i=>sprite.table[(index+i)%150];
 playOddballzAction(sprite,0,-1,body);
 assert.equal(sprite.history[0],0);assert.equal(random.state,copy.state,'no rand() at push time');
 const stack=sprite.levels[0],from=t(1)%3+10,to=t(2)%3+20;
 assert.deepEqual(Array.from(stack.words.subarray(stack.pos,stack.top)),t(0)%2===0?[30002,0,30000,...Array.from({length:to-from+1},(_,i)=>from+i),30003,30001]:[30002,0,30000,30008,30028,1,30,5,30003,30001]);
 // The index wraps from 149 to 0 when the next value is taken.
 sprite.tableIndex=149;playOddballzAction(sprite,1,-1,body);assert.equal(sprite.tableIndex,150);
 playOddballzAction(sprite,1,-1,body);assert.equal(sprite.tableIndex,1);
 // At run time a rand2 operand calls rand(): n = hi - lo + 1, rand() % n + lo (1088:04b4).
 const p=pair(bytes,3);p.play(0,1);
 const r=createOddballzRandom(p.random.state);p.step();
 assert.deepEqual(p.trace.find(e=>e[0]==='cue'),['cue',r.next()%30+1]);assert.deepEqual(p.trace,p.rtrace);
});

test('sounds are recorded, not played, with the original\'s random numbers: a played sound two rand(), a queued one one',()=>{
 const p=pair(oddballzLibrary({states:3,start:1,actions:[{start:2,end:2,scripts:[[V('soundPlay2'),5,-1,V('soundQueue3'),-1,-1,-1,V('soundQueue2'),8,9,V('soundPlay1'),...R(1,3),V('soundSetVolume1'),50,V('soundStop0'),V('lookAtRandomPt0'),10]]}]}),11);
 p.play(0,0);
 const r=createOddballzRandom(p.random.state);p.step();
 const pick1=[5][r.next()%1];r.next();const pick2=[8,9][r.next()%2],rand2=r.next()%3+1;r.next();r.next();
 r.next(); //soundStop:1018:1f02 writes a new shared audio epoch before lookAtRandomPt.
 const x=r.next()%640,y=r.next()%480;
 assert.deepEqual(p.trace.filter(e=>e[0]==='sound'||e[0]==='verb'),[['sound','soundPlay2',pick1],['sound','soundQueue3',-1],['sound','soundQueue2',pick2],['sound','soundPlay1',rand2],['sound','soundSetVolume1',50],['sound','soundStop0'],['verb','lookAtRandomPt0',x,y]]);
 assert.equal(p.random.state,r.state);assert.deepEqual(p.trace,p.rtrace);
 // The look-at verbs set the BallState's look mode (word 0x2f: 1; lookAtUser0 2) and eye widening (0x20: 0).
 assert.equal(p.body.state[0x2f],1);
});

test('a layered action: its first frame looked up ahead, a frame an update in the layer\'s words, its repeats, then off',()=>{
 const p=pair(oddballzLibrary({states:3,start:1,actions:[{start:2,end:2,scripts:[[V('playLayeredAction3'),1,2,3,V('startLoop1'),8,5,V('endLoop0')]]},{start:2,end:2,scripts:[[V('cueCode1'),4,30,31,V('soundPlay1'),2,32]]}]}));
 p.play(0,0);
 const words=[];for(let u=0;u<9;u++){p.step();words.push([p.body.state[0x41+3],p.body.state[0x46+3]]);}
 // An update whose layer finds its stack empty plays it again and shows no new layer frame.
 assert.deepEqual(words,[[30,30],[30,31],[30,32],[30,32],[30,30],[30,31],[30,32],[-1,-1],[-1,-1]]);
 assert.deepEqual(p.trace.filter(e=>e[0]==='layer cue').map(e=>e[2]),[4,4]);assert.deepEqual(p.trace,p.rtrace);
});

test('the load: actions of the "any" state are played and read back, a frame there is a "Bad AUTO frame", then T and the start state',()=>{
 const p=pair(oddballzLibrary({states:5,start:1,actions:[
  {start:0,end:0,scripts:[[V('playAction2'),...R(1,3),...R(0,2)]]},{start:2,end:0,scripts:[[V('debugCode1'),4,9]]},{start:2,end:3,transition:1,scripts:[[5]]},{start:2,end:3,transition:1,scripts:[[6]]}]}));
 // Action 0's two rand2 operands are evaluated at the load (rand()); action 1 meets frame 9: its states become 0.
 const copy=createOddballzRandom(1);for(let i=0;i<150+1+2;i++)copy.next();assert.equal(p.random.state,copy.state);
 assert.deepEqual(p.trace.filter(e=>e[0]==='error'),[['error','Bad AUTO frame',1,0]]);
 assert.deepEqual([p.sprite.library.actions[1].start,p.sprite.library.actions[1].end],[0,0]);
 assert.equal(p.sprite.transitions[2*5+3],2,'the first action from 2 to 3 with its flag');
 assert.deepEqual([p.sprite.planned,p.sprite.current,p.sprite.action,p.sprite.level],[1,1,-1,0]);
 assert.deepEqual(p.trace,p.rtrace);
});

// Random libraries: every verb, rand2 in every place, sequences, loops, nested actions (actions of the first half play
// those of the second, which play none: two levels at most), layers, transitions, actions of the "any" state.
function randomLibrary(r){
 const n=()=>r.next(),pick=list=>list[n()%list.length],states=4+n()%8,count=8+n()%16,half=count>>1,actions=[];
 const operand=(lo,hi)=>n()%4===0?R(lo,lo+n()%(hi-lo+1)):[lo+n()%(hi-lo+1)],later=()=>half+n()%(count-half),frame=()=>n()%200;
 for(let a=0;a<count;a++){
  const any=n()%6===0,start=any?0:1+n()%(states-1),end=any?0:n()%3===0?1+n()%(states-1):start,scripts=[],caller=a<half;
  for(let k=1+n()%3;k>0;k--){
   const words=[];let loops=0;
   for(let i=2+n()%10;i>0;i--){
    const kind=n()%20;
    if(any&&kind<7&&n()%5!==0)continue;
    if(kind<4)words.push(frame());
    else if(kind<6){const f=frame(),g=Math.max(0,f+n()%31-15);words.push(V('sequence2'),...(n()%3?[f]:R(f,f+3)),...(n()%3?[g]:R(g,g+3)));}
    else if(kind===6)words.push(pick([V('sequenceToEnd1'),V('sequenceToStart1')]),frame());
    else if(kind===7&&caller)words.push(V('playAction2'),later(),...operand(0,2));
    else if(kind===8){words.push(V('startLoop1'),...operand(0,3));loops++;}
    else if(kind===9&&loops>0){words.push(pick([V('endLoop0'),V('endLoopAlign0')]));loops--;}
    else if(kind===10)words.push(V('playLayeredAction3'),later(),...operand(1,3),n()%5);
    else if(kind===11)words.push(pick([V('alignScripts0'),V('glueScripts0'),V('lookAtUser0'),V('lookFoward0'),V('lookAtRandomPt0'),V('alignBallToPtGo0'),V('throwMe0'),V('interruptionsDisable0'),V('disableSwing0'),V('alignBallToPtStop0')]));
    else if(kind===12)words.push(pick([V('glueScriptsBall1'),V('cueCode1'),V('debugCode1'),V('setHeadTrackAcuteness1'),V('enableFudgeAim1'),V('lookAtSprite1'),V('stopFudging1'),V('enableSwing1'),V('setHeadTrackMode1')]),...operand(-1,70));
    else if(kind===13)words.push(pick([V('setFudgerTarget2'),V('setFudgerRate2'),V('lookAtLocation2'),V('alignFudgeBallToPtSetup2')]),...operand(0,40),...operand(-50,50));
    else if(kind===14){const play=pick([V('soundPlay1'),V('soundPlay2'),V('soundQueue3'),V('soundPlay5'),V('soundLoop1'),V('soundEmptyQueue0')]),m=ODDBALLZ_VERB_READS[play-30000];words.push(play);for(let j=0;j<m;j++)words.push(...operand(-1,9));}
    else if(kind===15)words.push(V('targetSprite4'),...operand(0,1),...operand(0,9),...operand(0,9),...operand(0,9));
    else if(kind===16)words.push(V('alignBallToPtSetup3'),...operand(0,66),...operand(0,600),...operand(0,400));
    else if(kind===17&&caller)words.push(V('playTransitionToAction1'),later());
    else if(kind===18)words.push(V('setFudgeAimDefaults5'),...operand(0,9),1,2,3,4);
    else words.push(frame());
   }
   while(loops-->0)words.push(V('endLoop0'));
   scripts.push(words);
  }
  actions.push({start,end,transition:start!==end&&n()%2?1:0,scripts,glue:n()%4?67:n()%67});
 }
 return oddballzLibrary({states,start:states-1,actions});
}
test('random libraries: the interpreter and its second writing agree update by update',()=>{
 const r=createOddballzRandom(2026);let updates=0,events=0;
 for(let round=0;round<150;round++){
  const bytes=randomLibrary(r),count=readOddballzScripts(bytes).actions.length,p=pair(bytes,round+1);
  for(let u=0;u<250;u++){if(p.step()&1){const a=p.random.next()%count;assert.equal(p.rrandom.next()%count,a);p.play(a);}}
  assert.deepEqual(p.trace,p.rtrace,`round ${round}`);assert.equal(p.random.state,p.rrandom.state,`round ${round}`);assert.deepEqual(Array.from(p.body.state),Array.from(p.rbody.state),`round ${round}`);
  updates+=250;events+=p.trace.length;
 }
 assert.ok(events>2*updates,'the libraries keep the interpreter busy');
});

// ---- With the asset tree: every script library of the game and of the downloadable eggs. ----
const hasTree=fs.existsSync(path.join(tree,'index.json'));
const libraries=hasTree?fs.readdirSync(tree,{recursive:true}).map(name=>String(name).replaceAll('\\','/')).filter(name=>/(?:^|\/)scripts\/[^/]+\.json$/.test(name)).sort():[];
const bhd=hasTree?readOddballzBallzHeader(fs.readFileSync(path.join(tree,'common/base/animations/ODD.bhd'))):null;
const flagsOf=()=>{const flags=new Uint8Array(bhd.frames);bhd.animations.forEach(({first,count})=>{if(count){flags[first]|=1;flags[first+count-1]|=2;}});return flags;};

test('the tree: every script of every library decodes with the program\'s verbs',{skip:!hasTree&&'no resources/oddballz/ tree'},()=>{
 assert.equal(libraries.length,17);
 const totals={};
 for(const name of libraries){
  const lib=readOddballzScripts(fs.readFileSync(path.join(tree,name)));let scripts=0;
  lib.actions.forEach((row,a)=>{for(let k=0;k<row.count;k++){decodeOddballzScript(lib,oddballzScriptAt(lib,a,k));scripts++;}});
  totals[path.basename(name,'.json')]=[lib.states,lib.start,lib.any,lib.actions.length,scripts];
 }
 assert.deepEqual(totals.WA,[176,82,0,1043,1608]);assert.deepEqual(totals.JE.slice(0,4),[177,82,0,1046]);
 assert.deepEqual([totals.ODD.slice(0,4),totals.GRUB.slice(0,4),totals.LOLP.slice(0,4),totals.SNOW.slice(0,4)],[[176,82,0,1043],[11,5,0,42],[3,1,0,2],[5,4,0,4]]);
});

test('the tree: the frame flags sequenceToEnd1 and sequenceToStart1 stop at are the BDT frames\' seventh words',{skip:!hasTree&&'no resources/oddballz/ tree'},()=>{
 const flags=flagsOf();let checked=0;
 bhd.animations.forEach(({first,count},n)=>{
  if(!count)return;const folder=fs.existsSync(path.join(tree,`common/base/animations/ODD${n}.bdt`))?'common/base':'common/retail';
  readOddballzBallzFrames(fs.readFileSync(path.join(tree,folder,`animations/ODD${n}.bdt`)),bhd,n).forEach((frame,i)=>{assert.equal(frame.word,flags[first+i],`ODD${n} frame ${i}`);checked++;});
 });
 assert.equal(checked,11158);
});

test('the tree: every script of every creature runs as the second writing runs it',{skip:!hasTree&&'no resources/oddballz/ tree',timeout:900000},()=>{
 const flags=flagsOf(),totals={scripts:0,frames:0,plays:0,transitions:0,warnings:0,sounds:0,layers:0};
 for(const name of libraries){
  const bytes=fs.readFileSync(path.join(tree,name)),lib=readOddballzScripts(bytes);
  if(lib.states<170)continue;
  // The load, both ways.
  const trace=[],body=testBody(trace,f=>flags[f]),random=createOddballzRandom(1),sprite=createOddballzScriptSprite(random);sprite.trace=trace;
  const src={random:createOddballzRandom(1)},rtrace=[],rbody=testBody(rtrace,f=>flags[f]),ref=referenceScriptSprite(()=>src.random.next(),rbody);ref.m.trace=rtrace;
  loadOddballzScripts(sprite,lib,body);ref.load(readOddballzScripts(bytes));
  assert.deepEqual(trace,rtrace,name+': the load');assert.equal(random.state,src.random.state,name+': the load\'s random numbers');
  const after={state:random.state,index:sprite.tableIndex,history:Int16Array.from(sprite.history)},stacks=s=>{for(const k of s){k.pos=k.top=0;k.saved.length=0;}};
  lib.actions.forEach((row,a)=>{for(let k=0;k<row.count;k++){
   // Each script from the state the load leaves, but with the creature in a state of its own (so that transitions are
   // searched for many pairs of states), its random numbers where the load left them; 40 updates.
   const from=(a*7+k)%lib.states;
   trace.length=0;rtrace.length=0;body.state.fill(0);rbody.state.fill(0);
   sprite.random=createOddballzRandom(after.state);sprite.tableIndex=after.index;sprite.history.set(after.history);stacks(sprite.levels);stacks(sprite.layers);
   Object.assign(sprite,{planned:from,current:from,action:-1,level:0,loopDepth:0,quiet:0,align:0,frameCount:0,interruptible:1,alignBall:{set:0,ball:0,x:0,y:0},alignGoal:0,acuteness:4});
   sprite.layerFirst.fill(-1);sprite.layerAction.fill(-1);sprite.layerRepeat.fill(0);
   const m=ref.m;src.random=createOddballzRandom(after.state);
   Object.assign(m,{0x2633:after.index,0x26c7:from,0x26c9:from,0x26cb:-1,0x25ff:0,0x26a3:0,0x26bb:0,0x25fd:0,0x268d:0,0x26b9:1,0x263d:0,0x263f:0,0x26d7:4});
   m[0x2671].set(after.history);m[0x2615].fill(-1);m[0x261f].fill(-1);m[0x2629].fill(0);
   for(const s of [...m[0x25e1],...m[0x2601]]){s[0x8a]=0;s[0x84]=0;s[0xa0]=0;}
   playOddballzAction(sprite,a,k,body);ref.play(a,k);
   for(let u=0;u<40;u++)assert.equal(stepOddballzScript(sprite,body),ref.step(),`${name} action ${a} script ${k} update ${u}`);
   assert.deepEqual(trace,rtrace,`${name} action ${a} script ${k}`);assert.equal(sprite.random.state,src.random.state,`${name} action ${a} script ${k}: random numbers`);
   assert.deepEqual(Array.from(body.state.subarray(0,0x50)),Array.from(rbody.state.subarray(0,0x50)),`${name} action ${a} script ${k}: the BallState`);
   totals.scripts++;for(const e of trace){if(e[0]==='frame')totals.frames++;else if(e[0]==='play')totals.plays++;else if(e[0]==='warning')totals.warnings++;else if(e[0]==='sound')totals.sounds++;else if(e[0]==='layer frame')totals.layers++;}
   totals.transitions+=trace.filter(e=>e[0]==='play').length-1;
  }});
 }
 // Thirteen creatures' libraries and the retail library's (ODD): 1,552 to 1,680 scripts each.
 assert.ok(totals.scripts>21000&&totals.frames>10*totals.scripts&&totals.transitions>0&&totals.sounds>0&&totals.layers>0,JSON.stringify(totals));
 console.log('scripts run both ways:',JSON.stringify(totals));
});

test('the tree: Walret\'s load, and the frames one of its actions shows are the BDT frames its script names',{skip:!hasTree&&'no resources/oddballz/ tree'},()=>{
 const flags=flagsOf(),trace=[],b=testBody(trace,f=>flags[f]),random=createOddballzRandom(1),copy=createOddballzRandom(1),sprite=createOddballzScriptSprite(random);sprite.trace=trace;
 const lib=readOddballzScripts(fs.readFileSync(path.join(tree,'eggs/WALRET/odd/scripts/WA.json')));
 loadOddballzScripts(sprite,lib,b);
 // 150 for the table, one for its index, 976 for the rand2 operands of the 210 actions of the "any" state.
 let calls=0;while(copy.state!==random.state&&calls<5000){copy.next();calls++;}
 assert.equal(calls,150+1+976);
 assert.equal(lib.actions.filter(a=>a.start===0||a.end===0).length,210);
 assert.equal(trace.filter(e=>e[0]==='play').length,lib.actions.filter(a=>a.start===0||a.end===0).reduce((s,a)=>s+a.count,0));
 // Action 1 (state 133 to 171): sequence2(2406, 2416), frames 0..10 of ODD97 (2406..2446, 41 frames), the first of the
 // animation's three pieces (actions 1, 0 and 2 play 2406..2416, 2416..2436, 2436..2446).
 assert.deepEqual(decodeOddballzScript(lib,oddballzScriptAt(lib,1,0)).map(i=>i.frame??[i.name,...i.operands]),[['startPos'],['sequence2',2406,2416],['endPos']]);
 assert.deepEqual([0,2].map(a=>decodeOddballzScript(lib,oddballzScriptAt(lib,a,0)).find(i=>i.name==='sequence2').operands),[[2416,2436],[2436,2446]]);
 assert.equal(bhd.animations.findIndex(({first,count})=>first<=2406&&2416<first+count),97);assert.deepEqual(bhd.animations[97],{first:2406,count:41});
 playOddballzAction(sprite,1,0,b);const before=trace.length;
 for(let u=0;u<13;u++)stepOddballzScript(sprite,b);
 assert.deepEqual(frames(trace.slice(before)),[2406,2407,2408,2409,2410,2411,2412,2413,2414,2415,2416]);
 const bdt=readOddballzBallzFrames(fs.readFileSync(path.join(tree,'common/base/animations/ODD97.bdt')),bhd,97);
 assert.equal(bdt.length,41);assert.deepEqual([bdt[0].word,bdt[10].word,bdt[40].word],[1,0,2]);
});
