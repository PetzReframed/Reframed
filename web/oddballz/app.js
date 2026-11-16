// The Oddballz page while the game is being built (port addition): what it is at (content/status.json), its own
// saved-data namespace in use (storage.js), and the playpen of a first start, drawn from the Oddballz bundle
// (bundle.js, playpen.js, world.js) over the whole space the page gives it: the eggs in their crate, one taken out
// with the pointer, hatching, its creature moving as its scripts move it (milestones 5 and 6), the hand as the cursor.
import {createBrowserI18n} from '../browser-i18n.js';
import {openOddballzStorage,ODDBALLZ_STORAGE_FORMAT} from './storage.js';
import {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,loadOddballzCursors} from './bundle.js';
import {createOddballzPlaypen,oddballzStageLayout,oddballzSurfaceRgba} from './playpen.js';
import {ODDBALLZ_UPDATE_MS} from './creature.js';
export async function mountOddballzShell(doc,{t=createBrowserI18n().t,fetch=globalThis.fetch,indexedDB=globalThis.indexedDB}={}){
 for(const element of doc.querySelectorAll('[data-i18n]'))element.textContent=t(element.dataset.i18n);
 const status=doc.getElementById('oddballz-status');
 try{
  const response=await fetch('/oddballz/content/status.json',{cache:'no-store'});if(!response.ok)throw Error('Cannot load the Oddballz status.');
  const state=await response.json();
  if(state?.format!=='oddballz-status-v1'||!Number.isInteger(state.milestone)||!Number.isInteger(state.milestones)||typeof state.name!=='string')throw Error('Invalid Oddballz status.');
  doc.getElementById('oddballz-milestone').textContent=t('oddballz.milestone',{number:state.milestone,total:state.milestones,name:state.name});
  const storage=await openOddballzStorage({indexedDB});
  try{
   await storage.writeVersion({milestone:state.milestone});
   const record=await storage.readVersion();
   if(record?.format!==ODDBALLZ_STORAGE_FORMAT||record.milestone!==state.milestone)throw Error('Oddballz storage did not keep its version record.');
  }finally{storage.close();}
  doc.getElementById('oddballz-storage').textContent=t('oddballz.storageReady');
  status.textContent=t('oddballz.building');
 }catch(error){
  status.textContent=t('oddballz.error');status.setAttribute('role','alert');
  globalThis.console?.error(error);
 }
}
// The playpen: the stage's 8-bit picture in the game's palette on the page's canvas. The stage is the space of the
// playpen's box, the whole CSS pixels inside it (oddballzStageLayout: one stage pixel per CSS pixel, a whole-number
// zoom on a very large page, at least 375 by 300); the canvas holds the stage's pixels and is shown at the layout's
// size, whole pixels kept sharp, in the middle of the box on whole pixels of the window. When the box changes size the stage takes the new size as the original's window did
// (createOddballzPlaypen: the shelf stays where it is and only its top strip is kept inside). ?background=<NAME> shows
// one of the playpen backgrounds instead of the first start's "Logo". A server without the bundle leaves the canvas
// hidden and says the art is not there. The canvas's data-stage, data-zoom and data-shelf name what is drawn,
// data-updates how many updates the playpen has had, data-creature where the creature's rectangle is once one is out and
// data-frame its frame, data-egg the code of the egg out, data-states the creature's global state and state, data-cursor
// the cursor resource shown and data-pointer the pointer's place in stage pixels.
// The updates (port's timing, the original's rate): the program asks Windows for a 30 ms timer (11b0:18a3) and does
// one update a timer message (ODDBALLZ_UPDATE_MS); here the page's animation frames count the time and run the updates
// that are due, at most two a frame (a timer message missed is not made up for later, as Windows posts one for a timer
// that has elapsed more than once); each update's stage is drawn, as the original draws after every update, and the
// last one drawn is shown. No frame is drawn ahead of its update and none is made up between two updates.
export const ODDBALLZ_UPDATES_A_FRAME=2;
// The pointer (input.js keeps it as the original's window procedure does): a mouse's left and right buttons are the
// original's; the second press of a double click is a double click and not a press (CS_DBLCLKS), as is every second
// press of a run (Windows starts a new double click with the third). Its place is read on the whole window, as
// GetCursorPos reads the screen. Touch (port's mapping): one finger is the left button where it touches, a second
// finger while the first is down makes it the right button (the place stays the first finger's), and a second tap within
// ODDBALLZ_DOUBLE_TAP_MS is a double click. A window that is not the active one reads no button.
export const ODDBALLZ_DOUBLE_TAP_MS=500;
// A cursor resource as the page's cursor: the .cur file itself, at the hotspot it records.
function cursorStyle(bytes,URL){const hx=bytes[10]|bytes[11]<<8,hy=bytes[12]|bytes[13]<<8;return`url("${URL.createObjectURL(new Blob([bytes],{type:'image/x-icon'}))}") ${hx} ${hy}, default`;}
export async function mountOddballzPlaypen(doc,{t=createBrowserI18n().t,fetch=globalThis.fetch,search=globalThis.location?.search??'',open=openOddballzBundle,ImageData=globalThis.ImageData,ResizeObserver=globalThis.ResizeObserver,
 requestFrame=globalThis.requestAnimationFrame?.bind(globalThis),win=globalThis.window??null,URL=globalThis.URL}={}){
 const canvas=doc.getElementById('oddballz-playpen'),note=doc.getElementById('oddballz-playpen-note'),box=doc.getElementById('oddballz-stage');
 try{
  const bundle=await open({fetch}),scene=await loadOddballzPlaypen(bundle,{background:new URLSearchParams(search).get('background')});
  Object.assign(scene,await loadOddballzHatching(bundle,scene)??{});
  const cursors=await loadOddballzCursors(bundle),styles=new Map();
  let playpen=null,drawn='';
  const paint=({surface,shelf})=>{
   if(canvas.width!==surface.width||canvas.height!==surface.height){canvas.width=surface.width;canvas.height=surface.height;}
   canvas.getContext('2d').putImageData(new ImageData(oddballzSurfaceRgba(surface,scene.rgb),surface.width,surface.height),0,0);
   canvas.dataset.stage=`${surface.width}x${surface.height}`;canvas.dataset.shelf=`${shelf.x},${shelf.y}`;canvas.dataset.updates=String(playpen.updates);
   const c=playpen.creature,w=playpen.world;canvas.dataset.creature=c?[c.left,c.top,c.right,c.bottom].join(','):'';canvas.dataset.frame=c?String(playpen.being.state[0]):'';
   canvas.dataset.egg=w.crate.out.length?`${w.egg.code}`:'';canvas.dataset.states=`${w.cat.gs.state},${w.cat.sm.state}`;
   const id=playpen.cursor;if(id!==null&&canvas.dataset.cursor!==String(id)){canvas.dataset.cursor=String(id);
    if(cursors.has(id)&&URL?.createObjectURL){if(!styles.has(id))styles.set(id,cursorStyle(cursors.get(id),URL));canvas.style.cursor=styles.get(id);}}
  };
  // The page's pointer, in stage pixels (the canvas's CSS box spans the stage).
  const at=(x,y)=>{const r=canvas.getBoundingClientRect(),w=playpen.world.stage;return[Math.floor((x-r.left)*w.width/(r.width||1)),Math.floor((y-r.top)*w.height/(r.height||1))];};
  const listen=()=>{
   const p=playpen.pointer,move=e=>{const [x,y]=at(e.clientX,e.clientY);p.moveTo(x,y);canvas.dataset.pointer=`${p.x},${p.y}`;};
   canvas.addEventListener('mousedown',e=>{move(e);const second=e.detail>1&&e.detail%2===0;if(e.button===0)second?p.leftDoubleClick():p.leftDown();else if(e.button===2)second?p.rightDoubleClick():p.rightDown();e.preventDefault();});
   (win??doc).addEventListener('mouseup',e=>{move(e);if(e.button===0)p.leftUp();else if(e.button===2)p.rightUp();});
   (win??doc).addEventListener('mousemove',move);
   canvas.addEventListener('contextmenu',e=>e.preventDefault());
   const touches=new Map();let lastTap=-Infinity;
   canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;e.preventDefault();canvas.setPointerCapture?.(e.pointerId);touches.set(e.pointerId,e.timeStamp);
    if(touches.size===1){move(e);if(e.timeStamp-lastTap<ODDBALLZ_DOUBLE_TAP_MS){p.leftDoubleClick();lastTap=-Infinity;}else{p.leftDown();lastTap=e.timeStamp;}}
    else if(touches.size===2){p.leftUp();p.rightDown();}});
   canvas.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&touches.keys().next().value===e.pointerId)move(e);});
   const lift=e=>{if(e.pointerType!=='touch'||!touches.has(e.pointerId))return;const first=touches.keys().next().value===e.pointerId;touches.delete(e.pointerId);
    if(first){move(e);p.leftUp();p.rightUp();touches.clear();}else if(touches.size===1)p.rightUp();};
   canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift);
   win?.addEventListener('blur',()=>{p.active=false;});win?.addEventListener('focus',()=>{p.active=true;});
  };
  const show=()=>{
   // The whole CSS pixels of the window that lie inside the box (its edges may fall between pixels).
   const r=box.getBoundingClientRect(),left=Math.ceil(r.left),top=Math.ceil(r.top),width=Math.max(0,Math.floor(r.right)-left),height=Math.max(0,Math.floor(r.bottom)-top);
   const layout=oddballzStageLayout(width,height),{stage}=layout,size=`${stage.width}x${stage.height}`;
   if(!playpen)playpen=createOddballzPlaypen(scene,stage);else if(size!==drawn)playpen.resize(stage);
   if(size!==drawn){paint(playpen.draw());drawn=size;}
   canvas.dataset.zoom=String(layout.zoom);
   canvas.style.width=layout.css.width+'px';canvas.style.height=layout.css.height+'px';
   canvas.style.left=(left-r.left+Math.floor((width-layout.css.width)/2))+'px';canvas.style.top=(top-r.top+Math.floor((height-layout.css.height)/2))+'px';
  };
  show();listen();
  canvas.setAttribute('aria-label',t(scene.creatures?'oddballz.playpenEggs':'oddballz.playpen'));canvas.dataset.background=scene.background;canvas.hidden=false;note.textContent='';
  if(ResizeObserver)new ResizeObserver(show).observe(box);
  if(scene.creatures&&requestFrame){
   let last=null,owed=0;
   const tick=time=>{
    if(last!==null){
     owed+=time-last;let latest=null;
     for(let n=0;owed>=ODDBALLZ_UPDATE_MS&&n<ODDBALLZ_UPDATES_A_FRAME;n++){owed-=ODDBALLZ_UPDATE_MS;playpen.update();latest=playpen.draw();}
     if(owed>=ODDBALLZ_UPDATE_MS)owed%=ODDBALLZ_UPDATE_MS;
     if(latest)paint(latest);
    }
    last=time;requestFrame(tick);
   };
   requestFrame(tick);
  }
 }catch(error){
  canvas.hidden=true;note.textContent=t(error?.missing?'oddballz.artMissing':'oddballz.playpenError');
  if(!error?.missing){note.setAttribute('role','alert');globalThis.console?.error(error);}
 }
}
if(globalThis.document){await mountOddballzShell(document);await mountOddballzPlaypen(document);}
