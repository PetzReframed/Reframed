import {clearOddballzFilmstrip,oddballzFilmstripIdle,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {initializeJackHead,playOddballzPhysicalSound,putOddballzPhysicalInLimbo,stopOddballzPhysicalSound} from './physical-owner.js';
import {drawOddballzFrame} from './playpen.js';
import {drawOddballzJackHead} from './jack-head.js';
import {oddballzPopBoxList,oddballzPopBoxTracks} from './pop-box-tunes.js';
import {oddballzCreatureFor,recordOddballzCreatures,tellOddballzCreatures} from './units.js';
import {oddballzCopiesOf,oddballzLinkedOf,oddballzToyInMind} from './toy-copies.js';

const word=n=>n<<16>>16;
// Port addition (toy-copies.js): the box's Head. The original has one (type 37); among copies each box has its own.
const headOf=(box,w)=>oddballzLinkedOf(box)??w.resolveSprite(37);
const draw=(w,n)=>word(w.random.next())%n;
const songLimits=[100,300,600];

// 1158:72e6. First choose the starting slot, then advance at least once
// to find an enabled filename. No selected songs still starts the timer state.
export function startOddballzPopBoxSong(box,w){
 const songs=w.shell.popBoxTunes??[];
 stopOddballzPhysicalSound(box);
 if(box.field7fd5&&songs.length)box.field7fcb=draw(w,songs.length);
 if(songs.some(song=>song.selected)){
  do{box.field7fcb=word(box.field7fcb+1)%songs.length;}while(!songs[box.field7fcb].selected);
  const {filename}=songs[box.field7fcb],d=box.sound.requestDefaults;
  box.sound.admit({loop:1000,pan:d.field3c,pitch:d.field40,volume:d.field44,id:0,
   filenameFlag:filename.charCodeAt(0),filename},w.shell);
 }
 if(!box.field7fc7){box.field7fc9=0;box.field7fc7=1;}
}

// 1018:1061 copies all 0x110 bytes synchronously. A fixed request can be
// rewritten while the sound queue retains its own previous filename.
function queueCurrentSong(box,filename){
 const bytes=box.songRequest??=new Uint8Array(0x110),header=box.songHeader??=new DataView(bytes.buffer),d=box.sound.requestDefaults;
 header.setInt16(0,1000,true);header.setInt32(2,d.field3c,true);
 header.setInt32(6,d.field40,true);header.setInt32(10,d.field44,true);
 for(let i=0;i<filename.length;i++)bytes[16+i]=filename.charCodeAt(i);
 bytes[16+filename.length]=0;box.sound.enqueue(bytes);
}

// 1158:5f4d / 6a99. Fixed choices discard a previous random duration.
function expired(box,w){
 let choice=w.shell.popBoxSongLength;
 if(choice<3)box.field7fcd=-1;
 else{if(box.field7fcd===-1)box.field7fcd=draw(w,3);choice=box.field7fcd;}
 return box.field7fc9>songLimits[choice];
}

export function openOddballzPopBoxLid(box){
 box.field7fc7=0;box.field7fc9=0;box.field7fcf=0;box.field7fd1=1;
 queueOddballzFilmstrip(box.player,'PopA');tuneEnded(box);
}

// 1158:7720. Snow resets playback, sends the actual Head to Limbo, then
// appends GrabbedA after any frames already queued on Jack's player.
export function resetOddballzPopBoxHead(box,w){
 leavePanel(box);
 box.field7fc7=0;box.field7fc9=0;box.field7fcf=1;box.field7fd3=0;box.field7fd1=0;
 stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,57,w.shell);
 putOddballzPhysicalInLimbo(headOf(box,w),1,w);
 queueOddballzFilmstrip(box.player,'GrabbedA');
}

function releaseHead(box,w){
 box.field7fd1=0;box.field7fd3=1;stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,56,w.shell);
 box.field7f81=word(box.middle.x+10);box.field7f89=box.middle.y;box.field7fad=1;
 box.field7f99=20;box.field7f91=-1.570796326794895;
 const head=headOf(box,w);putOddballzPhysicalInLimbo(head,0,w);
 setOddballzSpriteRect(head,box.rect,w.stage);tellOddballzCreatures(w,119);recordOddballzCreatures(w,119,-1);
}

function stopSong(box,w){
 box.field7fc7=0;box.field7fc9=0;stopOddballzPhysicalSound(box);
 playOddballzPhysicalSound(box,96,w.shell);tellOddballzCreatures(w,118);tuneEnded(box);
}

function updateSong(box,w,edge){
 if(!box.field7fc7)return;
 if(box.holder===oddballzCreatureFor(w,box).cat){
  box.field7fc9=word(box.field7fc9+1);
  if(expired(box,w))stopSong(box,w);
  return;
 }
 if(box.holder!==null)return;
 const song=w.shell.popBoxTunes?.[box.field7fcb];
 if(!song?.selected)return;
 if(!box.held&&!edge.dropped){
  box.sound.clear();queueCurrentSong(box,song.filename);
  box.field7fc9=word(box.field7fc9+1);
 }
 if(!expired(box,w))return;
 if(box.field7fd3)stopSong(box,w);
 else if(draw(w,5)!==0)openOddballzPopBoxLid(box);
 else{
  box.field7fc7=0;box.field7fc9=0;box.field7fcf=1;box.field7fd3=0;box.field7fd1=0;
  stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,57,w.shell);tellOddballzCreatures(w,118);tuneEnded(box);
 }
}

const centre=(a,b)=>Math.trunc(word(a+b)/2);
// 1158:77dc. The stage's hit handler supplies the sampled speed and angle.
export function pushOddballzPopBoxHead(box,speed,angle){
 const f=Math.fround,a=f(box.field7f91),s=f(box.field7f99),b=f(angle),v=f(speed);
 const dx=Math.cos(a)*s+Math.cos(b)*v,dy=Math.sin(a)*s+Math.sin(b)*v;
 box.field7f99=Math.sqrt(f(dx*dx+dy*dy));box.field7f91=dx||dy?Math.atan2(dy,dx):0;
}

// 1158:6051..691e. Position changes first; the spring's new velocity
// advances the head frame, and is retained for the next update.
function moveHead(box,w,previous){
 const r=box.rect,f=Math.fround;
 if(box.middle.x!==previous.x||box.middle.y!==previous.y||(box.field7fc7&&!box.held&&!box.heldRight)){
  box.field7fbf+=.21;
  while(box.field7fbf>3.14159265358979)box.field7fbf-=6.28318530717959;
 }
 box.field7faf=centre(r.left,r.right)+Math.cos(box.field7fbf)*30+10;
 box.field7fb7=centre(r.top,r.bottom)+Math.sin(box.field7fbf)*10-100+box.field7fc9%10;
 const angle=f(box.field7f91),speed=f(box.field7f99);
 let vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed;
 box.field7f81=Math.max(word(r.left-70),Math.min(word(r.right+70),box.field7f81+vx));
 box.field7f89=Math.max(word(r.top-150),Math.min(word(r.bottom-60),box.field7f89+vy));
 const dx=box.field7faf-box.field7f81,dy=box.field7fb7-box.field7f89;
 const direction=f(dx||dy?Math.atan2(dy,dx):0),force=f(Math.sqrt(f(dx*dx+dy*dy))/3);
 vx+=Math.cos(direction)*force;vy+=Math.sin(direction)*force;
 box.field7f99=Math.sqrt(f(vx*vx+vy*vy))*box.field7fa1;
 box.field7f91=vx||vy?Math.atan2(vy,vx):0;
 const moving=box.field7f99>.25;
 if(moving)box.field7f7b=word(box.field7f7b+1)%box.field7f7f;
 else box.field7f99=0;
 const frame=box.player.strip.frames[box.field7f7d+box.field7f7b];
 const x=word(Math.trunc(box.field7f81)-box.field7fa9),y=word(Math.trunc(box.field7f89)-box.field7fab);
 box.field7f73=word(frame.left+x);box.field7f75=word(frame.top+y);
 box.field7f77=word(frame.right+x);box.field7f79=word(frame.bottom+y);
 if(box.field7f99>0&&draw(w,101)<2)tellOddballzCreatures(w,120);
 return moving;
}

function songEvent(box,w){tellOddballzCreatures(w,box.field7fc7?(draw(w,101)<5?116:117):112);}

function handEdges(box,w,edge){
 const p=box.player;
 watchPress(box,w,edge);
 if(edge.leftHolder){
  box.field7fd5=1;clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,'TakeOutA');
  playOddballzPhysicalSound(box,98,w.shell);
  if(box.was.field7e49||!box.field7e49){w.cursor(4,1);tellOddballzCreatures(w,109);}
  else{queueOddballzFilmstrip(p,'DroppedB');box.field7fd5=0;startOddballzPopBoxSong(box,w);songEvent(box,w);}
 }else if(edge.enteredHolder){
  Object.assign(box.clampRect,{left:0,right:0,top:0,bottom:0});initializeJackHead(box,w.random);
  stopOddballzPhysicalSound(box);playOddballzPhysicalSound(box,99,w.shell);
  w.cursor(0,0);tellOddballzCreatures(w,110);putOddballzPhysicalInLimbo(headOf(box,w),1,w);
 }else if(edge.dropped||edge.droppedRight||(!box.was.field7e47&&box.field7e47)){
  if(!box.field7fd1){clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,box.field7fd3?'DroppedC':box.field7fd5?'DroppedA':'DroppedB');}
  box.field7fd5=0;
  if(edge.dropped||draw(w,101)<25){w.cursor(0,0);startOddballzPopBoxSong(box,w);if(box.speed>50)tellOddballzCreatures(w,113);else songEvent(box,w);}
 }else if(edge.grabbed||edge.grabbedRight){
  if(!box.field7fd1){clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,box.field7fd3?'GrabbedB':'GrabbedA');}
  stopOddballzPhysicalSound(box);
  if(edge.grabbed){w.cursor(4,1);w.resolveSprite(30)?.showTip?.(0x2343);if(box.field7fc7)tellOddballzCreatures(w,118);tellOddballzCreatures(w,111);}
 }
}

export function tickOddballzPopBox(box,w){
 const previous={...box.middle},edge=oddballzSpriteEdges(box);
 updateOddballzSprite(box,w.shell,w.stage,w.random);
 let moved=false;
 if(box.holder===null){
  const {shell}=w,r=box.rect,x=shell.x[0],y=shell.y[0];
  if(shell.rightDouble[0]&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)shell.field4=2;
  updateSong(box,w,edge);
  if(box.field7fd3)moved=moveHead(box,w,previous);
  if(box.field7fcf){
   const cat=oddballzCreatureFor(w,box).cat,dx=centre(r.left,r.right)-cat.middle.x,dy=centre(r.top,r.bottom)-cat.middle.y;
   if(edge.grabbed||Math.sqrt(Math.fround(dx*dx+dy*dy))<70)openOddballzPopBoxLid(box);
  }
 }else if(box.holder===oddballzCreatureFor(w,box).cat)updateSong(box,w,edge);
 handEdges(box,w,edge);
 if(box.holder!==null)return;
 if(box.field7fc7&&!box.field7fd3&&!box.held&&!box.heldRight&&oddballzFilmstripIdle(box.player))queueOddballzFilmstrip(box.player,'PlayLoopA');
 const rect=stepOddballzFilmstrip(box.player,box.rect);
 if(rect||moved){
  setOddballzSpriteRect(box,rect??box.rect,w.stage);
  headOf(box,w).updateFrame(box.rect,{left:box.field7f73,top:box.field7f75,right:box.field7f77,bottom:box.field7f79},box.field7f7d+box.field7f7b);
 }
 if(box.field7fd1&&box.player.current===box.player.strip.named('PopA1').index)releaseHead(box,w);
 continueList(box,w);
 Object.assign(box.clampRect,box.rect,{top:Math.max(box.rect.top,word(box.rect.bottom-55))});
}

// Jack +1c (1158:797d) suppresses the head on its first draw after launch.
export function drawOddballzPopBox(box,w,surface,clear,originX=0,originY=0){
 drawOddballzFrame(surface,box.player.strip.frames[box.player.current],box.rect.left-originX,box.rect.top-originY,clear);
 if(box.field7fd3){
  if(!box.field7fad)drawOddballzJackHead(headOf(box,w),surface,w.scene.colours,originX,originY);
  box.field7fad=0;
 }
}
// Port addition: the Pop Box's panel (Petz 5's Music Box window, web/shared/browser-music-box-jukebox.js, opened by
// a click on the box: pop-box-jukebox.js). Everything below reads the box or moves it by the routines above; the
// sound follows from them and nothing touches the sound alone, so what a creature is told is what is heard.
// One record for a box: the Repeat mode the panel gave (none until a panel has opened: the original), whether the
// playing tune was started from the panel (driven), the count to the list's next start, the press being watched, and
// the row of an unticked tune the panel is letting the player hear (cursor: the list's selected row meanwhile).
// Repeat is one setting for every Pop Box of a playpen, as it is for every Music Box of Petz 5: the mode the panel
// gave last is kept for the playpen (repeats), each box's record holds it, and a box whose record is made later
// starts with it.
const panels=new WeakMap(),repeats=new WeakMap();
const panelOf=(box,w)=>{let s=panels.get(box);if(!s)panels.set(box,s={mode:repeats.get(w)??'off',driven:false,wait:0,press:null,cursor:null});return s;};
// The hand, Snow and the Shelf take the box back from the panel's list: what plays next is the original's.
function leavePanel(box){const s=panels.get(box);if(s){s.driven=false;s.wait=0;s.cursor=null;}}

// A click on the box opens its panel (w.openPopBoxPanel, set by the page). A click is the left button pressed on a
// box standing in the playpen and let go within POP_BOX_CLICK_UPDATES updates, the hand never more than
// POP_BOX_CLICK_PIXELS playpen pixels from where it pressed. It is only watched: the box is grabbed and dropped by
// the program exactly as without it (the grab stops a tune and sends 118 and 111, the drop starts the next tune and
// sends 116 or 117), and the panel opens after the drop. A drag, a longer hold, the right button and a box taken
// from the Shelf open nothing.
export const POP_BOX_CLICK_UPDATES=15,POP_BOX_CLICK_PIXELS=4;
function watchPress(box,w,edge){
 const s=panelOf(box,w);
 if(edge.leftHolder||edge.enteredHolder||edge.dropped||edge.droppedRight||edge.grabbed||edge.grabbedRight)leavePanel(box);
 if(edge.grabbed&&!edge.leftHolder&&!edge.enteredHolder)s.press={x:w.shell.x[0],y:w.shell.y[0],updates:0};
 const press=s.press;
 if(!press)return;
 const near=Math.abs(w.shell.x[0]-press.x)<=POP_BOX_CLICK_PIXELS&&Math.abs(w.shell.y[0]-press.y)<=POP_BOX_CLICK_PIXELS;
 if(edge.dropped){
  s.press=null;
  if(near&&box.holder===null)w.openPopBoxPanel?.(box);
 }else if(!box.held||!near||++press.updates>POP_BOX_CLICK_UPDATES)s.press=null;
}

// The panel's start: 72e6, then the drop's event (116 or 117). slot null is 72e6 as it stands, the next ticked tune
// after +7fcb; a slot aims it (from the slot before, the next ticked tune is that one). A tune that was playing is
// first told stopped (118), as a grab before a drop tells it, and the clock starts at 0. The random start of a box
// just out of the Shelf (+7fd5) is the next drop's, not this start's.
function startFromPanel(box,w,slot=null){
 if(box.field7fc7)tellOddballzCreatures(w,118);
 const taken=box.field7fd5;
 box.field7fd5=0;box.field7fc7=0;
 if(slot!==null)box.field7fcb=slot-1;
 startOddballzPopBoxSong(box,w);
 box.field7fd5=taken;songEvent(box,w);
 panelOf(box,w).driven=true;
}
// Repeat. A tune always ends by the box's own routine above (Song Length: the lid and the head with event 119, the
// armed box or the stop with 118; also the lid a creature opens by coming near an armed box). tuneEnded is told by
// each of those routines and changes nothing of them. Only a tune the panel started is followed: POP_BOX_REPEAT_WAIT updates after
// that end (counted from the head's release when the lid opens, so the pop, reset or closing cue is heard and the
// release does not stop the new tune), Repeat one starts the same tune again and Repeat all the next ticked one, by
// startFromPanel: what a drop does to the box in the state the end left it (head out: it plays with the head out
// and ends with the stop; armed: it plays armed). The creature is told of every end and every start.
export const POP_BOX_REPEAT_WAIT=30;
function tuneEnded(box){
 const s=panels.get(box);
 if(!s?.driven)return;
 if(s.mode==='off')s.driven=false;else s.wait=POP_BOX_REPEAT_WAIT;
}
function continueList(box,w){
 const s=panels.get(box);
 if(!s?.wait||box.field7fd1)return;
 if(s.mode==='off'||box.field7fc7||box.held||box.heldRight){s.wait=0;return;}
 if(--s.wait)return;
 const rows=oddballzPopBoxTracks(w.shell.popBoxTunes);
 if(!rows.length){s.driven=false;return;}
 startFromPanel(box,w,s.mode==='one'&&rows.some(row=>row.slot===box.field7fcb)?box.field7fcb:null);
}

// What the panel reads and asks (the control of web/shared/browser-music-box-controller.js).
// - The list is every tune the box has, in the box's order, each with its tick (ticked: the box plays it by itself;
//   the ticks are the selection the original's Select Tunes kept, changed from the panel: pop-box-jukebox.js). The
//   selected row is the box's tune (+7fcb).
// - Play, Previous and Next are startFromPanel aimed at a ticked tune: the selected row's (the next ticked one after
//   it when it is not ticked), the ticked one before it, the ticked one after it. With none ticked they are refused
//   with a message.
// - A choice of a ticked row starts that tune on the box, as Play does. A choice of an unticked row lets the player
//   hear it without making it one of the box's tunes: a tune the box is playing is stopped as Pause stops it, and the
//   file is played by the original's preview (Select Tunes' double click, 11b8:0f60: on the creature's sound owner;
//   the box does not start, no creature is told of a tune, and the state stays "stopped"). The row stays selected
//   until the box starts a tune or is taken by the hand; the next start from the panel stops the preview.
// - Pause is a stop: the playing word and the clock are cleared, the box's sound is stopped and event 118 is sent,
//   as a grab sends it; the head stays in and the list ends. The mixer plays whole samples and the tune's length is
//   the box's clock, so there is no tune held in its middle: the state is "stopped" and Play starts the tune again.
// - Repeat (0 off, 1 all, 2 one) is the mode of the list above.
// - In the hand the box takes no command (its drop starts its next tune). In a creature's hold a command is refused
//   with a message the panel shows. In the Shelf (put back by the hand or by Cleanup), without a tune, or in a
//   playpen that does not run the box, the answer is "not available": the panel does not open, and an open one closes.
// Local Files (local-files-page.js) renames or deletes one of the player's own songs while the playpen runs.
// oddballzPopBoxSongPlaying: the box's playing word is set and its tune (+7fcb) is the row at that slot of its list.
// The window refuses the change meanwhile: the sound queue repeats the tune by its file name (startOddballzPopBoxSong),
// so the file must stay what it is until the box's own stop. A box whose word is set without a sound (in the hand,
// or with no ticked tune) refuses too: that errs on the side of the box.
export const oddballzPopBoxSongPlaying=(box,slot)=>Boolean(box.field7fc7)&&box.field7fcb===slot;
// oddballzPopBoxSongChanged: the row at slot was renamed, or removed (the rows after it moved up one). A preview of
// that row (an unticked tune the panel lets the player hear) ends as the panel's next start ends it; removed, the
// box's tune and the panel's row keep pointing at the song they were on, and a box whose tune was the removed row
// (not playing: see above) is left on the row before it, so that its next start takes the tune that follows.
export function oddballzPopBoxSongChanged(box,w,slot,removed){
 const s=panels.get(box);
 if(s&&s.cursor!==null){
  if(s.cursor===slot){s.cursor=null;w.cat?.sound?.stop?.();}
  else if(removed&&s.cursor>slot)s.cursor--;
 }
 // +7fcb of a box not yet played is no row (58 to 61: physical-owner.js) and is left as it is.
 if(removed&&Number.isInteger(box.field7fcb)&&box.field7fcb>=slot&&box.field7fcb<=(w.shell.popBoxTunes?.length??0))box.field7fcb--;
}
const REPEAT=Object.freeze(['off','all','one']);
export function createOddballzPopBoxJukeboxControl(box,w){
 const list=()=>oddballzPopBoxList(w.shell.popBoxTunes);
 const inHand=()=>Boolean(box.held||box.heldRight);
 const inShelf=()=>box.holder!==null&&box.holder!==oddballzCreatureFor(w,box).cat;
 function snapshot(){
  const rows=list();
  if(!w.retail||!w.brain||!rows.length||inShelf())return {available:false};
  const s=panelOf(box,w),at=s.cursor??box.field7fcb;
  return {available:true,tracks:rows.map(row=>row.label),ticked:rows.map(row=>row.ticked),
   // A slot that is no row (a box not yet played holds 58 to 61 there: physical-owner.js) shows the first row.
   index:Number.isInteger(at)&&at>=0&&at<rows.length?at:0,
   state:box.field7fc7&&!inHand()?'playing':'stopped',repeat:s.mode};
 }
 function halt(){
  leavePanel(box);
  if(box.field7fc7){box.field7fc7=0;box.field7fc9=0;stopOddballzPhysicalSound(box);tellOddballzCreatures(w,118);}
 }
 // The preview of an unticked row plays on the creature's sound owner: the next start from the panel ends it.
 function endPreview(){
  const s=panelOf(box,w);
  if(s.cursor===null)return;
  s.cursor=null;w.cat?.sound?.stop?.();
 }
 // Among several Pop Boxes a command is this box's turn, as its update is (world.js toyTurn): what it tells the
 // creatures is then known to come from this box.
 function command(action,index){
  if(!oddballzCopiesOf(w,20))return run(action,index);
  const turn=w.toyTurn;
  w.toyTurn=box;
  try{return run(action,index);}finally{w.toyTurn=turn;}
 }
 function run(action,index){
  const now=snapshot();
  if(!now.available)return now;
  if(action==='repeat'){
   if(!REPEAT[index])throw RangeError('Invalid Pop Box repeat.');
   repeats.set(w,REPEAT[index]);
   for(const each of oddballzCopiesOf(w,20)??[box])panelOf(each,w).mode=REPEAT[index];
   return snapshot();
  }
  const rows=list(),count=rows.length;
  if(action==='select'){
   if(!Number.isInteger(index)||index<0||index>=count)throw RangeError('Invalid Pop Box tune.');
   if(!rows[index].ticked){
    if(box.holder===null&&!inHand())halt();
    panelOf(box,w).cursor=index;
    w.shelfSound?.previewPopBoxTune(rows[index].filename,w.cat?.sound);
    return snapshot();
   }
  }
  if(box.holder!==null)throw Error('Put the Pop Box in the playpen to play its tunes.');
  if(action==='pause'||action==='stop'){
   if(inHand())return now;
   endPreview();halt();
  }else if(action==='play'||action==='select'||action==='previous'||action==='next'){
   if(inHand())return now;
   if(!rows.some(row=>row.ticked))throw Error('Tick a tune for the Pop Box to play.');
   let chosen=index;
   if(action!=='select'){
    const step=action==='previous'?count-1:1;
    chosen=action==='play'?now.index:(now.index+step)%count;
    while(!rows[chosen].ticked)chosen=(chosen+step)%count;
   }
   endPreview();
   startFromPanel(box,w,rows[chosen].slot);
  }else throw TypeError('Unknown Pop Box control.');
  return snapshot();
 }
 // leave: the window goes to another box; a row of this box that was being heard is heard no longer.
 return Object.freeze({snapshot,command,leave:endPreview});
}
// Port addition (toy-copies.js), for several Pop Boxes. The box's tune events carry no box (116 to 120 name the
// type), and a creature's singing ends on 118, "a tune stopped". With one box that is its tune. With several, a
// creature is told 118 by the box it has in mind (the one that last told it something), or by any box once that one
// plays no tune: another box's stop does not end the singing to a box that still plays. Answers whether the creature
// is told. world.js asks only while a box of several has its turn, never for the one box.
export function oddballzPopBoxTells(cat,box,event){
 if(event!==118)return true;
 const mine=cat.singingBox??oddballzToyInMind(cat,20);
 return mine===undefined||mine===box||!mine.field7fc7;
}
