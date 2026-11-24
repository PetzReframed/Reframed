// Port addition (the Pop Box has the Music Box's controls, opened by a click on the box and named for it): the
// Pop Box's panel is Petz 5's Music Box window
// itself (web/shared/browser-music-box-jukebox.js behind its session facade,
// web/shared/browser-music-box-controller.js), titled "Pop Box": the track list, Previous, Play/Pause, Next, Repeat,
// the Music level of Sound Options and the state line. Petz 5 opens it from the Music Box's own button; the Pop Box
// has none, so a click on the box opens it (pop-box.js watches the press and calls world.openPopBoxPanel). What each
// control does to the box is pop-box.js's (createOddballzPopBoxJukeboxControl).
// The panel is the one place for the box's tunes (it has no Choose Tunes... button and no Select Tunes window,
// which held the same list twice). What the original's Select Tunes (program dialog 10065,
// from Toy Options' Choose Tunes) did is here:
// - The list shows every tune the box has, each with a tick box. A ticked tune is one the box plays by itself; the
//   ticks are the selection Select Tunes kept (pop-box-tunes.js openPopBoxTuneSelection: the same saved row), so what
//   a player chose there is what is ticked here. A tick is kept as it is changed; there is no OK. The last tick
//   cannot be taken away (the original asked "Are you sure you don't want the Pop Box to play any tunes?" on OK; a
//   list changed one tick at a time has no OK to ask at, and a box without a tune only runs its clock in silence): the
//   box stays ticked and the panel says why. A player who had saved no tune at all keeps that until a tune is ticked.
//   Space ticks the selected row from the keyboard.
// - Choosing a row plays it: a ticked one on the box, an unticked one as Select Tunes' double click played it (the
//   preview: pop-box.js). So a tune can be heard before it is ticked.
// - Add Song... takes a WAV of the player's own, with the checks and the messages Select Tunes had (pop-box-tunes.js
//   addSong) and then those of Local Files, where the song is kept (local-files-runtime.js); the song comes ticked. While a tick or a song is being kept, the tick boxes and Add Song... are locked,
//   as Select Tunes locked its controls. The window can be closed meanwhile; the song is still kept.
// The window's own part also holds what Toy Options' Pop Box group held: Song Length (the same option, 107, kept as
// before: toy-settings.js writeToyOption).
// The panel closes by itself when the box is back in the Shelf: pop-box.js answers "not available" there, by the hand or by Cleanup. A box that is out but
// carried keeps the panel.
// Like every window of the page the panel does not stop the playpen, and a press beside it is the playpen's
// (style.css).
import {createMusicBoxJukeboxController} from '../shared/browser-music-box-controller.js';
import {createBrowserMusicBoxJukebox} from '../shared/browser-music-box-jukebox.js';
import {createOddballzPopBoxJukeboxControl} from './pop-box.js';
import {oddballzLocalFileRefusal} from './local-files-types.js';

const SONG_LENGTHS=Object.freeze([[0,'oddballz.toys.jingle'],[1,'oddballz.toys.single'],[2,'oddballz.toys.remix'],[3,'oddballz.toys.random']]);

// sound: the output's soundOptions (shelf-sound.js), the levels Sound Options keeps; without it the page has no sound
// and the box has no panel. storage: Oddballz's preferences (storage.js), where the Repeat mode is kept.
export function bindOddballzPopBoxJukebox(doc,world,t,{sound=null,storage=null,signal=null}={}){
 const container=doc.getElementById('oddballz-window')?.parentElement;
 if(!sound||!container?.ownerDocument||!world.jack||!world.shell?.popBoxTunes||!world.retail||!world.brain)return null;
 // Several Pop Boxes (toy-copies.js) have the one window, as Petz 5's Music Boxes have: it is for the box that was
 // clicked. A click on another box moves it there (the session of the box it leaves answers nothing more, and a row
 // of that box that was being heard is heard no longer); the box it leaves plays on. controls: one control a box,
 // made when the box is first asked for; boxShown: the box the window was last opened for.
 const controls=new WeakMap();
 const controlOf=box=>{let made=controls.get(box);if(!made)controls.set(box,made=createOddballzPopBoxJukeboxControl(box,world));return made;};
 const control=controlOf(world.jack);
 let panel=null,boxShown=null;
 // The page and the playpen share one thread: a command runs between two updates of the playpen, never inside one.
 const controller=createMusicBoxJukeboxController({run:operation=>Promise.resolve().then(operation),onOpen:state=>panel.open(state)});
 const open=(box=world.jack)=>{
  if(!controlOf(box).snapshot().available)return;
  if(panel.isOpen()&&boxShown!==null&&boxShown!==box)controlOf(boxShown).leave();
  boxShown=box;controller.open(controlOf(box));
 };
 // The box's songs as Select Tunes edited them; none in a playpen that keeps no selection (the ticks are then fixed).
 const selection=()=>world.openPopBoxTuneSelection?.()??null;
 // shown: the game's own controls of the window that is open (Add Song..., the message line, the tick box of each
 // row). saving: a tick or a song is being kept; it outlives a window closed meanwhile.
 let shown=null,saving=false;
 const say=text=>{if(shown)shown.note.textContent=text;};
 function lock(){
  if(!shown)return;
  if(shown.add)shown.add.disabled=saving;
  for(const tick of shown.ticks.values())tick.disabled=saving||!shown.editable;
  shown.node.setAttribute('aria-busy',String(saving));
 }
 async function keep(work){
  saving=true;lock();say('');
  try{await work();return true;}
  // A song the Local Files store refuses has the store's code, worded as Petz 5's Local Files words it.
  catch(error){say(error?.name==='LocalFileError'?oddballzLocalFileRefusal(error,t):String(error?.message??error));return false;}
  finally{saving=false;lock();}
 }
 async function setTick(index,tick){
  const songs=world.shell.popBoxTunes,song=songs[index],want=tick.checked,tunes=selection();
  if(saving||!song||!tunes){tick.checked=!want;return;}
  if(!want&&!songs.some((other,at)=>at!==index&&other.selected)){tick.checked=true;say(t('oddballz.toys.lastTune'));return;}
  const ticked=songs.filter((other,at)=>at===index?want:other.selected).map(other=>other.filename);
  if(!await keep(()=>tunes.accept(ticked)))tick.checked=!want;
 }
 async function addSong(file){
  const tunes=selection();
  if(saving||!file||!tunes)return;
  // 11b8:184f completes the file copy and the list's new row before another command of the list.
  await keep(()=>tunes.addSong(file));
 }
 function extras({doc,node,button}){
  Object.assign(node.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px'});
  shown={node,add:null,note:doc.createElement('p'),ticks:new Map(),editable:selection()!==null,keys:false};
  if(world.writeToyOption){
   const label=doc.createElement('label'),text=doc.createElement('span'),length=doc.createElement('select');
   Object.assign(label.style,{display:'flex',alignItems:'center',gap:'6px'});
   text.textContent=t('oddballz.toys.songLength');length.className='nd-combo';length.dataset.popBox='length';
   for(const [value,key] of SONG_LENGTHS){const option=doc.createElement('option');option.value=String(value);option.textContent=t(key);length.append(option);}
   length.value=String(world.shell.popBoxSongLength);
   // Kept at once; a write that fails leaves the choice in play and Toy Options' next OK tries it again.
   length.addEventListener('change',()=>{void Promise.resolve().then(()=>world.writeToyOption(107,Number(length.value))).catch(()=>{});});
   label.append(text,length);node.append(label);
  }
  if(shown.editable){
   const add=shown.add=button(t('oddballz.toys.addSong')),file=doc.createElement('input');
   add.dataset.popBox='add';file.dataset.popBox='file';
   Object.assign(file,{type:'file',accept:'.wav,audio/wav,audio/x-wav',hidden:true,tabIndex:-1});
   add.addEventListener('click',()=>file.click());
   file.addEventListener('change',()=>{const song=file.files?.[0];file.value='';void addSong(song);});
   node.append(add,file);
  }
  shown.note.setAttribute('role','alert');shown.note.dataset.popBox='note';
  Object.assign(shown.note.style,{flex:'1 0 100%',margin:'0',color:'#a00000',whiteSpace:'pre-wrap'});
  node.append(shown.note);lock();
 }
 // The tick box of each row, made when the window makes the row and set to the box's selection at every showing.
 function rows({doc,list,snapshot}){
  if(!shown)return;
  const current=shown,made=[...list.children];
  for(const [index,row] of made.entries()){
   let tick=current.ticks.get(row);
   if(!tick){
    tick=doc.createElement('input');
    Object.assign(tick,{type:'checkbox',tabIndex:-1});tick.dataset.popBox='tick';
    tick.setAttribute('aria-label',t('oddballz.toys.tickTune',{name:snapshot.tracks[index]}));
    tick.addEventListener('change',()=>{void setTick(index,tick);});
    row.insertBefore(tick,row.firstChild??null);
    current.ticks.set(row,tick);
   }
   if(!saving)tick.checked=snapshot.ticked[index]===true;
   tick.disabled=saving||!current.editable;
  }
  for(const row of [...current.ticks.keys()])if(!made.includes(row))current.ticks.delete(row);
  if(current.keys)return;
  current.keys=true;
  // Space ticks the selected row: the tick boxes are not Tab stops, the list is.
  list.addEventListener('keydown',event=>{
   if(event.key!==' '||event.target!==list||event.ctrlKey||event.altKey||event.metaKey)return;
   const at=[...list.children].findIndex(row=>row.getAttribute('aria-selected')==='true'),tick=current.ticks.get(list.children[at]);
   if(!tick||tick.disabled)return;
   event.preventDefault();tick.checked=!tick.checked;void setTick(at,tick);
  });
 }
 panel=createBrowserMusicBoxJukebox({container,runtime:()=>controller,sound:()=>sound,i18n:{t},storage,titleKey:'oddballz.toys.popBox',extras,rows});
 // The box was clicked (pop-box.js, inside an update): the panel opens once the update is over.
 // box: the Pop Box that was clicked; the stage's own where none is named.
 world.openPopBoxPanel=(box=world.jack)=>{if(!panel.isOpen()||boxShown!==box)void Promise.resolve().then(()=>open(box));};
 signal?.addEventListener('abort',()=>{delete world.openPopBoxPanel;controller.dispose();panel.dispose();});
 // box(): the Pop Box the open window is for.
 return Object.freeze({control,open,close:()=>panel.close(),box:()=>panel.isOpen()?boxShown:null});
}
