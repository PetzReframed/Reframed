// The hand (ODDBALLZ.WAD, XPLAT\XCURSOR.CPP, segment 1038; addresses are Ghidra selector:offset). The original's hand is
// the Windows cursor: the program loads its cursor resources (1000 + n) and sets them (LoadCursor, SetClassWord,
// SetCursor), so it moves with the mouse and is never drawn into the stage. XCursor (+0xa6 a stack of cursor numbers)
// steps a run of cursors one at a time, one each +0xb0 updates, from one resting hand ("base", 0..6) to another, or
// round a loop for as long as it is held.
const fail=message=>{throw Error(message);};
export const ODDBALLZ_CURSOR_RESOURCE=1000;
// DS:0e12: 17 runs of 30 words, -1 ends; a run goes from its first number (a base) to its last.
export const ODDBALLZ_CURSOR_RUNS=Object.freeze([
 [0,20,21,22,23,24,25,24,23,22,21,0],[0,40,41,42,43,44,5],[5,60,61,62,0],[0,80,81,82,4],[4,82,81,80,0],[0,120,121,122,123,2],
 [2,123,122,121,120,0],[2,140,141,142,143,144,145,146,145,144,143,142,141,140,2],[0,160,161,162,1],[1,180,181,182,0],
 [0,200,201,202,203,204,6],[6,204,203,202,201,200,0],[2,220,221,222,223,224,225,226,227,228,229,228,227,226,225,224,223,222,221,220,2],
 [2,240,241,242,243,3],[3,243,242,241,240,2],[3,260,261,262,263,262,261,260,3],[0,280,281,282,283,284,285,284,283,282,281,0]].map(run=>Object.freeze(run)));
// 1038:0542 (the constructor: shown -1, loop -1, tick 0, delay 2) and 1038:065a (the stack and the runs; aim 0, hold 0).
// The creature's set-up (10c0:0fcf) then makes the delay 1 (1038:0ed7): one cursor of a run an update.
export function createOddballzCursor(){
 return{words:[],pos:0,top:0,aim:0,hold:0,loop:-1,delay:2,tick:0,shown:-1,set:-1,disabled:0,classCursor:null,trace:null};
}
const first=r=>ODDBALLZ_CURSOR_RUNS[r][0],last=r=>ODDBALLZ_CURSOR_RUNS[r][ODDBALLZ_CURSOR_RUNS[r].length-1],RUNS=ODDBALLZ_CURSOR_RUNS.length;
// 1088:0548 (the unread words to the front) and the XStack's push.
function compact(c){if(c.pos!==0){c.words.splice(0,c.pos);c.top-=c.pos;c.pos=0;}}
function pushWord(c,word){c.words[c.top++]=word;c.words.length=c.top;}
// 1038:0fbf: show cursor n. Not while disabled (+0x3a), while the window is not the active one or is minimized (shell
// +0x214, +0x216), nor when n is the one last set (+0xa4): LoadCursor (n + 1000; below 0 the system's own), made the
// window class's cursor (SetClassWord GCW_HCURSOR), and set at once (SetCursor) only while the pointer's place of this
// update is inside the stage (shell +0x2ba..+0x2c0, edges included).
export function showOddballzCursor(c,n,shell){
 if(c.disabled!==0||!shell.active||(c.set===n&&c.classCursor===n))return;
 c.classCursor=n;
 const x=shell.x[0],y=shell.y[0];
 if(!(x<0||shell.width<x||y<0||shell.height<y)&&c.set!==n){c.set=n;if(c.trace)c.trace.push(['set',n]);}
}
// 1038:0ca8: keep 0 empties the stack and forgets the loop, the hold and the aim; keep 1 only drops the hold.
export function resetOddballzCursor(c,keep){if(keep===0){c.pos=c.top=0;c.words.length=0;c.loop=-1;c.hold=0;c.aim=-1;}else c.hold=0;}
// 1038:0cfb: cursor n at once (force: show it even if it was the last set).
export function setOddballzCursor(c,n,shell,force=0){resetOddballzCursor(c,0);if(force)c.set=-1;c.aim=n;c.shown=n;showOddballzCursor(c,n,shell);}
// 1038:0bcb: run r's numbers after its first onto the stack (compacted first).
function pushRun(c,r){compact(c);const run=ODDBALLZ_CURSOR_RUNS[r];for(let i=1;i<run.length;i++)pushWord(c,run[i]);}
// 1038:08f1: toward resting hand b from the one aimed at: one run from it to b, else two in a row, else three (searched
// in that order, each in run order); none: nothing pushed. With no aim yet (-1) b is set at once.
export function goOddballzCursor(c,b,shell){
 if(c.aim===-1){setOddballzCursor(c,b,shell);return;}
 if(c.aim===b)return;
 let found=null;
 for(let i=0;i<RUNS&&!found;i++)if(first(i)===c.aim&&last(i)===b)found=[i];
 for(let i=0;i<RUNS&&!found;i++)if(first(i)===c.aim)for(let j=0;j<RUNS&&!found;j++)if(last(i)===first(j)&&last(j)===b)found=[i,j];
 for(let i=0;i<RUNS&&!found;i++)if(first(i)===c.aim)for(let j=0;j<RUNS&&!found;j++)if(last(i)===first(j))for(let k=0;k<RUNS&&!found;k++)if(last(j)===first(k)&&last(k)===b)found=[i,j,k];
 if(found)for(const r of found)pushRun(c,r);
 c.aim=b;c.hold=0;c.tick=c.delay;
}
// 1038:0b00: run r, held for hold more passes round it: first toward its first hand, then its numbers, which the update
// goes back over (+0xae) while the hold lasts; the aim becomes its last hand.
export function playOddballzCursor(c,r,hold,shell){
 if(!Number.isInteger(r)||r<0||r>=RUNS)fail(`There is no cursor run ${r}.`);
 compact(c);goOddballzCursor(c,first(r),shell);c.loop=c.top;pushRun(c,r);c.hold=hold;c.aim=last(r);c.tick=c.delay;
}
// 1038:1121: the stack has been read out.
export const oddballzCursorIdle=c=>c.top===c.pos;
// 1038:0dad, first thing in every update (11a0:407e mode 0): when the stack is read out, one pass of the hold is spent and,
// while some is left and there is a loop, the run is read again; otherwise one number every +0xb0 updates is shown (a
// rand2 word would be drawn there, 1088:04b4; no run has one).
export function tickOddballzCursor(c,shell){
 if(c.top===c.pos){
  c.hold--;
  if(c.hold>0&&c.loop>=0)c.pos=c.loop;
  else if(c.shown>=0&&c.classCursor!==c.shown)showOddballzCursor(c,c.shown,shell);
 }
 else if(++c.tick>=c.delay){
  const word=c.words[c.pos];if(word===30028)fail('A rand2 in the cursor stack is not ported.');
  c.pos++;c.shown=word;showOddballzCursor(c,word,shell);c.tick=0;
 }
 if(c.hold<0)c.hold=0;
}
