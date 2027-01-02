// The Oddballz page (port addition): the game page Petz Reframed has (shared/browser-game-page.js: the game area,
// the start button with the game's icon, the loading line), in its fill mode: the game area is the whole browser
// window (Oddballz always uses the full size its browser window has), the menu bar its top edge
// and the playpen everything below, so the playpen follows the window's size as the original's window does. A failure
// opens the crash popup both games share (reports-page.js). The build's milestone goes to its version
// record only (content/status.json; the page shows no development status), in its own saved-data
// namespace (storage.js). Pressing the start button loads the Oddballz bundle (bundle.js, playpen.js, world.js) and
// makes the playpen in the game window, below the menu bar: the eggs in their crate, one taken out with the pointer,
// hatching, its creature moving as its scripts move it, the hand as the cursor.
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {createBrowserApplicationMenuPlatform,browserFullScreenAvailable,toggleBrowserFullScreen,BROWSER_WEB_LINKS} from '../shared/browser-application-menu-platform.js';
import {createBrowserMenuBarSwitch} from '../shared/browser-menu-bar-gear.js';
import {installBrowserBackUpNowStyle,startBrowserBackupDownload,applyBrowserFileIcon,BROWSER_BACK_UP_NOW} from '../shared/browser-back-up-now.js';
import {createBrowserRateOverlaySetting,createBrowserRateOverlay} from '../shared/browser-rate-overlay.js';
import {createBrowserGameFrame,createBrowserGameStatus,suppressBrowserContextMenu} from '../shared/browser-game-page.js';
import {ODDBALLZ_LOADING_TIPS} from '../shared/browser-loading-tips.js';
import {LOADING_SCREEN_FOLDER,ODDBALLZ_LOADING_PICTURE_NAME,readSelectedLoadingScreen} from '../shared/browser-loading-picture.js';
import {localFileKey} from '../shared/browser-local-files-store-core.js';
import {menuControlKey} from '../shared/ui-availability.js';
import {createBrowserOptionsPanels} from '../shared/browser-options-panels.js';
import {createBrowserBackgroundMute} from '../shared/browser-sound-output.js';
import {oddballzCatInEgg} from './states.js';
import {oddballzTouchHoldLifts} from './pointer.js';
import {removeOddballzInstalledEggPacks,openOddballzStorage,oddballzPreferenceStorage,oddballzOptionsKept,keepOddballzPreference,ODDBALLZ_STORAGE_FORMAT} from './storage.js';
import {openOddballzLocalFilesStore,bindOddballzLocalSongs,oddballzTickedPalette,loadOddballzTickedPalette,oddballzTickedPictures,withOddballzPlayerPictures,oddballzGamePictures,oddballzTickedTextures,withOddballzPlayerTextures,oddballzGameTextures} from './local-files-runtime.js';
import {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,loadOddballzCursors,loadOddballzFood,loadOddballzShelfResources,loadOddballzTextTips,loadOddballzPopupStrings,loadOddballzEggTipTables,loadOddballzBrainDefaults,hasOddballzEggInfo,loadOddballzEggInfo,hasOddballzAbout,loadOddballzAbout} from './bundle.js';
import {bindOddballzLocalFiles} from './local-files-page.js';
import {bindOddballzBackup,oddballzBackupPlaypen,oddballzBackupRemindersOf,oddballzBackupOf,finishOddballzDesktopVisit} from './backup-page.js';
import {bindDesktopUpdate,checkDesktopUpdates} from '../shared/browser-desktop-update.js';
import {watchServerUpdate} from '../shared/browser-server-update.js';
import {bindOddballzEggInfo,bindOddballzEggName} from './egg-info-page.js';
import {addOddballzEggCopies} from './egg-copies.js';
import {hasOddballzHelp,loadOddballzHelp,hasOddballzOrder,loadOddballzOrder,hasOddballzStartupScreens,loadOddballzStartupScreens} from './bundle.js';
import {bindOddballzHelp} from './help.js';
import {bindOddballzBackgroundOptions,restoreOddballzBackground} from './background-options.js';
import {dressOddballzDialogs,redressOddballzDialog} from './classic-dialogs.js';
import {enableLegacyShelfButton,refreshOddballzShelfFlavor,refreshOddballzShelfLollipop} from './shelf-contents.js';
import {oddballzShelfWithGear} from './shelf-gear.js';
import {resetOddballzPaint} from './ballz.js';
import {createOddballzPlaypen,createOddballzSurface,oddballzStageLayout,oddballzPackedPalette,updateOddballzShownPicture} from './playpen.js';
import {createOddballzPhoneView} from './phone-view.js';
import {oddballzStartupSeed} from './raster.js';
import {browserGameSpeedLabel} from '../shared/browser-game-speed-slider.js';
import {createOddballzGameSpeed} from './game-speed.js';
import {createOddballzNameTagsSetting,oddballzNameTags} from './name-tags.js';
import {createBrowserNameTagLayer} from '../shared/browser-name-tags.js';
import {oddballzEggLeftHit,oddballzOnCrate} from './egg.js';
import {oddballzUnitEgg,oddballzUnits,oddballzUnitsOut,tellOddballzCreatures,ODDBALLZ_UNITS_DEFAULT,ODDBALLZ_UNITS_LIMIT} from './units.js';
import {oddballzToysOutText} from './toy-copies.js';
import {ODDBALLZ_CURSOR_RESOURCE,oddballzCursorIdle} from './cursor.js';
import {loadOddballzShelfWaves,bindOddballzShelfWaves,createOddballzPlaypenWaveOutput,ODDBALLZ_SOUND_CHANNELS} from './shelf-sound.js';
import {bindOddballzCameraNotice,bindOddballzPhotoPreview,oddballzPhotoOptions,oddballzPhotoPictures} from './photo-page.js';
import {bindOddballzPopBoxJukebox} from './pop-box-jukebox.js';
import {bindOddballzWelcome} from './welcome-page.js';
import {hasOddballzPhotoResources} from './camera.js';
import {bindOddballzPhotoLibrary} from './photo-library.js';
import {createOddballzTextCanvas} from './text-tips-canvas.js';
import {createOddballzReports,bindOddballzReportRows} from './reports-page.js';
// What the page says over the game (mountOddballzPage gives each document its notices: the game page's status box).
const oddballzNotices=new WeakMap();
// A failure of the saved data: said over the game for a while, and kept on the game window (data-storage-notice: its key).
function showProfileFailure(doc,t,key,error){
 const game=doc.getElementById('oddballz-window');
 if(game)game.dataset.storageNotice=key;
 oddballzNotices.get(doc)?.(t(key),'status',{duration:12000});
 if(error&&error.name!=='NotSupportedError'&&error.name!=='SecurityError')globalThis.console?.error(error);
}
// A browser that is not keeping the site's data keeps no option either (storage.js oddballzOptionsKept; the wording is
// both games', storage.optionsNotKept). What the page says of it at its start, or null: the one sentence, after the
// notice of the saved eggs where that was said too (the box over the game holds one text). The key is kept on the game
// window as data-options-notice. A page without a window (a test) has nothing to ask.
export function oddballzOptionsNotice(doc,t,win){
 if(!win||oddballzOptionsKept(win))return null;
 const game=doc.getElementById('oddballz-window'),first=game?.dataset.storageNotice;
 if(game)game.dataset.optionsNotice='storage.optionsNotKept';
 return (first?t(first)+' ':'')+t('storage.optionsNotKept');
}
// The page's texts and its version record. Nothing of it is shown: the game window's data-storage is "ready" once the
// record is kept (what a check of the page waits for), unless a failure of the saved data was said meanwhile.
export async function mountOddballzShell(doc,{t=createBrowserI18n().t,fetch=globalThis.fetch,indexedDB}={}){
 for(const element of doc.querySelectorAll('[data-i18n]'))element.textContent=t(element.dataset.i18n);
 const game=doc.getElementById('oddballz-window');
 try{
  const response=await fetch('/oddballz/content/status.json',{cache:'no-store'});if(!response.ok)throw Error('Cannot load the Oddballz status.');
  const state=await response.json();
  if(state?.format!=='oddballz-status-v1'||!Number.isInteger(state.milestone)||!Number.isInteger(state.milestones)||typeof state.name!=='string')throw Error('Invalid Oddballz status.');
  try{
   const storage=await openOddballzStorage({indexedDB});
   try{
    await storage.writeVersion({milestone:state.milestone});
    const record=await storage.readVersion();
    if(record?.format!==ODDBALLZ_STORAGE_FORMAT||record.milestone!==state.milestone)throw Error('Oddballz storage did not keep its version record.');
   }finally{storage.close();}
   if(game&&!game.dataset.storageNotice)game.dataset.storage='ready';
  }catch(error){showProfileFailure(doc,t,'oddballz.profilesUnavailable',error);}
 }catch(error){
  globalThis.console?.error(error);
 }
}
// The playpen: the stage's 8-bit picture in the game's palette on the page's canvas. The stage is the space of the
// playpen's box (on the game page 1024 by 720 whatever the page's fit: the box's own size, not its size on the screen),
// the whole CSS pixels inside it (oddballzStageLayout: one stage pixel per CSS pixel, a whole-number
// zoom on a very large page, at least 375 by 300); the canvas holds the stage's pixels and is shown at the layout's
// size, whole pixels kept sharp, in the middle of the box on whole pixels of the window. When the box changes size the stage takes the new size as the original's window did
// (createOddballzPlaypen: the shelf stays where it is and only its top strip is kept inside). ?background=<NAME> shows
// one of the playpen backgrounds instead of the plain grey default. A server without the bundle leaves the canvas
// hidden and says the art is not there. The canvas's data-stage, data-zoom and data-shelf name what is drawn,
// data-updates how many updates the playpen has had, data-creature where the creature's rectangle is once one is out and
// data-frame its frame, data-egg the code of the egg out, data-states the creature's global state and state, data-cursor
// the cursor resource shown and data-pointer the pointer's place in stage pixels.
// The updates (port's timing, the original's rate): the program asks Windows for a 30 ms timer (11b0:18a3) and does
// one update a timer message; the time between two updates here is General Options > Game Speed's (game-speed.js: by default
// what that timer gave on Windows 95). The page's animation frames count the time and run the updates
// that are due, at most two a frame (a timer message missed is not made up for later, as Windows posts one for a timer
// that has elapsed more than once); each update's stage is drawn, as the original draws after every update, and the
// last one drawn is shown. No frame is drawn ahead of its update and none is made up between two updates.
export const ODDBALLZ_UPDATES_A_FRAME=2;
// The pointer (input.js keeps it as the original's window procedure does): a mouse's left and right buttons are the
// original's; the second press of a double click is a double click and not a press (CS_DBLCLKS), as is every second
// press of a run (Windows starts a new double click with the third). Its place is read on the whole window, as
// GetCursorPos reads the screen. Touch (port's mapping): one finger is the left button where it touches, a second
// finger while the first is down makes it the right button (the place stays the first finger's), as does one finger
// held still on a creature (ODDBALLZ_TOUCH_HOLD_MS below). Two nearby taps
// within ODDBALLZ_DOUBLE_TAP_MS make a double click. Tapping twice with the second finger while the first
// stays on the target supplies the right double click. Distances use the Petz phone adapter's CSS-pixel tolerances.
export const ODDBALLZ_DOUBLE_TAP_MS=500;
const TAP_SLOP=10,TAP_REPEAT=24;
// Port addition (a long hold on an Oddball lifts it): the original lifts a creature with the
// right button (10e0:5b93) and a phone has one finger. As on Petz 5's phone page (browser-application-client-input.js,
// HOLD and TAP_SLOP), one finger held within TAP_SLOP for this long on a creature the right button would lift there
// (pointer.js oddballzTouchHoldLifts) becomes the right button, exactly as a second finger makes it: the left button
// is let go, the right one is pressed an update later (input.js releaseBeforeTouchRight) and is the finger's until it
// lifts. The creature has been petted meanwhile, as under a held left button. A mouse is not concerned.
export const ODDBALLZ_TOUCH_HOLD_MS=500;
export function bindOddballzPlaypenPointer({canvas,playpen,doc,win,onPhysicalMove,eggInfoDialog,generalDialog,eggNameDialog,signal}){
  // The page's pointer, in stage pixels (the canvas's CSS box spans the stage).
  const at=(clientX,clientY,r=canvas.getBoundingClientRect())=>{
   const w=playpen.world.stage;
   const width=r.width||1,height=r.height||1;
   return {clientX,clientY,x:Math.floor((clientX-r.left)*w.width/width),y:Math.floor((clientY-r.top)*w.height/height),
    left:r.left,top:r.top,pixelWidth:width/w.width,pixelHeight:height/w.height};
  };
  const p=playpen.pointer;let mouse=null,screenMouse=null,touchPoint=null,cancelViewGesture=()=>{};
  // Menus, dialogs and the Sound Options panel can cover an interactive part of the stage. None of them stops the
  // playpen (no menu or window stops the game; the original's timer runs under its dialogs
  // too): what is pressed, moved or lifted over one of them is its own, and everything beside them is the playpen's.
  const overControl=target=>Boolean(target?.closest?.('dialog[open], #oddballz-menubar, [data-browser-options], [data-jukebox], [data-help-viewer]'));
  const dialogs=[eggInfoDialog,generalDialog,eggNameDialog,doc?.getElementById?.('oddballz-about-dialog'),doc?.getElementById?.('oddballz-order-dialog'),doc?.getElementById?.('oddballz-startup-dialog'),doc?.getElementById?.('oddballz-cleanup-dialog'),doc?.getElementById?.('oddballz-photos')].filter(Boolean);
  const cameraNotice=doc?.getElementById?.('odd-camera-notice');
  if(cameraNotice)dialogs.push(cameraNotice);
  const demoEgg=doc?.getElementById?.('demo-egg-dialog');
  if(demoEgg)dialogs.push(demoEgg);
  const newEgg=doc?.getElementById?.('new-egg-dialog');
  if(newEgg)dialogs.push(newEgg);
  const isOpen=dialog=>dialog.open;
  const menubar=doc?.getElementById?.('oddballz-menubar');
  // What can lie over the stage: a captured finger's target stays the canvas, so its place is looked up under these.
  const touchOverlays=[...dialogs,...['odd-photo-dialog','odd-postcard-dialog','oddballz-toy-dialog','oddballz-welcome-dialog'].map(id=>doc?.getElementById?.(id)).filter(Boolean)];
  if(menubar)touchOverlays.push({get open(){return oddballzMenuOpen(menubar);}});
  if(doc?.querySelector)touchOverlays.push({get open(){return Boolean(doc.querySelector('[data-browser-options], [data-jukebox], [data-help-viewer][data-help-open="true"]'));}});
  // The browser can move or scale the playpen underneath a stationary hand.
  // Recheck at layout changes and button messages, without creating button edges.
  const sampleLayout=()=>{
   const point=touchPoint??mouse;
   if(!point)return;
   const box=canvas.getBoundingClientRect(),stage=playpen.world.stage;
   if(point.left===box.left&&point.top===box.top&&point.pixelWidth===(box.width||1)/stage.width&&point.pixelHeight===(box.height||1)/stage.height)return;
   const next=at(point.clientX,point.clientY,box);
   let {x,y}=next;
   if(point===mouse&&(p.x!==point.x||p.y!==point.y)){
    // A swat warped the native hand. Preserve its displayed hotspot across layout
    // changes until the browser reports a physical mouse movement.
    const clientX=point.left+Math.floor(p.x*point.pixelWidth);
    const clientY=point.top+Math.floor(p.y*point.pixelHeight);
    x=Math.floor((clientX-next.left)/next.pixelWidth);y=Math.floor((clientY-next.top)/next.pixelHeight);
   }
   if(point===mouse)mouse=next;else touchPoint=next;
   p.moveTo(x,y);canvas.dataset.pointer=`${x},${y}`;onPhysicalMove?.();
  };
  // WM_MOVE has no page event. Compare the browser window's reported desktop
  // origin at mouse events and timer samples. Resize, scroll and touch alone
  // provide no evidence that the desktop window moved.
  const sampleWindowMove=(refresh=true)=>{
   // GetCursorPos/ScreenToClient uses the current origin each game update.
   // Reflow can move the canvas without a resize, scroll, or WM_MOVE equivalent.
   if(!screenMouse){if(refresh&&p.active)sampleLayout();return;}
   const sx=win?.screenX,sy=win?.screenY;
   if(!Number.isFinite(sx)||!Number.isFinite(sy)){screenMouse=null;if(refresh&&p.active)sampleLayout();return;}
   const dx=sx-screenMouse.sx,dy=sy-screenMouse.sy;
   if(!dx&&!dy){if(refresh&&p.active)sampleLayout();return;}
   p.windowMoved=true;
   if(!refresh)return; // the mouse event supplies its new client point
   screenMouse.sx=sx;screenMouse.sy=sy;
   screenMouse.clientX-=dx;screenMouse.clientY-=dy;
   const point=at(screenMouse.clientX,screenMouse.clientY),{x,y}=point;
   p.moveTo(x,y);canvas.dataset.pointer=`${x},${y}`;
   if(mouse)mouse=point;
   onPhysicalMove?.();
  };
  const removers=signal?[]:null;
  const on=(target,type,listener,capture=false)=>{
   if(!target?.addEventListener)return;
   target.addEventListener(type,listener,capture);
   if(removers&&target.removeEventListener)removers.push(()=>target.removeEventListener(type,listener,capture));
  };
  const listen=()=>{
   const touches=new Map();let lastTap=null,touchDouble=false,rightTap=null,coveredAnchor=null,touchStart=null;
   const move=(e,point=at(e.clientX,e.clientY))=>{p.shift=!!e.shiftKey;p.moveTo(point.x,point.y);canvas.dataset.pointer=`${p.x},${p.y}`;
    if(e.pointerType==='touch'){touchPoint=point;mouse=null;}else{
     mouse=point;touchPoint=null;rightTap=null;
     // A hardware hover has no button edge. Keep a completed egg tap awaiting its first sample.
     if(!(e.type==='mousemove'&&!p.left&&p.touchEggOrigin&&(p.touchReleasePoint||p.mouseAfterTouchLift)))p.unsampledTouchPress=false;
     p.touchRightTap=null;
     // The finger may have lifted a held egg since the last native sample.
     // Release at that point before delivering the new mouse position or press.
     p.mouseAfterTouchLift??=p.touchReleasePoint;p.touchReleasePoint=null;
    }
    if(mouse)sampleWindowMove(false);
    screenMouse=mouse&&Number.isFinite(win?.screenX)&&Number.isFinite(win?.screenY)?
     {clientX:e.clientX,clientY:e.clientY,sx:win.screenX,sy:win.screenY}:null;
    onPhysicalMove?.();};
   const buttonPoint=e=>{p.shift=!!e.shiftKey;if(!mouse||e.clientX!==mouse.clientX||e.clientY!==mouse.clientY)move(e);else sampleLayout();};
   let mouseButtons=0,suspendedButtons=0,penGrip=null;
   const reconcileMouseButtons=e=>{
    if(!mouseButtons||!Number.isInteger(e.buttons))return;
    // Any hardware mouse report can be the first evidence of a release
    // outside the window, including a different button's up over a dialog.
    if((mouseButtons&1)&&!(e.buttons&1))p.leftUp();
    if((mouseButtons&2)&&!(e.buttons&2))p.rightUp();
    mouseButtons&=e.buttons;suspendedButtons&=e.buttons;
    if(!mouseButtons)penGrip=null;
    if(!suspendedButtons||!p.active||overControl(e.target))return;
    if(suspendedButtons&1)p.leftDown();
    if(suspendedButtons&2)p.rightDown();
    suspendedButtons=0;
   };
   on(canvas,'mousedown',e=>{
    if(touches.size||e.sourceCapabilities?.firesTouchEvents){e.preventDefault();return;}
    buttonPoint(e);
    // A physical click interrupts the two consecutive contacts needed for a touch double-tap.
    if(e.button===0||e.button===2){lastTap=null;rightTap=null;}
    suspendedButtons&=~(e.button===0?1:e.button===2?2:0);
    reconcileMouseButtons(e);
    const second=e.detail>1&&e.detail%2===0;
    if(e.button===0){
     if(second){touchDouble=false;p.leftDoubleClick();}
     else{mouseButtons|=1;p.leftDown();}
    }else if(e.button===2){
     // A neutral touch can release alongside the new right press. A held
     // object must first drop at the completed finger gesture's location.
     if(!playpen.world.held)p.mouseAfterTouchLift=null;
     if(second){touchDouble=false;p.rightDoubleClick();}
     else{mouseButtons|=2;p.rightDown();}
    }
    e.preventDefault();
   });
   on(win??doc,'mouseup',e=>{
    if(touches.size||e.sourceCapabilities?.firesTouchEvents)return;
    const bit=e.button===0?1:e.button===2?2:0;
    reconcileMouseButtons(e);
    // The native button-up releases the captured press. A dialog can open
    // between those messages and owns the coordinates of a release over it.
    if(overControl(e.target)){if(!(mouseButtons&bit))return;}
    else buttonPoint(e);
    mouseButtons&=~bit;suspendedButtons&=~bit;
    if(!mouseButtons)penGrip=null;
    if(e.button===0)p.leftUp();else if(e.button===2)p.rightUp();
   });
   on(win??doc,'mousemove',e=>{
    if(touches.size||e.sourceCapabilities?.firesTouchEvents)return;
    reconcileMouseButtons(e);
    if(!overControl(e.target))move(e);
   });
   // A mouse or primary pen can lose its compatibility-mouse grip without mouseup.
   on(win??doc,'pointercancel',e=>{
    if(penGrip===null?e.pointerType==='mouse':e.pointerType==='pen'&&e.pointerId===penGrip){
     reconcileMouseButtons({buttons:0});penGrip=null;
    }
   });
   on(canvas,'contextmenu',e=>e.preventDefault());
   // Port addition: the wheel turns the Flavorizer's open colour list, a row a notch, as its
   // arrows do. The notches wait for the next update (flavor-picker.js), like every other input of the hand.
   on(canvas,'wheel',e=>{
    const world=playpen.world,picker=world.flavorPicker;
    if(!e.deltaY||e.ctrlKey||touches.size||!picker?.field7f7b)return;
    const point=at(e.clientX,e.clientY),r=picker.popupBounds;
    if(point.x<r.left||point.x>r.right||point.y<r.top||point.y>r.bottom)return;
    move(e,point);world.flavorWheel=(world.flavorWheel|0)+Math.sign(e.deltaY);
    e.preventDefault();
   });
   const tapDistance=e=>Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y);
   // Pointer capture keeps e.target on the canvas even over a visible control.
   // Keep ownership so the button still releases at its last playpen point.
   function overTouchControl(e,point=at(e.clientX,e.clientY)){
    const {width,height}=playpen.world.stage;
    if(point.x>=0&&point.x<width&&point.y>=0&&point.y<height&&!touchOverlays.some(isOpen))return false;
    return overControl(doc?.elementFromPoint?.(e.clientX,e.clientY));
   }
   function checkRightTapMovement(e){
    if(!rightTap)return;
    const origin=e.pointerId===rightTap.finger?rightTap:rightTap.anchor;
    if(Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>TAP_SLOP||
       (e.pointerId===rightTap.finger&&overTouchControl(e)))rightTap=null;
   }
   const moveTouch=e=>{
    const point=at(e.clientX,e.clientY);
    if(overTouchControl(e,point)){coveredAnchor=point;lastTap=null;rightTap=null;return;}
    coveredAnchor=null;
    if(lastTap&&tapDistance(e)>TAP_SLOP)lastTap=null;
    move(e,point);
    if(p.unsampledTouchPress&&!p.touchEggOrigin&&eggPress())p.touchEggOrigin=touchStart;
   };
   const eggPress=()=>{
    const world=playpen.world,{crate,place,shelf,held}=world;
    if(held)return null;
    if(crate&&shelf&&oddballzOnCrate(crate,place,p.x,p.y,shelf))return touchPoint;
    // Keep the press position when a finger crosses a loose egg's pickup rectangle before the first sample.
    return oddballzUnits(world).some(({egg})=>egg?.takeable&&egg.holder===null&&oddballzEggLeftHit(egg,p.x,p.y))?touchPoint:null;
   };
   on(canvas,'pointerdown',e=>{
    if(e.pointerType==='pen'||e.pointerType==='mouse'){
     if(!touches.size&&!(mouseButtons&~suspendedButtons)&&e.isPrimary!==false)
      penGrip=e.pointerType==='pen'?e.pointerId:null;
     return;
    }
    if(e.pointerType!=='touch')return;
    e.preventDefault();
    // Mouse and fingers share the game's single hand. Keep its first live drag.
    if(mouseButtons&~suspendedButtons)return;
    mouseButtons=0;suspendedButtons=0;penGrip=null;
    // The first finger positions the hand and the second holds its right button.
    if(touches.size>=2){rightTap=null;return;}
    if(touches.size===1){
     // The secondary finger acts at the first finger's physical location.
     // Its last published stage point can be behind an open menu or article.
     const anchor=coveredAnchor??touchPoint,point=at(anchor.clientX,anchor.clientY);
     if(overTouchControl(anchor,point)){lastTap=null;rightTap=null;return;}
     if(coveredAnchor){move(e,point);coveredAnchor=null;}
     else sampleLayout();
    }
    canvas.setPointerCapture?.(e.pointerId);touches.set(e.pointerId,e.timeStamp);
    if(touches.size===1){
     // preventDefault suppresses the compatibility mousedown that focuses the
     // stage for a mouse. Give an accepted first touch the same keyboard target.
     canvas.focus?.({preventScroll:true});
     coveredAnchor=null;
     if(touchDouble)p.rightDouble=0;
     move(e);
     touchStart=touchPoint;
     const liftArmed=canvas.closest?.('[data-touch-mode]')?.getAttribute?.('data-touch-mode')==='lift'||
      doc?.getElementById?.('oddballz-window')?.getAttribute?.('data-touch-mode')==='lift';
     if(liftArmed){
      lastTap=null;p.leftDouble=0;
      rightTap=touchPoint&&{time:e.timeStamp,clientX:e.clientX,clientY:e.clientY,finger:e.pointerId,anchor:touchPoint};
      p.rightDown(true);
     }else{
      const elapsed=lastTap?e.timeStamp-lastTap.time:Infinity;
      if(elapsed>=0&&elapsed<ODDBALLZ_DOUBLE_TAP_MS&&tapDistance(e)<=TAP_REPEAT){touchDouble=true;p.leftDoubleClick();lastTap=null;}
      else{
       p.leftDown(true,eggPress());const tap=lastTap={time:e.timeStamp,x:e.clientX,y:e.clientY},id=e.pointerId;
       // The same tap record still standing means: this finger, not moved past TAP_SLOP, not over a control, not
       // cancelled, no second finger and no mouse press since. The game must have sampled the press (the claim is its).
       // Check again at the deadline in case a control opened over the still finger.
       win?.setTimeout?.(()=>{
        if(lastTap!==tap||touches.size!==1||!touches.has(id)||!p.active||!p.left||p.right||p.unsampledTouchPress||
           !touchPoint||overTouchControl(touchPoint))return;
        sampleLayout();
        if(!oddballzTouchHoldLifts(playpen.world,p.x,p.y))return;
        lastTap=null;p.leftUp();p.rightDown(true);
       },ODDBALLZ_TOUCH_HOLD_MS);
      }
     }
    }else{
     lastTap=null;p.leftDouble=0;p.leftUp();
     const elapsed=rightTap?e.timeStamp-rightTap.time:Infinity;
     if(elapsed>=0&&elapsed<ODDBALLZ_DOUBLE_TAP_MS&&Math.hypot(e.clientX-rightTap.clientX,e.clientY-rightTap.clientY)<=TAP_REPEAT){
      rightTap=null;touchDouble=true;p.rightDoubleClick(touchPoint);
     }else{
      rightTap=touchPoint&&{time:e.timeStamp,clientX:e.clientX,clientY:e.clientY,finger:e.pointerId,anchor:touchPoint};
      p.rightDown(!!playpen.world.held);
     }
    }
   });
   on(canvas,'pointermove',e=>{
    if(e.pointerType!=='touch'||!touches.has(e.pointerId))return;
    checkRightTapMovement(e);
    if(touches.keys().next().value===e.pointerId)moveTouch(e);
   });
   const release=id=>{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture?.(id);};
   const rememberRightLift=point=>{
    if(p.right&&playpen.world.held&&!p.touchRightLift&&point){
     const creature=oddballzUnits(playpen.world).some(({cat})=>cat?.held===1);
     p.touchRightLift={x:point.x,y:point.y,creature};
    }
   };
   // Forget ownership before release: releasing a capture can dispatch lostpointercapture immediately.
   const clearTouches=(completeTap=false,completedRight=null)=>{const ids=[...touches.keys()];touches.clear();touchPoint=null;p.leftUp(completeTap);p.rightUp(completedRight);for(const id of ids)release(id);};
   const lift=e=>{if(e.pointerType!=='touch'||!touches.has(e.pointerId))return;const first=touches.keys().next().value===e.pointerId,cancelled=e.type!=='pointerup';
    if(cancelled){rememberRightLift(p);p.cancelTouch();lastTap=null;rightTap=null;p.leftDouble=0;p.rightDouble=0;}
    else checkRightTapMovement(e);
    if(first){
     let completedRight=!cancelled&&touches.size===1?p.touchRightTap:null;
     if(!cancelled){
      moveTouch(e);
      // Either finger, or a one-shot Lift press, can end a short right-tap between shell samples.
      if(rightTap&&(touches.size===2||rightTap.finger===e.pointerId)&&!coveredAnchor&&e.timeStamp-rightTap.time<ODDBALLZ_DOUBLE_TAP_MS)
       completedRight=touchPoint;
      rememberRightLift(touchPoint);
      if(touches.size===1&&p.left)p.touchReleasePoint??=touchPoint;
     }
     rightTap=null;
     clearTouches(!cancelled&&lastTap!==null&&e.timeStamp-lastTap.time<ODDBALLZ_DOUBLE_TAP_MS,completedRight);
    }
    else{
     touches.delete(e.pointerId);
     if(touches.size===1){
      if(!cancelled){
       sampleLayout();
       rememberRightLift(touchPoint);
      }
      const quickTap=!cancelled&&rightTap?.finger===e.pointerId&&e.timeStamp-rightTap.time<ODDBALLZ_DOUBLE_TAP_MS;
      p.rightUp(quickTap?touchPoint:null);
     }
     release(e.pointerId);
    }};
   on(canvas,'pointerup',lift);on(canvas,'pointercancel',lift);on(canvas,'lostpointercapture',lift);
   const forgetMouse=()=>{mouse=null;onPhysicalMove?.();};
   if(onPhysicalMove)on(canvas,'mouseleave',e=>{if(touches.size)return;if(!overControl(e.relatedTarget))move(e);forgetMouse();});
   const cancelTouchGesture=()=>{
    if(touches.size)rememberRightLift(p);
    if(touches.size||p.touchReleasePoint)p.cancelTouch();
    lastTap=null;rightTap=null;p.unsampledTouchPress=false;p.touchRightTap=null;
    if(touches.size||touchDouble){p.leftDouble=0;p.rightDouble=0;}
    touchDouble=false;
    if(touches.size)clearTouches();
   };
   // A secondary lift can return the creature while the first finger is
   // still captured. Give the dialog that takes the keyboard its touch before accepting any further coordinates.
   for(const dialog of dialogs)on(dialog,'focusin',()=>{
    mouseButtons&=~suspendedButtons;suspendedButtons=0;cancelTouchGesture();
   });
   const cancelPageGesture=()=>{
    cancelTouchGesture();
    // Keyboard focus can return before any mouse report. Resume a stage-owned
    // button only after the browser confirms it is still physically down.
    suspendedButtons=mouseButtons;p.leftUp();p.rightUp();
    p.leftDouble=0;p.rightDouble=0;p.shift=false;
    screenMouse=null;forgetMouse();
   };
   cancelViewGesture=cancelPageGesture;
   // The pointer is active while the browser window has the focus and the page is shown: the hand's word alone (the
   // held buttons, the pending double clicks and the touch are let go when the focus is lost, the cursor is not
   // changed meanwhile, and a button is taken up again only by a mouse report after the focus is back). It no longer
   // decides whether the game sounds or runs: the sound's word +214 is shelf-sound.js's (set while the page is open)
   // and a hidden page's updates are the background ticker's (mountOddballzPlaypen). A dialog of the page having the
   // keyboard leaves the pointer active: the document still has the focus.
   on(win,'pagehide',()=>{p.active=false;cancelPageGesture();mouseButtons=0;suspendedButtons=0;penGrip=null;});
   const syncActive=()=>{p.active=doc?.visibilityState!=='hidden'&&(doc?.hasFocus?.()??true);};
   on(doc,'visibilitychange',()=>{
    syncActive();
    if(doc.visibilityState==='hidden')cancelPageGesture();
   });
   syncActive();
   on(win,'pageshow',e=>{if(e.persisted)syncActive();});
   for(const type of ['keydown','keyup'])on(win,type,e=>{p.shift=!!e.shiftKey;});
   on(win,'blur',()=>{p.active=false;cancelPageGesture();});on(win,'focus',()=>{p.active=doc?.visibilityState!=='hidden';});
   signal?.addEventListener('abort',()=>{
    for(const remove of removers)remove();
    removers.length=0;
    mouse=null;screenMouse=null;touchPoint=null;p.active=false;
    cancelTouchGesture();p.leftUp();p.rightUp();p.leftDouble=0;p.rightDouble=0;p.shift=false;
   },{once:true});
  };
  if(!signal?.aborted)listen();
  if(!signal?.aborted)on(win,'scroll',sampleLayout,true);
  const displaced=()=>!!mouse&&p.active&&(p.x!==mouse.x||p.y!==mouse.y)&&mouse.x>=0&&mouse.y>=0&&mouse.x<playpen.world.stage.width&&mouse.y<playpen.world.stage.height;
  displaced.sampleWindowMove=sampleWindowMove;displaced.sampleLayout=sampleLayout;displaced.cancelGesture=()=>cancelViewGesture();return displaced;
}
// Keep only the fields of an unfinished save that a later write does not replace.
// New egg registration writes slider row 137 in each of its named slots.
function remainingCreatureProfile(previous,next,replacesVisitDate=false){
 function replacesRow(tray,slot,id){
  return (tray===next.tray&&slot===next.slot&&
   ((replacesVisitDate&&id>=55&&id<=57)||next.values?.some(([key])=>key===id)))||
   (id===137&&next.newEggSlots?.some(egg=>egg.tray===tray&&egg.slot===slot));
 }
 const {tray,slot}=previous;
 const values=previous.values?.filter(([id])=>!replacesRow(tray,slot,id));
 const newEggSlots=previous.newEggSlots?.filter(egg=>!replacesRow(egg.tray,egg.slot,137));
 const brain=previous.brain!=null&&(next.brain==null||previous.code!==next.code);
 const paint=previous.paint!=null&&(next.paint==null||previous.paintStem!==next.paintStem);
 if(!values?.length&&!newEggSlots?.length&&!brain&&!paint)return null;
 return {tray,slot,values,newEggSlots,...(brain&&{code:previous.code,brain:previous.brain}),
  ...(paint&&{paintStem:previous.paintStem,paint:previous.paint})};
}
// localFiles: the player's own files (local-files-runtime.js), {open, later}: open(options) answers the File Manager
// store on the page's IndexedDB; later(work), when given, runs the background move of the songs an older build kept.
export async function bindOddballzCreatureProfiles(scene,{win,doc=win?.document,openStorage=openOddballzStorage,onFailure,checkpoint,
 localFiles={open:options=>openOddballzLocalFilesStore({indexedDB:win?.indexedDB??null,...options})}}){
 let storage,retired=false,suspended=false,resumes=0;
 // While the page is being hidden or left, a write must put its rows itself and commit at once (storage.js
 // writeCreatureProfile, immediate): a page that is torn down runs no later task, so a row put from a read's
 // answer never reached storage and the visit's age was lost.
 // The game keeps running in a hidden page (mountOddballzPlaypen's background ticker), and a hidden page may be
 // discarded without another event: every write made while it is hidden (suspended) is immediate as well, and the
 // ticker asks for the leave-time checkpoint again now and then (checkpointHidden), never at every update.
 let leaving=false;
 const unfinished=new Set();
 // One checkpoint is one IndexedDB transaction (storage.js together), so a browser that closes or a write that fails
 // part way leaves the stored visit whole: every creature's rows and the option rows of the checkpoint, or none of
 // them. While work runs (the page's checkpoint, and the unfinished saves tried again with it) each creature's save
 // is held (batch) and the option rows are issued as they are asked for; when it returns the held saves are issued
 // together, in the same task. A storage without together (a stand-in) gets a transaction a write, as before.
 let batch=null;
 function together(work){
  const mine=batch=[];
  mine.optionWrites=[];
  mine.done=new Promise(resolve=>{mine.settle=resolve;});
  const collect=()=>{
   try{work();}
   finally{
    batch=null;
    // A held save that a later one of the same checkpoint replaced whole is no longer among the unfinished.
    const held=mine.filter(entry=>unfinished.has(entry));
    mine.settle(held.length?submit(held,mine):undefined);
   }
  };
  if(storage.together)storage.together(collect,{immediate:leaving||suspended});else collect();
  return mine;
 }
 // A save that failed is said to the player; the writes of one checkpoint (group) that fail say it once.
 function saveFailed(error,group){
  if(group){if(group.said)return;group.said=true;group.failure=error;}
  onFailure('oddballz.profileSaveFailed',error);
 }
 function retire(){
  retired=true;unfinished.clear();storage?.close();storage=null;
  win?.removeEventListener?.('pagehide',hide);
  win?.removeEventListener?.('pageshow',resume);
  doc?.removeEventListener?.('visibilitychange',visibilityChanged);
 }
 function suspend(){
  if(retired||!scene.writeCreatureProfile||!storage)return;
  leaving=true;
  try{
   together(()=>{
    if(!suspended){checkpoint({continuing:true});suspended=true;}
    retryFailed();
   });
  }
  catch(error){onFailure('oddballz.profileSaveFailed',error);}
  finally{leaving=false;}
 }
 function checkpointHidden(){
  if(!suspended||retired||!scene.writeCreatureProfile||!storage)return;
  leaving=true;
  try{together(()=>checkpoint({continuing:true}));}
  catch(error){onFailure('oddballz.profileSaveFailed',error);}
  finally{leaving=false;}
 }
 retire.checkpointHidden=checkpointHidden;
 // Back Up and Restore (backup-page.js). checkpointNow: what is in play is saved as a hidden page saves it, while the
 // game goes on, so a backup holds the eggs as they are. finish: the visit's last save, as a page that leaves makes
 // it; after it this playpen writes nothing more (a restore replaces the saved rows, then the page is loaded again).
 retire.checkpointNow=()=>{
  if(retired||!scene.writeCreatureProfile||!storage)return;
  try{together(()=>checkpoint({continuing:true}));}
  catch(error){onFailure('oddballz.profileSaveFailed',error);}
 };
 retire.finish=(drain=false)=>drain?finishDesktop():hide({persisted:false});
 async function finishDesktop(){
  if(retired||!storage||!scene.writeCreatureProfile)return false;
  // Saving can fail while the window remains open. Snapshot the live Brain and coat
  // as for a continuing visit; the player can keep playing or retry the close.
  const group=together(()=>{checkpoint({continuing:true});retryFailed();});
  await Promise.all([group.done,...group.optionWrites]);
  await storage.readVersion();
  if(group.failure)throw group.failure;
  const failed=[...unfinished].find(entry=>entry.failed);
  if(failed)throw failed.error;
  retire();
  return true;
 }
 function resume(){
  if(!suspended||retired)return;
  suspended=false;resumes++;
  retryFailed();
 }
 function visibilityChanged(){
  if(doc.visibilityState==='hidden')suspend();else resume();
 }
 function hide(event){
  if(event.persisted===true){suspend();return;}
  if(event.persisted!==false||retired)return;
  leaving=true;
  try{if(storage&&scene.writeCreatureProfile)together(()=>{checkpoint();retryFailed();});}
  catch(error){onFailure('oddballz.profileSaveFailed',error);}
  finally{leaving=false;retire();}
 }
 win?.addEventListener?.('pagehide',hide);
 win?.addEventListener?.('pageshow',resume);
 doc?.addEventListener?.('visibilitychange',visibilityChanged);
 // entries: the saves written together. Several are issued in one task, so that storage.js together carries them in
 // one transaction: they are stored or fail as one, and the failure is said once. A save refused before the
 // transaction (a slot row that cannot be read) fails alone, and each save is marked by its own end. group: the
 // checkpoint they belong to (together), when they do.
 async function submit(entries,group){
  for(const entry of entries){entry.startedAtResume=resumes;entry.failed=false;}
  const immediate=leaving||suspended;
  let failed=false,failure;
  if(entries.length===1){
   const [entry]=entries;
   try{await storage.writeCreatureProfile(entry.delta,{immediate});unfinished.delete(entry);return;}
   catch(error){entry.failed=failed=true;entry.error=failure=error;}
  }else{
   const save=()=>Promise.allSettled(entries.map(async entry=>storage.writeCreatureProfile(entry.delta,{immediate})));
   const ends=await(storage.together?storage.together(save,{immediate}):save());
   ends.forEach((end,i)=>{
    if(end.status==='fulfilled')unfinished.delete(entries[i]);
    else{entries[i].failed=true;entries[i].error=end.reason;if(!failed){failed=true;failure=end.reason;}}
   });
  }
  if(!failed)return;
  saveFailed(failure,group);
  // The failed transaction may be delivered after pageshow. Give that
  // resume its retry, using only fields still owned by these writes.
  return retryAfterResume(entries);
 }
 function retryAfterResume(entries){
  if(suspended)return;
  const due=entries.filter(entry=>entry.startedAtResume!==resumes&&entry.failed&&!entry.imports&&unfinished.has(entry));
  if(due.length)return submit(due);
 }
 function retryFailed(){
  // Begin transactions before pagehide closes the IndexedDB connection.
  const failed=[...unfinished].filter(entry=>entry.failed&&!entry.imports);
  if(!failed.length)return;
  if(batch)batch.push(...failed);else submit(failed);
 }
 try{
  const connection=await openStorage({onVersionChange(){
   // IndexedDB has closed this connection for an upgrade or deletion.
   storage=null;retire();onFailure('oddballz.profilesUnavailable');
  }});
  if(retired){connection.close();return retire;}
  storage=connection;
  const profiles=await storage.readCreatureProfiles();
  if(retired)return retire;
  scene.creatureProfiles=profiles;
  if(storage.rememberCreatureDefaults)scene.rememberCreatureDefaults=defaults=>{
   if(!retired)storage.rememberCreatureDefaults(defaults);
  };
  const unreadableExclusions=[];
  if(scene.popBoxTunes){
   // The player's own songs: the Local Files store's, then those an older build left in this database's own row
   // (profiles.popBoxFiles), which the runtime moves to the store in the background, one verified song at a time.
   const old=profiles.popBoxFiles?{files:profiles.popBoxFiles,...(storage.takePopBoxImport&&{take:(filename,size)=>{
    if(retired||!storage)throw Error('Oddballz storage is closed.');
    return storage.takePopBoxImport(filename,size);
   }})}:null;
   const songs=await bindOddballzLocalSongs(scene,{...localFiles,old,onFailure,stopped:()=>retired});
   if(retired||!songs)return retire;
   for(const key of songs.unreadable)if(profiles.excludedPopBoxTunes?.includes(key))unreadableExclusions.push(key);
  }
  scene.writePopBoxSelection=(names,changes)=>{
   if(retired)throw Error('Saving songs is unavailable in this browser.');
   // Keep the saved selections for songs the player cannot edit this session.
   return storage.writePopBoxSelection([...names,...unreadableExclusions],changes);
  };
  // The profile map also holds uncommitted edits displayed by this playpen.
  let savedBackground=profiles.toyOptions?.get(46);
  scene.writeToyOptions=async(changes,retryOrGuard=false)=>{
   if(retired)return false;
   const group=batch;
   let settled;
   if(group)group.optionWrites.push(new Promise(resolve=>{settled=resolve;}));
   try{
    const guard=retryOrGuard===true?{key:46,expected:savedBackground}:retryOrGuard||undefined;
    const previous=await storage.writeToyOptions(changes,guard,{immediate:leaving||suspended});
    if(changes.has(46)){
     savedBackground=guard?.key===46&&previous?.value!==guard.expected?previous?.value:changes.get(46);
    }
    return true;
   }
   catch(error){saveFailed(error,group);return false;}
   finally{settled?.();}
  };
  scene.canWriteEggInfo=()=>!retired;
  scene.writeEggInfo=async delta=>{
   if(retired)throw Error('Saving Egg Info is unavailable in this browser.');
   return storage.writeEggInfo(delta);
  };
  scene.importEggProfile=async({tray,slot,values,name})=>{
   if(retired)throw Error('Importing an egg profile is unavailable in this browser.');
   const delta={tray,slot,values:[...new Map(values)],name};
   // Start older retries before opening the import transaction. A checkpoint
   // during import must not queue those old rows behind the imported values.
   retryFailed();
   const older=[...unfinished];
   for(const entry of older)entry.imports=(entry.imports??0)+1;
   try{
    const receipt=await storage.importEggProfile(delta);
    const prefix=tray+'/'+slot;
    for(const entry of older)if(unfinished.has(entry)){
     entry.delta=remainingCreatureProfile(entry.delta,delta,Boolean(receipt?.visitDate));
     if(!entry.delta)unfinished.delete(entry);
    }
    for(const [id,value] of delta.values)profiles.integers.set(prefix+'/'+id,value);
    if(receipt?.visitDate){
     // Match the date checked inside the transaction, including absent words.
     for(const id of [55,56,57])profiles.integers.delete(prefix+'/'+id);
     for(const [id,value] of receipt.visitDate)profiles.integers.set(prefix+'/'+id,value);
    }
    if(name!==undefined)(profiles.eggNames??=new Map()).set(prefix,name);
   }finally{
    for(const entry of older)entry.imports--;
    // A pageshow during import may have been unable to retry these writes.
    // A successful import has already removed its rows from the pending deltas.
    retryAfterResume(older);
   }
  };
  scene.writeCreatureProfile=async delta=>{
   if(retired)return;
   for(const entry of unfinished){
    entry.delta=remainingCreatureProfile(entry.delta,delta);
    if(!entry.delta)unfinished.delete(entry);
   }
   const entry={delta,failed:false};
   unfinished.add(entry);
   // During a checkpoint the save is held for the checkpoint's one transaction (together).
   if(batch){batch.push(entry);return batch.done;}
   return submit([entry]);
  };
  // Port addition (egg-copies.js): the list of egg copies written with the rows of the copy it makes or deletes
  // taken out (change.clear). A save of such a copy that has not finished is given up, so that no retry writes a
  // row back. Answers whether the list was written.
  if(storage.writeEggCopies)scene.writeEggCopies=async change=>{
   if(retired)throw Error('Saving eggs is unavailable in this browser.');
   for(const {tray,slot,key} of change.clear??[])for(const entry of unfinished){
    const {delta}=entry,mine=name=>name===key||name?.startsWith?.(key+'/');
    if(delta.tray===tray&&delta.slot===slot||mine(delta.code)||mine(delta.paintStem))unfinished.delete(entry);
   }
   return storage.writeEggCopies(change);
  };
 }catch(error){
  if(!retired)onFailure('oddballz.profilesUnavailable',error);
  retire();
 }
 return retire;
}
// Decode a stock 32x32 1-bpp Windows .cur resource into an 8-bit RGBA PNG so browsers
// without .cur CSS cursor support (such as WebKit) still display the original hand cursor.
let cursorCrcTable=null;
function cursorPngCrc(buf,start,len){
 if(!cursorCrcTable){
  cursorCrcTable=new Uint32Array(256);
  for(let i=0;i<256;i++){
   let c=i;
   for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
   cursorCrcTable[i]=c>>>0;
  }
 }
 let c=0xffffffff;
 for(let i=start,end=start+len;i<end;i++)c=cursorCrcTable[(c^buf[i])&255]^(c>>>8);
 return (c^0xffffffff)>>>0;
}
export function encodeOddballzCursorPng(bytes){
 if(bytes?.length!==326||bytes[0]!==0||bytes[1]!==0||bytes[2]!==2||bytes[3]!==0||bytes[4]!==1||bytes[5]!==0||
    bytes[6]!==32||bytes[7]!==32||bytes[22]!==40||bytes[34]!==1||bytes[36]!==1)return null;
 const rawLen=32*129,zlibLen=2+5+rawLen+4,total=8+(12+13)+(12+zlibLen)+12;
 const out=new Uint8Array(total),view=new DataView(out.buffer);
 out.set([137,80,78,71,13,10,26,10],0);
 // IHDR (width=32, height=32, 8-bit RGBA)
 view.setUint32(8,13);out.set([73,72,68,82],12);
 view.setUint32(16,32);view.setUint32(20,32);out.set([8,6,0,0,0],24);
 view.setUint32(29,cursorPngCrc(out,12,17));
 // IDAT (single stored DEFLATE block)
 const idat=33;
 view.setUint32(idat,zlibLen);out.set([73,68,65,84,0x78,0x01,0x01],idat+4);
 view.setUint16(idat+11,rawLen,true);view.setUint16(idat+13,(~rawLen)&0xffff,true);
 let at=idat+15,s1=1,s2=0;
 for(let y=0;y<32;y++){
  out[at++]=0;s2=(s2+s1)%65521;
  const rowBase=70+(31-y)*4;
  for(let x=0;x<32;x++){
   const b=rowBase+(x>>3),bit=128>>(x&7);
   const xorBit=(bytes[b]&bit)!==0,andBit=(bytes[b+128]&bit)!==0;
   if(andBit&&xorBit)return null;
   const c=andBit?0:xorBit?255:0,a=andBit?0:255;
   out[at++]=c;s1=(s1+c)%65521;s2=(s2+s1)%65521;
   out[at++]=c;s1=(s1+c)%65521;s2=(s2+s1)%65521;
   out[at++]=c;s1=(s1+c)%65521;s2=(s2+s1)%65521;
   out[at++]=a;s1=(s1+a)%65521;s2=(s2+s1)%65521;
  }
 }
 view.setUint32(at,((s2<<16)|s1)>>>0);at+=4;
 view.setUint32(at,cursorPngCrc(out,idat+4,4+zlibLen));at+=4;
 // IEND
 view.setUint32(at,0);out.set([73,69,78,68],at+4);
 view.setUint32(at+8,cursorPngCrc(out,at+4,4));
 return out;
}
// A cursor resource as the page's cursor: decoded to RGBA PNG at the hotspot it records.
export function oddballzDisplayedCursorId(playpen){
 const hand=playpen?.world?.hand;
 if(playpen?.world?.shell?.active&&hand&&hand.classCursor!==null&&hand.classCursor!==-99&&
    oddballzCursorIdle(hand)&&hand.aim>=0&&hand.shown===hand.aim){
  return ODDBALLZ_CURSOR_RESOURCE+hand.shown;
 }
 return playpen.cursor;
}
function createStageCursor(bytes,URL){
 const hx=bytes[10]|bytes[11]<<8,hy=bytes[12]|bytes[13]<<8;
 const png=encodeOddballzCursorPng(bytes);
 const blob=png?new Blob([png],{type:'image/png'}):new Blob([bytes],{type:'image/x-icon'});
 const url=URL.createObjectURL(blob);
 return {url,style:`url("${url}") ${hx} ${hy}, default`};
}
// A browser cannot warp its system pointer. During a mouse swat, apply the stock
// 32x32 monochrome CUR's AND/XOR planes to the pixels under the displaced hand.
export function createOddballzDisplacedHand(canvas,ImageData){
 let tile,base,left,top,hostCursor,overlay;
 function clear(restore=true){
  if(!base)return;
  if(overlay&&!overlay.hidden)overlay.hidden=true;
  else if(restore&&tile)canvas.getContext('2d').putImageData(base,0,0,left,top,tile.width,tile.height);
  canvas.style.cursor=hostCursor;base=null;
 }
 function draw(image,bytes,p,style){
  if(bytes?.length!==326||bytes[6]!==32||bytes[7]!==32||bytes[36]!==1){clear();return;}
  const box=canvas.getBoundingClientRect(),sx=box.width/image.width,sy=box.height/image.height;
  if(!sx||!sy){clear();return;}
  // A system cursor keeps its CSS-pixel size when the playpen zooms. Use
  // a hand-sized overlay at non-unit scales so single-pixel strokes survive.
  const scaled=sx!==1||sy!==1;
  const originX=Math.floor(p.x*sx)-bytes[10],originY=Math.floor(p.y*sy)-bytes[12];
  left=Math.max(0,originX);top=Math.max(0,originY);
  const width=Math.min(Math.floor(box.width),originX+32)-left,height=Math.min(Math.floor(box.height),originY+32)-top;
  hostCursor=style;base=image;canvas.style.cursor='none';canvas.dataset.pointer=`${p.x},${p.y}`;
  if(overlay&&(!scaled||width<=0||height<=0))overlay.hidden=true;
  if(width<=0||height<=0){tile=null;return;}
  if(tile?.width!==width||tile.height!==height)tile=new ImageData(new Uint8ClampedArray(width*height*4),width,height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const u=left+x-originX,v=top+y-originY,byte=70+(31-v)*4+(u>>3),bit=128>>(u&7);
   const andMask=bytes[byte+128]&bit?255:0,xorMask=bytes[byte]&bit?255:0;
   const stageX=Math.floor((left+x+.5)/sx),stageY=Math.floor((top+y+.5)/sy);
   const src=(stageY*image.width+stageX)*4,dst=(y*width+x)*4;
   for(let channel=0;channel<3;channel++)tile.data[dst+channel]=(image.data[src+channel]&andMask)^xorMask;
   tile.data[dst+3]=255;
  }
  if(scaled){
   if(!overlay){
    overlay=canvas.ownerDocument.createElement('canvas');overlay.setAttribute('aria-hidden','true');
    overlay.style.pointerEvents='none';canvas.after(overlay);
   }
   if(overlay.width!==width)overlay.width=width;
   if(overlay.height!==height)overlay.height=height;
   overlay.style.left=((parseFloat(canvas.style.left)||0)+left)+'px';
   overlay.style.top=((parseFloat(canvas.style.top)||0)+top)+'px';
   overlay.getContext('2d').putImageData(tile,0,0);overlay.hidden=false;
  }else canvas.getContext('2d').putImageData(tile,left,top);
 }
 return {draw,clear};
}
// Retail IDOK is the default button even when focus is on a checkbox or slider.
function submitOptionOnEnter(event,form){
 if(event.key!=='Enter'||event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.shiftKey||event.metaKey)return;
 event.preventDefault();
 if(!event.repeat)form.requestSubmit();
}

export function bindOddballzAbout(doc,t,loadCredits){
  const node=id=>doc.getElementById('oddballz-about'+id);
  const credits=node('-credits');
  if(!credits)return null;
  credits.setAttribute?.('aria-label',t('oddballz.about.credits'));
  return bindRetailTextDialog(doc,t,node,'about',loadCredits,lines=>{credits.textContent=lines.join('\n');credits.scrollTop=0;});
}

export function bindOddballzOrder(doc,t,loadOrder){
 const node=id=>doc.getElementById('oddballz-order'+id);
 return bindRetailTextDialog(doc,t,node,'order',loadOrder,data=>{
  node('-title').textContent=data.caption;node('-ok').textContent=data.ok;
  node('-text').replaceChildren(...data.paragraphs.map(text=>{const p=doc.createElement('p');p.textContent=text;return p;}));
 });
}

// Command 101 → 11b8:1dea mode 2. The dialog procedure returns a control ID
// to the page loop; command 2005 instead opens one nested dialog (11b8:2365).
export function bindOddballzStartupScreens(doc,t,loadBook,policy,urls=globalThis.URL){
 const node=id=>doc.getElementById('oddballz-startup'+id);
 const menu=node(''),dialog=node('-dialog'),title=node('-title'),body=node('-body'),status=node('-status');
 if(!menu||!dialog)return;
 policy.apply(menu,'menu.help.startup_screens');
 if(menu.hidden)return;
 syncOddballzMenubar(doc);
 if(menu.disabled)return;
 const next=node('-next'),prev=node('-prev'),done=node('-done'),help=node('-help'),order=node('-order');
 const buttons=[next,prev,done,help,order],menuOrder='menu.help.how_to_order',introOrder='intro.how_to_order';
 const allowOrder=policy.allowed(menuOrder)&&policy.allowed(introOrder);
 let book=null,index=0,nested=false,ticket=0,busy=false,failed=false,images=[];
 const clear=()=>{body.replaceChildren();delete body.dataset.page;for(const url of images)urls.revokeObjectURL(url);images=[];};
 async function showPage(focus=null){
  const current=++ticket;busy=true;failed=false;clear();
  title.textContent=t('oddballz.startup.title');status.textContent=t('oddballz.startup.loading');
  for(const b of buttons)b.hidden=b!==done;
  done.textContent=t('oddballz.startup.done');done.focus();
  try{
   const loaded=book??await loadBook();
   if(current!==ticket||!dialog.open)return;
   book=loaded;
   const id=nested?2005:book.pages[index],{template,pictures}=await book.page(id);
   if(current!==ticket||!dialog.open)return;
   title.textContent=template.caption;status.textContent='';body.dataset.page=id;
   const groups=new Map();
   function group(name){
    if(!groups.has(name)){const div=doc.createElement('div');div.className='startup-'+name;groups.set(name,div);body.append(div);}
    return groups.get(name);
   }
   const art=template.controls.find(c=>pictures.has(c.id));
   const statics=template.controls.filter(c=>c.class==='Static'&&c.text).sort((a,b)=>a.y-b.y||a.x-b.x);
   for(const c of statics){
    let region='full';
    if(id===2001&&c.y<art.y+art.height)region=pictures.has(c.id)?'left':'right';
    if(id===2003)region=pictures.has(c.id)?'middle':c.x<art.x?'left':'right';
    if(id===2004&&c.y>=art.y)region=c.x<template.width/2?'left':'right';
    if(pictures.has(c.id)){
     const img=doc.createElement('img'),url=urls.createObjectURL(new Blob([pictures.get(c.id)],{type:'image/bmp'}));
     images.push(url);img.src=url;img.alt=id===2004?(region==='left'?'Dogz':'Catz'):template.caption;
     group(region).append(img);
    }else{const p=doc.createElement('p');p.textContent=c.text;group(region).append(p);}
   }
   const actions=new Map(template.controls.filter(c=>c.class==='Button').map(c=>[c.id,c.text]));
   for(const [b,n] of [[next,10020],[prev,10011],[done,actions.has(1)?1:10021],[help,10],[order,2005]]){
    b.hidden=!actions.has(n);b.disabled=false;
    if(!b.hidden)b.textContent=n===10021&&actions.get(n)===book.exit?book.done:actions.get(n);
   }
   if(!next.hidden)policy.apply(next,'intro.next');
   if(!prev.hidden)policy.apply(prev,'intro.previous');
   if(!order.hidden){order.hidden=policy.hidden(menuOrder)||policy.hidden(introOrder);order.disabled=!allowOrder;}
   help.hidden=help.hidden||doc.getElementById('oddballz-help-topics').hidden;
   busy=false;dialog.scrollTop=0;
   (focus&&!focus.hidden&&!focus.disabled?focus:!next.hidden&&!next.disabled?next:done).focus();
  }catch{
   if(current===ticket&&dialog.open){busy=false;failed=true;status.textContent=t('oddballz.startup.failed');}
  }
 }
 function advance(){
  if(busy||failed||!book||!policy.allowed('intro.next')||index+1>=book.pages.length||book.pages[index+1]===2005&&!allowOrder){
   dialog.close();return;
  }
  index++;void showPage();
 }
 menu.addEventListener('click',()=>{if(dialog.open||menu.hidden||menu.disabled)return;index=0;nested=false;dialog.show();void showPage();});
 next.addEventListener('click',()=>{if(!busy&&!next.hidden&&!next.disabled)advance();});
 prev.addEventListener('click',()=>{if(!busy&&!prev.hidden&&!prev.disabled&&index>0){index--;void showPage();}});
 done.addEventListener('click',()=>{if(nested){nested=false;void showPage(order);}else dialog.close();});
 order.addEventListener('click',()=>{if(!busy&&!order.hidden&&allowOrder){nested=true;void showPage();}});
 dialog.addEventListener('keydown',event=>{
  if(event.repeat&&['Enter',' ','Escape'].includes(event.key))event.preventDefault();
 });
 dialog.addEventListener('cancel',event=>{event.preventDefault();if(nested){nested=false;void showPage(order);}else advance();});
 dialog.addEventListener('close',()=>{if(!dialog.open){ticket++;clear();focusMenuControl(menu);}});
 return dialog;
}

// How many creatures may be out at once: the deployment's number (the server's ODDBALLZ_MAX_CREATURES, sent with
// its settings at /api/runtime-config). A page whose server does not say, or whose settings cannot be read, takes
// the default. Never rejects.
export async function oddballzMostCreatures(fetch=globalThis.fetch){
 try{
  const {loadUiConfiguration}=await import('../shared/ui-availability.js');
  return (await loadUiConfiguration(fetch)).oddballzMaxCreatures??ODDBALLZ_UNITS_DEFAULT;
 }catch{return ODDBALLZ_UNITS_DEFAULT;}
}

export async function prepareOddballzOrder(doc,bundle,t,fetch){
 const control=doc.getElementById('oddballz-order');
 if(!control||!hasOddballzOrder(bundle))return null;
 // Keep only this optional command hidden while the deployment policy is pending.
 const {loadUiConfiguration,createUiAvailability}=await import('../shared/ui-availability.js');
 const policy=createUiAvailability(await loadUiConfiguration(fetch));
 if(hasOddballzStartupScreens(bundle))bindOddballzStartupScreens(doc,t,()=>loadOddballzStartupScreens(bundle),policy);
 const key='menu.help.how_to_order';
 policy.apply(control,key);
 if(control.hidden)return null;
 if(control.disabled){syncOddballzMenubar(doc);return null;}
 return bindOddballzOrder(doc,t,()=>loadOddballzOrder(bundle));
}

function bindRetailTextDialog(doc,t,node,kind,load,display){
  const menu=node(''),dialog=node('-dialog'),ok=node('-ok'),status=node('-status');
  if(!menu||!dialog||!ok||!status)return null;
  menu.hidden=false;syncOddballzMenubar(doc);
  let content=null,opening=0;
  menu.addEventListener('click',async()=>{
    if(dialog.open)return;
    const current=++opening;
    status.textContent=content===null?t('oddballz.'+kind+'.loading'):'';
    dialog.show();ok.focus();
    if(content!==null){display(content);return;}
    try{
      const data=await load();
      if(!dialog.open||current!==opening)return;
      display(data);content=data;status.textContent='';
    }catch{
      if(dialog.open&&current===opening)status.textContent=t('oddballz.'+kind+'.failed');
    }
  });
  ok.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('cancel',event=>{event.preventDefault();dialog.close();});
  dialog.addEventListener('close',()=>{if(!dialog.open){opening++;focusMenuControl(menu);}});
  return dialog;
}

// The page's menu bar is Petz Reframed's own (shared/browser-application-menu-platform.js: the bar, its headings, the
// drop-down menus, their dismissal and Escape, and at its right end the FPS / TPS readout, the download icon and the full
// screen icon), attached as that game's main window attaches it. Its content is Oddballz's: the rows of the original's
// MENU 1000 that the port has, with their captions, order and separators ([0] is a separator), the port's File additions before Exit and Sound Options
// after General Options, where Petz 5 has it (commands 61600 to 61603, the port's own numbers; their captions are
// their buttons').
// A row both games have is worded and placed as Petz 5's is
// (File Manager... with Picture Gallery... right under it, Cleanup), and a row that opens a dialog ends in three full
// stops. File Manager... (61601: local-files-page.js) is where an egg's profile is added, the row Import Egg Profile...
// once was. Each row's command is a button of the page's
// #oddballz-commands, which is never shown: the row is in its menu while its button is shown (its binder decides), greyed
// while the button is disabled (a deployment's restriction), and choosing the row clicks the button. A heading is on the
// bar while its menu has a row. A separator with a button's name ([0,'',name]) is there while that button is shown.
// Online Options... (61611) follows Toy Options..., the last of the options windows, as Petz 5's ends its group of
// windows, and Report a Bug... (61612) follows Help..., as in Petz 5's Help menu (both: reports-page.js).
// Back Up... and Restore... (61604, 61605: backup-page.js) follow after a separator, as in Petz 5's File menu, and Exit
// ends it after a separator of its own. Exit is in the installed game only: a browser page is closed by its tab, so its
// row and its separator are hidden there, and the Shelf's Quit, which presses the same button, still leaves by Back.
// The port's options on or off, Draw name tags on Oddballz, Backup reminders and Show FPS / TPS overlay, are boxes of
// General Options (bindOddballzGeneralOptions), as in Petz 5, not rows of the Options menu.
// Web (a port addition: MENU 1000 has none), before Help as on Petz 5's bar, is Petz 5's Web menu: its rows
// (BROWSER_WEB_LINKS, Petz 5's commands 20044, 20047 and 20048) are the port's links Reframed, GitHub and Discord, which
// the bar opens itself, in a new tab or, in the installed game, the system browser. They have no command buttons
// ([id, text] without one): they are always there.
// The download icon makes File > Back Up...'s backup in one press (backup-page.js). Oddballz saves by itself (an egg
// put in or taken out, Quit, Exit, the page hidden or closed), so the bar has no save icon.
export const ODDBALLZ_MENU=Object.freeze([
 {text:'&File',rows:[[61601,'&File Manager...','oddballz-local-files'],[61600,'Picture &Gallery...','oddballz-photos-open'],[0,'','oddballz-backup'],[61604,'&Back Up...','oddballz-backup'],[61605,'&Restore...','oddballz-restore'],[0,'','odd-file-exit'],[109,'E&xit','odd-file-exit']]},
 {text:'&Options',rows:[[111,'&General Options...','oddballz-general'],[61603,'&Sound Options...','oddballz-sound'],[112,'&Toy Options...','oddballz-toys'],[61611,'&Online Options...','oddballz-online'],[0],[106,'&Cleanup','oddballz-cleanup'],
  {text:'&Restore Original Colors',group:'odd-restore-colors',rows:[[117,'&Everything','odd-restore-everything'],[0],[113,'&Oddballz','odd-restore-oddball'],[114,'&Grubz','odd-restore-grubz'],[115,'Liqui-&Food','odd-restore-tube'],[116,'&Locopop','odd-restore-lollipop']]}]},
 {text:'&Web',rows:BROWSER_WEB_LINKS.map(({id,text})=>[id,'&'+text])},
 {text:'&Help',rows:[[108,'&Help...','oddballz-help-topics'],[61612,'&Report a Bug...','oddballz-report-bug'],[0],[100,'How To &Order...','oddballz-order'],[101,'&Startup Screens...','oddballz-startup'],[0],[102,'&Get Oddballz Info...','oddballz-get-info'],[107,'&About...','oddballz-about']]}]);
const menuChildren=node=>Array.from(node.children??[]);
const isOddballzMenu=node=>node.getAttribute?.('role')==='menu';
// Whether one of the bar's menus is open (the menu platform keeps an open menu as a child of its bar).
export const oddballzMenuOpen=bar=>menuChildren(bar).some(isOddballzMenu);
// The menu resource the platform reads: every heading, and each menu's rows as its buttons stand now. A row without a
// button (the Web menu's links) is always in its menu.
function createOddballzMenuResources(doc){
 const menus=new Map(),sources=new Map(),letters=new Map(),headings=new Map();
 function add(rows,parent){
  const handle={};
  menus.set(handle,rows.map(row=>{
   const text=Array.isArray(row)?row[1]:row.text;
   if(!text)return row;
   const key=menuControlKey(parent,text);letters.set(key,text[text.indexOf('&')+1].toLowerCase());
   if(Array.isArray(row)){if(row[2]){sources.set(row[0],row[2]);headings.set(row[2],parent.split('.').slice(0,2).join('.'));}return row;}
   return {...row,children:add(row.rows,key)};
  }));
  return handle;
 }
 const root=add(ODDBALLZ_MENU,'menu');
 function menuItems(handle){
  return (menus.get(handle)??[]).flatMap(row=>{
   if(!Array.isArray(row)){
    const group=row.group&&doc.getElementById(row.group);
    return row.group&&(!group||group.hidden)?[]:[{text:row.text,id:0,flags:0,children:row.children}];
   }
   const [id,text,source]=row;
   const button=source?doc.getElementById(source):null;
   if(!id)return source&&(!button||button.hidden)?[]:[{text:'',id:0,flags:0}];
   if(source&&(!button||button.hidden))return [];
   return [{text,id,flags:button?.disabled?1:0,...(id>=61600?{displayText:button.textContent}:{})}];
  });
 }
 return {root,menuItems,letters,headings,source:id=>doc.getElementById(sources.get(id))};
}
const oddballzMenubars=new WeakMap();
// A command's button was shown or hidden after the bar was made: its heading follows.
export function syncOddballzMenubar(doc){oddballzMenubars.get(doc)?.sync();}
// The bar's heading over a command's button (a dialog closing gives it the focus, as the button itself is not shown).
function focusMenuControl(control){
 const heading=oddballzMenubars.get(control.ownerDocument)?.heading(control.id);
 (heading&&!heading.hidden?heading:control).focus();
}
// Draw name tags on Oddballz (name-tags.js; port addition, off by default), one for a page: General Options' box sets
// it (bindOddballzGeneralOptions), and the playpen shows or hides the tag at once (mountOddballzPlaypen).
const oddballzNameTagSettings=new WeakMap();
export function oddballzNameTagsOf(doc,win=globalThis.window??null){
 if(!oddballzNameTagSettings.has(doc))oddballzNameTagSettings.set(doc,createOddballzNameTagsSetting(oddballzPreferenceStorage(win)));
 return oddballzNameTagSettings.get(doc);
}
// General Options and the playpen share the page's game speed.
const oddballzGameSpeeds=new WeakMap();
export function oddballzGameSpeedOf(doc,win=globalThis.window??null){
 if(!oddballzGameSpeeds.has(doc))oddballzGameSpeeds.set(doc,createOddballzGameSpeed(oddballzPreferenceStorage(win)));
 return oddballzGameSpeeds.get(doc);
}
// Show FPS / TPS overlay (shared/browser-rate-overlay.js: Petz 5's setting, off by default, kept in Oddballz's
// preferences), one for a page: General Options' box sets it (bindOddballzGeneralOptions), and the playpen shows or
// hides the readout on the menu bar at once (mountOddballzPlaypen).
const oddballzRateOverlaySettings=new WeakMap();
export function oddballzRateOverlayOf(doc,win=globalThis.window??null){
 if(!oddballzRateOverlaySettings.has(doc))oddballzRateOverlaySettings.set(doc,createBrowserRateOverlaySetting({storage:oddballzPreferenceStorage(win)}));
 return oddballzRateOverlaySettings.get(doc);
}
// Options > General Options > Show FPS / TPS overlay (port addition, Petz 5's readout: shared/browser-rate-overlay.js):
// on the page's menu bar, before its icons, while the box is ticked and the playpen runs (signal: its lifetime), made
// the first time it is shown. counters(): {frames, ticks}, the pictures the playpen put on its canvas and its updates,
// at the game speed's rate. The playpen draws with a 2D canvas alone, so the readout has no GPU note.
export function bindOddballzRateOverlay(doc,t,setting,counters,signal){
 const bar=doc.getElementById('oddballz-menubar');
 if(!bar)return;
 let rates=null;
 const show=()=>{if(setting.enabled)(rates??=createBrowserRateOverlay({container:bar,i18n:{t},counters})).start();else rates?.stop();};
 const unsubscribe=setting.subscribe(show);show();
 signal.addEventListener('abort',()=>{unsubscribe();rates?.stop();},{once:true});
}
// The download icon's catalogue keys: its name, which says whose backup it makes, and Petz 5's busy name.
const ODDBALLZ_BACK_UP_NOW_LABELS=Object.freeze(['oddballz.backup.now','backup.now.busy']);
export function bindOddballzMenubar(doc,t=createBrowserI18n().t,win=globalThis.window??null){
 const bar=doc.getElementById('oddballz-menubar');
 if(!bar)return null;
 if(oddballzMenubars.has(doc))return oddballzMenubars.get(doc).binding; // the page bound it before the playpen was made
 const exit=doc.getElementById('odd-file-exit'),back=doc.getElementById('oddballz-back'),stage=doc.getElementById('oddballz-playpen');
 // MENU 1000 command 109 at 11b0:3c5d posts WM_CLOSE, as does Shelf Quit.
 let closing=false;
 if(exit&&win?.__REFRAMED_DESKTOP__===true){
  win.addEventListener?.('reframed-close-request',event=>{event.preventDefault();exit.click();});
  exit.addEventListener('click',async()=>{
  if(closing)return;
  closing=true;
  try{
   await finishOddballzDesktopVisit(doc);
   win.location.assign('/__desktop/close');
  }catch(error){
   closing=false;
   const notice=doc.getElementById('oddballz-playpen-note');
   if(notice){notice.hidden=false;notice.setAttribute('role','alert');notice.textContent=t('oddballz.profileSaveFailed',{reason:String(error?.message??error)});}
  }
  });
 }
 else if(exit){if(typeof back?.click==='function')exit.addEventListener('click',()=>back.click());exit.hidden=true;} //the browser page: no Exit row
 // The press that dismisses an open menu belongs to the menu, including its mouse compatibility event: it does nothing
 // in the playpen. Bound before the bar, whose own listener then closes the menu.
 doc.addEventListener('pointerdown',event=>{
  if(stage&&event.target===stage&&oddballzMenuOpen(bar)){event.preventDefault();event.stopPropagation();stage.focus({preventScroll:true});}
 },true);
 const resources=createOddballzMenuResources(doc),{letters}=resources;
 // The download icon, where the page has File > Back Up... (backup-page.js, bound before the bar): one press makes that
 // backup (oddballzBackupOf). While it is made the icon is busy and greyed, and a keyboard user's focus comes back to it.
 const backup=oddballzBackupOf(doc),backUpIcon=()=>menuChildren(bar).find(node=>node.dataset?.portCommand===BROWSER_BACK_UP_NOW.kind);
 const backUpNow=backup&&{label:ODDBALLZ_BACK_UP_NOW_LABELS[0],press(){
  const icon=backUpIcon(),focused=Boolean(icon)&&doc.activeElement===icon;
  return backup.backUpNow(busy=>{
   if(!icon)return;
   applyBrowserFileIcon(icon,BROWSER_BACK_UP_NOW.kind,{hidden:false,disabled:busy,busy},t,ODDBALLZ_BACK_UP_NOW_LABELS);
   if(!busy&&focused&&(!doc.activeElement||doc.activeElement===doc.body))icon.focus({preventScroll:true});
  });
 }};
 // Each command's source button already reflects deployment availability, including How To Order and Online Options.
 const platform=createBrowserApplicationMenuPlatform(resources,{uiConfiguration:{hidden:[]},i18n:{t},
  onCheckForUpdates:win?.__REFRAMED_DESKTOP__===true?()=>checkDesktopUpdates(win):null,sendMessage:(_hwnd,message,id)=>{
  if(message===0x111)resources.source(id)?.click();
  return 0;
 },backUpNow});
 installBrowserBackUpNowStyle(doc);
 const binding=platform.attachMenu(resources.root,bar,bar,{main:true,originalOrder:true});
 // The Shelf's gear shows or hides the bar (bindOddballzMenuBarCommand) with Petz 5's switch
 // (shared/browser-menu-bar-gear.js), kept in Oddballz's preferences. Hiding it closes an open menu.
 const menuBar=createBrowserMenuBarSwitch(bar,{storage:oddballzPreferenceStorage(win),close:()=>binding.close()});
 const tops=resources.menuItems(resources.root),headings=menuChildren(bar).slice(0,tops.length);
 let current=null;
 for(const heading of headings)heading.addEventListener('click',()=>{current=heading;});
 const sync=()=>{for(const [index,heading] of headings.entries())heading.hidden=!resources.menuItems(tops[index].children).some(item=>item.text);};
 const rowsOf=menu=>menuChildren(menu).filter(node=>node.dataset?.uiControl&&!node.disabled);
 // Oddballz's own keys on that bar, as on the original's Windows menu: Alt with a heading's underlined letter opens its
 // menu; in an open menu the up and down arrows move along its rows, left and right open the next heading's menu, and a
 // row's underlined letter chooses it. Escape, Tab and Enter are the bar's own. A hidden bar takes no key, as a window
 // without a menu has none.
 doc.addEventListener('keydown',event=>{
  const focus=doc.activeElement,key=event.key.toLowerCase();
  if(!menuBar.visible||event.defaultPrevented||event.isComposing||event.ctrlKey||event.metaKey||
     focus?.closest?.('dialog,input,select,textarea,[contenteditable]')||doc.querySelector?.('dialog:modal'))return;
  const shown=headings.filter(heading=>!heading.hidden&&!heading.disabled);
  if(event.altKey){
   const heading=shown.find(candidate=>letters.get(candidate.dataset.uiControl)===key);
   if(heading){event.preventDefault();if(!event.repeat)heading.click();}
   return;
  }
  const panel=menuChildren(bar).find(isOddballzMenu);
  if(!panel||event.shiftKey&&key.startsWith('arrow'))return;
  const nested=menuChildren(panel).find(isOddballzMenu);
  const rows=rowsOf(nested&&(nested.contains(focus)||!bar.contains(focus))?nested:panel);
  if(key==='arrowdown'||key==='arrowup'){
   if(!rows.length)return;
   event.preventDefault();
   const at=rows.indexOf(focus),next=key==='arrowup'?(at<0?rows.length-1:at-1):at+1;
   rows[(next+rows.length)%rows.length].focus();return;
  }
  if(key==='arrowleft'||key==='arrowright'){
   if(shown.length<2)return;
   event.preventDefault();
   shown[(shown.indexOf(current)+(key==='arrowright'?1:-1)+shown.length)%shown.length].click();return;
  }
  const row=rows.find(candidate=>letters.get(candidate.dataset.uiControl)===key);
  if(!row)return;
  event.preventDefault();if(event.repeat)return;
  const submenu=Boolean(row.getAttribute?.('aria-haspopup'));
  row.click();
  // A submenu opens in place of its row (the bar's own way): its first row takes the focus.
  if(submenu)rowsOf(menuChildren(panel).find(isOddballzMenu)??panel)[0]?.focus();
 });
 // The bar shows as the browser kept it from here on, before the playpen's box takes its size: a start with the bar
 // hidden makes its Shelf on the taller stage.
 sync();menuBar.show(menuBar.kept);
 oddballzMenubars.set(doc,{binding,sync,menuBar,heading:id=>headings.find(heading=>heading.dataset.uiControl===resources.headings.get(id))});
 return binding;
}
// The bar's switch on this page (bindOddballzMenubar), or null on a page without the bar.
export const oddballzMenuBarOf=doc=>oddballzMenubars.get(doc)?.menuBar??null;

// Options > Sound Options... (port addition, as in Petz 5): Petz 5's Sound Options panel
// (shared/browser-options-panels.js) over the game area, with the levels Oddballz's sounds have (shelf-sound.js):
// Master volume, Oddballz, Toys and effects, Music, Mute, and Mute when the game is in the background. A change sounds
// at once and is kept; Cancel puts back what the panel opened with. sound is the playpen output's soundOptions.
// The panel has no Play Sound Effects box (the levels and Mute
// already say it): retireOddballzSoundEffectsChoice. The game runs on under the panel, and a press beside it is the
// playpen's (style.css lets it through the panel's layer).
// introVoices (createOddballzIntroMute) and eggVoices (createOddballzNoCreatureMute) add Oddballz's own boxes after
// those, "Mute intro" and "Mute Oddballz in their eggs", through the panel's checks: set at once and put back by
// Cancel, as the background mute is.
export function bindOddballzSoundOptions(doc,t,sound,backgroundMute=null,signal=null,eggVoices=null,viewer=null,introVoices=null){
 const control=doc.getElementById('oddballz-sound'),container=doc.getElementById('oddballz-window')?.parentElement;
 if(!control||!sound||!container?.ownerDocument)return null;
 const checks=[];
 if(introVoices)checks.push({labelKey:'oddballz.sound.muteIntro',enabled:()=>introVoices.enabled,set:value=>introVoices.set(value)});
 if(eggVoices)checks.push({labelKey:'oddballz.sound.muteNoCreature',enabled:()=>eggVoices.enabled,set:value=>eggVoices.set(value)});
 const panels=createBrowserOptionsPanels({container,i18n:{t},soundChannels:ODDBALLZ_SOUND_CHANNELS,help:viewer?.panelHelp,
  sound:{snapshot:()=>sound.snapshot(),apply:levels=>sound.apply(levels),subscribe:listener=>sound.subscribe?.(listener),backgroundMute:backgroundMute&&{enabled:()=>backgroundMute.enabled,set:value=>backgroundMute.set(value),allowed:()=>true},
   checks}});
 control.addEventListener('click',()=>void panels.open('sound'));
 signal?.addEventListener('abort',()=>panels.dispose());
 control.hidden=false;
 return panels;
}
const oddballzAllInEgg=world=>{const w=world();return(w?.allUnits??[w]).every(unit=>Boolean(unit?.cat?.sm)&&oddballzCatInEgg(unit.cat));};
// Sound Options' "Mute intro" (port addition): on by default, kept in Oddballz's preferences, and split out of "Mute
// Oddballz in their eggs" below. While it is ticked, an Oddball sound started while every creature is in its egg is
// not heard during the playpen's opening twelve-slot tray greeting (cat-sound.js initializeOddballzTrayVoices) or
// while the Welcome window is open over the playpen. Once both are over, in-egg voices follow "Mute Oddballz in their
// eggs" alone. Output only (shelf-sound.js createOddballzPlaypenWaveOutput's introVoices).
export function createOddballzIntroMute(storage,world,welcomeOpen=()=>false){
 const key='sound-intro-mute';let enabled=storage?.getItem(key)!=='false';
 return{changed:null,get enabled(){return enabled;},
  set(value){value=value===true;if(value===enabled)return;enabled=value;keepOddballzPreference(storage,key,String(value));this.changed?.();},
  inIntro(){const w=world();return oddballzAllInEgg(world)&&(Boolean(w?.crate?.startupVoices&&!w.crate.out?.length)||welcomeOpen()===true);}};
}
// Sound Options' "Mute Oddballz in their eggs" (port addition): it mutes the Oddballz noises that play during gameplay
// while no Oddball is in the room, after the opening intro above. Off by default, kept in Oddballz's preferences
// (storage: storage.js's). While it is ticked, the Oddball kind of sound (the "Oddballz" slider's: files of an egg's
// own table) is not heard when it starts after the intro while every creature is in its egg (states.js oddballzCatInEgg:
// the egg in the crate, in the hand, or wobbling): the eggs' voices from the tray (cat-sound.js tickOddballzTrayVoices)
// and anything else the creature's table sounds from inside the egg. The shelf, the toys, the food, the Pop Box's tunes
// and every sound from the hatch until the creature is back in its egg are heard as without the box. Output only
// (shelf-sound.js createOddballzPlaypenWaveOutput's eggVoices): the game starts, queues and stops every sound as it
// does without it. world: a function giving the playpen's world once there is one. changed: the output's, told when
// the box changes.
export function createOddballzNoCreatureMute(storage,world){
 const key='sound-no-creature-mute';let enabled=storage?.getItem(key)==='true';
 return{changed:null,get enabled(){return enabled;},
  set(value){value=value===true;if(value===enabled)return;enabled=value;keepOddballzPreference(storage,key,String(value));this.changed?.();},
  // Port addition (units.js): with several creatures the box is about a playpen where every one of them is in its
  // egg. Asked of the first creature alone, it silenced the others for as long as the first was back in its egg.
  inEgg:()=>oddballzAllInEgg(world)};
}
// Play Sound Effects, the original's General Options box (dialog 613 control 10064: Shell word +432, which 1018:1580
// reads before it admits a sound; profile row 0x2b), is no longer a choice of the port: the word is always set (the
// program starts its sounds; how loud they are is Sound Options'). A player who had it off (row 0x2b kept as 0) is not
// left with a silent game and no switch to see: read once, that choice becomes Sound Options' Mute (sound: the output's
// soundOptions, which keeps it), and the row is kept as on from then. True when a kept "off" was found.
export function retireOddballzSoundEffectsChoice(scene,sound){
 const options=scene.creatureProfiles?.toyOptions;
 if(options?.get(0x2b)!==0)return false;
 try{sound?.apply({muted:true});}catch(error){globalThis.console?.warn('Oddballz could not keep Mute for the old sound choice:',error);}
 options.set(0x2b,1);
 Promise.resolve().then(()=>scene.writeToyOptions?.(new Map([[0x2b,1]]))).catch(error=>globalThis.console?.warn('Oddballz could not rewrite its old sound choice:',error));
 return true;
}
export function bindOddballzCleanup(doc,world,redraw){
 const control=doc.getElementById('oddballz-cleanup'),dialog=doc.getElementById('oddballz-cleanup-dialog');
 if(!control||!dialog||!world.cleanupPlaypen)return;
 const cancel=doc.getElementById('oddballz-cleanup-cancel');
 function close(){
  if(!dialog.open)return;
  dialog.close();focusMenuControl(control);
 }
 control.addEventListener('click',()=>{
  if(dialog.open)return;
  dialog.show();cancel.focus();
 });
 cancel.addEventListener('click',close);
 dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
 doc.getElementById('oddballz-cleanup-yes').addEventListener('click',()=>{
  if(!dialog.open)return;
  // The playpen ran on under the question: the cleanup is of the scene as it is now, at the answer.
  close();world.cleanupPlaypen();redraw();
 });
 control.hidden=false;
 return dialog;
}

export function bindOddballzRestoreColors(doc,world,redraw){
 const menu=doc.getElementById('odd-restore-colors');
 if(!menu||!world.retail)return;
 const foodControls=world.shelf.player&&world.slimeFood;
 if(!world.slimeFood&&!world.lollipop&&!world.cat?.being)return;
 menu.hidden=false;
 // 11b0:3b2a..3bbf dispatches commands 5–8 synchronously. The stage
 // skips the normal game tick for each command (11a0:4bd7).
 function oddball(){
  // Port addition (units.js): every creature unit's body, as the one Cat's.
  for(const unit of world.allUnits??[world]){
   const body=unit.cat.being;
   if(body)resetOddballzPaint(body.ballz,body.model,body.scene);
  }
 }
 // 11a0:4a7c (command 6) pushes 7, 5 and 11 for types 9, 10 and 11 (the bytes at 4ab5, 4ab9, 4abd) and calls the
 // flavour setter 10c0:6173. The Food set-up 1108:0719 gives 7, 11 and 5 (food.js): the original's own restore swaps
 // the second and third Grub's flavour words, and the port keeps both as they are.
 function grubz(){
  for(const [type,flavor] of [[9,7],[10,5],[11,11]]){
   const owner=world.resolveSprite(type);
   if(owner){owner.field7f71=flavor;resetOddballzPaint(owner.ballz,owner.model,owner.scene);}
  }
 }
 function tube(){world.shelf.field8267=10;refreshOddballzShelfFlavor(world);}
 function locopop(){world.shelf.field8269=7;refreshOddballzShelfLollipop(world);}
 function everything(){
  oddball();
  if(world.slimeFood)tube();
  if(foodControls)grubz();
  if(world.lollipop){locopop();locopop();}
 }
 for(const [id,restore,available] of [
  ['everything',everything,world.slimeFood||world.lollipop],['oddball',oddball,true],
  ['grubz',grubz,foodControls],['tube',tube,world.slimeFood],['lollipop',locopop,world.lollipop]
 ]){
  const button=doc.getElementById('odd-restore-'+id);
  button.hidden=!available;
  if(button.hidden)continue;
  button.addEventListener('click',()=>{
   restore();redraw();
  });
 }
}

// Dialog 613, General Options. The original publishes its check boxes on OK (retail control 14 reads shell+43a at
// 11b8:685b and saves it to profile row 0x30 at 6b65). In the port every option takes effect as it is changed, as in
// Petz 5's General Options. A check box sets its Shell word and saves its
// profile row at once, the Playpen Background slider's choice shows in the playpen and saves row 46 once its picture
// has loaded (background-options.js), and the port's three boxes, Draw name tags on Oddballz, Backup reminders and Show
// FPS / TPS overlay, each in a group of its own, set their settings at once (nameTags: name-tags.js; backupReminders:
// backup-page.js oddballzBackupRemindersOf; rateOverlay: oddballzRateOverlayOf), each kept under its own storage key.
// The Cancel button puts back what
// the window opened with and saves the rows it put back; the caption's X, Escape and Enter close it and keep it all. A
// save that failed is made again with the window's next save: a change, Cancel or a close that keeps.
// Play Sound Effects (control 10064, shell +432, row 0x2b) is not shown: retireOddballzSoundEffectsChoice.
export function bindOddballzGeneralOptions(doc,world,redraw,{nameTags=null,backupReminders=null,rateOverlay=null,gameSpeed=null,t=createBrowserI18n().t}={}){
 const button=doc.getElementById('oddballz-general'),dialog=doc.getElementById('odd-general-dialog');
 if(!button||!dialog)return;
 const background=world.retail&&world.scene.backgroundNames?.length>1&&bindOddballzBackgroundOptions(doc,dialog,world.scene,redraw,()=>{
  const changes=new Map();if(background.accept(changes))void save(changes);
 });
 const popup=world.shelfPopup&&doc.getElementById('odd-general-popup');
 const tags=nameTags&&doc.getElementById('odd-general-name-tags'),reminders=backupReminders&&doc.getElementById('odd-general-backup-reminders');
 const rates=rateOverlay&&doc.getElementById('odd-general-fps-overlay');
 const speed=gameSpeed&&doc.getElementById('odd-general-speed');
 function showSpeed(){
  const rate=gameSpeed.rate;
  // The stored 30 ms test timer falls between steps. Show its actual multiplier until the player moves the slider.
  speed.value=String(Math.round(rate*2)/2);
  const label=browserGameSpeedLabel(Math.round(rate*100)/100,t);
  doc.getElementById('odd-general-speed-value').textContent=label;
  speed.setAttribute('aria-valuetext',label);
 }
 if(speed){
  doc.getElementById('odd-general-speed-group').hidden=false;
  speed.addEventListener('input',()=>{if(dialog.open){gameSpeed.chooseRate(Number(speed.value));showSpeed();}});
 }
 if(!world.textTips&&!world.foodOwners&&!world.slimeFood&&!background&&!popup&&!tags&&!reminders&&!rates&&!speed)return;
 if(popup)doc.getElementById('odd-general-popup-row').hidden=false;
 const tips=world.textTips&&doc.getElementById('odd-general-tips');
 if(!tips)doc.getElementById('odd-general-tips-row').hidden=true;
 const grub=world.foodOwners&&doc.getElementById('odd-general-grub');
 if(grub)doc.getElementById('odd-general-grub-row').hidden=false;
 const feed=world.retail&&world.slimeFood&&doc.getElementById('odd-general-feed');
 if(feed)doc.getElementById('odd-general-feed-row').hidden=false;
 const checkboxes=[[feed,'field43a',0x30],[popup,'field440',0x3a],[tips,'field442',0x60],
  [grub,'field436',0x2f]].filter(([input])=>input);
 // The port's boxes with their settings; each shows with its group (its field set). A change made elsewhere (the backup
 // reminder's "Don't show this again") shows in the box.
 const settings=[[tags,nameTags,'odd-general-name-tags-group'],[reminders,backupReminders,'odd-general-backups-group'],[rates,rateOverlay,'odd-general-display-group']].filter(([input])=>input);
 for(const [input,setting,group] of settings){doc.getElementById(group).hidden=false;setting.subscribe?.(()=>{input.checked=setting.enabled;});}
 const opening=new Map(),pending=new Map();
 // Saves the changed rows (id -> value) and every row whose last save failed and that still holds what failed; a failed
 // background is sent again under its row's guard (scene.writeToyOptions).
 async function save(changes){
  let retryBackground=false;
  for(const [id,last] of pending){
   if(!last.failed||changes.has(id))continue;
   if(id===46){retryBackground=true;changes.set(46,last.changes.get(46));continue;}
   const field=checkboxes.find(([,,row])=>row===id)?.[1];
   if(field&&last.changes.get(id)===world.shell[field])changes.set(id,world.shell[field]);
  }
  if(!changes.size)return;
  const submission={changes,failed:false};
  for(const id of changes.keys())pending.set(id,submission);
  for(const [id,value] of changes)world.scene.creatureProfiles?.toyOptions?.set(id,value);
  try{submission.failed=(await world.scene.writeToyOptions?.(changes,retryBackground))===false;}
  catch{submission.failed=true;}
  if(!submission.failed)for(const id of changes.keys())if(pending.get(id)===submission)pending.delete(id);
 }
 button.hidden=false;
 button.addEventListener('click',()=>{
  if(dialog.open)return;
  for(const [input,field,id] of checkboxes){
   input.checked=Boolean(world.shell[field]);opening.set(id,input.checked);
  }
  for(const [input,setting] of settings){input.checked=setting.enabled;opening.set(setting,setting.enabled);}
  if(speed){opening.set(gameSpeed,gameSpeed.speed);showSpeed();}
  dialog.show();if(background)background.open();(grub||feed||popup||tips||tags||reminders||rates||speed||background.control).focus();
 });
 for(const [input,field,id] of checkboxes)input.addEventListener('change',()=>{
  if(!dialog.open)return;
  world.shell[field]=Number(input.checked);void save(new Map([[id,world.shell[field]]]));
 });
 for(const [input,setting] of settings)input.addEventListener('change',()=>{if(dialog.open)setting.set(input.checked);input.checked=setting.enabled;});
 let cancelled=false;
 doc.getElementById('odd-general-cancel').addEventListener('click',()=>{
  if(!dialog.open)return;
  const changes=new Map();
  for(const [input,field,id] of checkboxes){
   const value=Number(opening.get(id));input.checked=Boolean(value);
   if(world.shell[field]!==value){world.shell[field]=value;changes.set(id,value);}
  }
  for(const [input,setting] of settings){setting.set(opening.get(setting));input.checked=setting.enabled;}
  if(speed){gameSpeed.choose(opening.get(gameSpeed));showSpeed();}
  if(background)background.revert(changes);
  cancelled=true;dialog.close();
  void save(changes);
 });
 // A close that keeps (the caption's X, Escape, Enter) makes again a save that failed.
 dialog.addEventListener?.('close',()=>{if(dialog.open)return;if(!cancelled)void save(new Map());cancelled=false;});
 const form=dialog.querySelector('form');
 // The original dialog uses Alt plus its underlined letter. Browser
 // accesskey modifiers vary, so handle that exact chord while the form owns it.
 form.addEventListener('keydown',event=>{
  if(dialog.open&&event.key==='Enter'&&[grub,feed,popup,tips,tags,reminders,rates,speed,background?.control].includes(event.target)){
   submitOptionOnEnter(event,form);return;
  }
  if(!dialog.open||event.defaultPrevented||event.isComposing||!event.altKey||event.shiftKey||event.ctrlKey||event.metaKey)return;
  const key=event.key.toLowerCase(),control=[grub,feed,popup,tips].find(input=>input&&input.accessKey===key);
  if(!control||control.disabled)return;
  event.preventDefault();
  if(!event.repeat){control.focus();control.click();}
 });
 // Enter submits the form: everything has applied already, so it closes the window and keeps it.
 form.addEventListener('submit',event=>{event.preventDefault();dialog.close();});
 return dialog;
}

// Program dialog 606. show() leaves the playpen interactive while values are previewed.
export function bindOddballzToyOptions(doc,world,t=createBrowserI18n().t){
 const button=doc.getElementById('oddballz-toys');
 if(!button||!world.openToyOptions)return;
 // The Pop Box's group (Song Length, Choose Tunes) is not in this dialog: it is in the box's own panel (pop-box-jukebox.js).
 const owners=[['transformer',world.rayBullet],['seismo',world.bigMetalBall],['gravitron',world.magnet],['atomic',world.atomicBall&&world.quark],['robo-pogo',world.roboPogo]];
 if(!owners.some(([,owner])=>owner))return;
 world.toyOptionsAvailable=true;
 const dialog=doc.getElementById('oddballz-toy-dialog'),form=dialog.querySelector('form'),controls=[];
 let session=null;
 for(const [name,owner] of owners){
  const group=doc.getElementById('toy-'+name);
  group.hidden=!owner;group.disabled=!owner;
  if(owner)controls.push(...group.querySelectorAll('[data-option]'));
 }
 function refresh(){
  for(const input of controls){
   const value=session.read(Number(input.dataset.option));
   if(input.type==='checkbox')input.checked=Boolean(value);
   else if(input.value!==String(value))input.value=String(value);
  }
 }
 function close(accept){
  if(!session)return;
  if(accept)session.accept();else session.cancel();
  session=null;dialog.close();button.setAttribute('aria-expanded','false');focusMenuControl(button);
 }
 for(const input of controls){
  const id=Number(input.dataset.option);
  // Dialog 606's IDOK is the default button. HTML sliders and checkboxes
  // have their own key handling but don't submit the form on Return.
  if(input.type==='range'||input.type==='checkbox')input.addEventListener('keydown',event=>{
   if(event.key==='Enter'&&session&&!doc.querySelector?.('dialog:modal'))submitOptionOnEnter(event,form);
  });
  const preview=()=>{
   if(!session)return;
   const value=input.type==='checkbox'?Number(input.checked):input.type==='select-one'?Number(input.value):input.valueAsNumber;
   if(!Number.isInteger(value))return;
   session.preview(id,value);refresh();
  };
  if(input.type==='select-one'){input.addEventListener('change',preview);continue;}
  input.addEventListener('input',()=>{if(input.validity.valid)preview();});
  input.addEventListener('change',()=>{
   if(!session)return;
   if(!input.validity.valid){preview();refresh();}
  });
 }
 doc.getElementById('toy-defaults').addEventListener('click',()=>{session.defaults();refresh();});
 doc.getElementById('toy-cancel').addEventListener('click',()=>close(false));
 form.addEventListener('submit',event=>{event.preventDefault();close(true);});
 dialog.addEventListener('cancel',event=>{event.preventDefault();close(false);});
 // Dialog 606 controls 2000 and 2005. The modeless dialog
 // receives these keys only from its own focused controls.
 dialog.addEventListener('keydown',event=>{
  if(!session||event.defaultPrevented||event.isComposing||!event.altKey||event.ctrlKey||event.metaKey||
     event.shiftKey||doc.querySelector?.('dialog:modal'))return;
  const key=event.key.toLowerCase();
  const control=key==='m'||key==='o'?controls.find(input=>input.dataset.option===(key==='m'?'100':'105')):null;
  if(!control||control.disabled)return;
  event.preventDefault();
  if(!event.repeat){control.focus();control.click();}
 });
 dialog.addEventListener('keydown',event=>{
  if(session&&event.key==='Escape'&&!event.defaultPrevented){
   // A later modal dialog owns Escape while this modeless preview stays live.
   if(doc.querySelector?.('dialog:modal'))return;
   event.preventDefault();close(false);
  }
 });
 function open(){
  if(!session){session=world.openToyOptions();refresh();dialog.show();button.setAttribute('aria-expanded','true');}
  if(!dialog.contains?.(doc.activeElement))controls[0].focus();
 }
 button.addEventListener('click',open);
 button.hidden=false;
 return ()=>{
  // 11b0:286e consumes +4 before dispatch. 11b8:0508 reuses an open dialog.
  if(world.shell.field4!==2)return;
  world.shell.field4=0;
  open();
 };
}

// 11b0:286e dispatches camera command 7. The empty-incubator branch of
// 11b8:55fa displays string 7009 before either shutter or image capture.
export function bindOddballzCameraCommand(world,win,t,takePhoto){
 if(!win)return;
 world.scene.cameraAvailable=!!takePhoto;
 if(takePhoto)enableLegacyShelfButton(world,4);
 world.scene.showEmptyCamera=()=>world.scene.showCameraNotice?.(t('oddballz.cameraEmpty'));
 return ()=>{
  if(world.shell.field4!==7)return;
  world.shell.field4=0;
  if(world.crate.out.length)takePhoto?.();else world.scene.showEmptyCamera();
 };
}

// WM_KEYDOWN 11b0:30f0 latches VK_SPACE. WM_TIMER 3919 consumes it
// once, before the stage update, unless photo dialog 614 is already open.
export function bindOddballzCameraKey(doc,canvas,world,takePhoto){
 if(!takePhoto)return;
 const preview=doc.getElementById('odd-photo-dialog');
 let pending=false;
 const cancel=()=>{pending=false;};
 // A modal window (only the failure window is one now) takes keyboard focus synchronously and may close again
 // before the consumer can observe it. A dialog of the game is not modal: Space typed in one of its controls is that
 // control's (the key is taken only from the stage or the page itself).
 doc.addEventListener('focusin',()=>{if(pending&&doc.querySelector(':modal'))cancel();});
 doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden')cancel();});
 doc.defaultView?.addEventListener('blur',cancel);
 doc.defaultView?.addEventListener('pagehide',cancel);
 canvas.addEventListener('mousedown',()=>canvas.focus({preventScroll:true}));
 doc.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.altKey||event.metaKey||event.key!==' ')return;
  if((event.target!==canvas&&event.target!==doc.body)||doc.querySelector(':modal'))return;
  event.preventDefault();pending=true;
 });
 return ()=>{
  if(!pending)return;
  pending=false;
  if(preview?.open||doc.querySelector(':modal'))return;
  // The native capture already sends one event and shutter. Only the
  // keyboard caller repeats them after the capture, in this order.
  takePhoto();
  if(world.crate.out.length){tellOddballzCreatures(world,9);world.shelfSound?.camera();}
 };
}

// 11b0:2c30 clears the shell command in the dispatcher and opens the retail Help index.
export function bindOddballzShelfHelp(world,openIndex){
 if(!openIndex||!world.retail)return;
 world.scene.helpAvailable=true;
 enableLegacyShelfButton(world,0);
 return ()=>{
  if(world.shell.field4!==6)return;
  world.shell.field4=0;openIndex();
 };
}

// 11b0 shell command 19 opens the program's dialog 618.
export async function bindOddballzDemoEgg(doc,world,bundle){
 if(!world.retail||!world.crate.eggs.some(row=>row.demoEggOnly))return;
 const dialog=doc.getElementById('demo-egg-dialog'),key='program/dialogs/618',source=bundle.manifest.files[key]?.source;
 if(!dialog||source?.module!=='program'||source.type!==5||source.name!==618||source.size!==503||
    source.sha256!=='9180d572bd252beef15f046a7f4cd2e96f51ff68e6c91147bf5ab35a2c4bd412')throw Error('Missing original Demo Egg Only dialog.');
 const template=JSON.parse(new TextDecoder().decode(await bundle.file(key)));
 const control=id=>template.controls.find(row=>row.id===id).text;
 doc.getElementById('demo-egg-title').textContent=template.caption;
 doc.getElementById('demo-egg-message').replaceChildren(...control(65535).trim().split(/\n\s*\n/).map(text=>{
  const p=doc.createElement('p');p.textContent=text.trim();return p;
 }));
 const ok=doc.getElementById('demo-egg-ok');ok.textContent=control(1);
 doc.getElementById('demo-egg-help').textContent=control(10);
 ok.addEventListener('click',()=>dialog.close());
 return ()=>{
  if(world.shell.field4===19){world.shell.field4=0;if(!dialog.open)dialog.show();ok.focus();}
  return dialog.open;
 };
}

// Dialog 615, New Egg. The timer handler (11b0:36f1) counts its updates in DS:8354; when the count is 2, the "Num Times
// Run" the program read at start (profile integer 138, shell +3e8) is not zero and the egg manager counted new eggs
// (+48, cat-sound.js), it calls 11b8:0068 (11b0:38a6 to 38c5). That routine shows the dialog once for each new egg,
// from the last one registered to the first. 11b8:0152 writes the egg's breed name into Static 10006, 11b8:01d2
// paints the first picture of the egg's filmstrip unscaled in the middle of frame 10002, two pixels in, with the clear
// colour 253 as the button face; OK, Help (after opening the manual) and the close box all end the dialog. The
// original adds one to "Num Times Run" when it exits (11a0:0cce); a page cannot count on its closing, so the port
// writes it at that second update (port's choice). The picture being the strip's first is read from the argument 0
// passed to 1048:3c7c, whose body was not read. The playpen runs on under the announcement, as under every dialog; the
// next egg's is shown when this one is closed.
export function bindOddballzNewEggs(doc,world){
 const dialog=doc.getElementById('new-egg-dialog');if(!dialog)return null;
 const options=world.scene.creatureProfiles?.toyOptions,runs=options?.get(138)??0;
 const ok=doc.getElementById('new-egg-ok'),help=doc.getElementById('new-egg-help');
 let queue=null;
 const draw=code=>{
  const canvas=doc.getElementById('new-egg-picture'),context=canvas?.getContext?.('2d');if(!context)return;
  context.clearRect(0,0,canvas.width,canvas.height);
  const frame=world.scene.eggs.find(egg=>egg.code===code)?.filmstrip?.frames?.[0];if(!frame)return;
  const image=context.createImageData(frame.width,frame.height),words=new Uint32Array(image.data.buffer);
  const palette=oddballzPackedPalette(world.scene.shown??world.scene.rgb),clear=world.scene.colours.index(253);
  for(let row=0;row<frame.height;row++)for(let column=0;column<frame.width;column++){
   const index=frame.pixels[(frame.height-1-row)*frame.stride+column];
   words[row*frame.width+column]=index===clear?0:palette[index];
  }
  // 11b8:70b0: the smaller of picture and frame is centred in the other, along each axis.
  const place=(room,size)=>size<room?[2+Math.trunc((room-size)/2),0,size]:[2,Math.trunc((size-room)/2),room];
  const [x,left,width]=place(canvas.width-4,frame.width),[y,top,height]=place(canvas.height-4,frame.height);
  context.putImageData(image,x-left,y-top,left,top,width,height);
 };
 const show=()=>{
  const {tray,slot}=queue.pop(),egg=world.crate.eggs.find(row=>row.tray===tray&&row.slot===slot+1);
  doc.getElementById('new-egg-breed').textContent=egg?.name??world.scene.creatures?.get(egg?.code)?.name??'';
  if(egg)draw(egg.code);
  dialog.show();ok?.focus();
 };
 ok?.addEventListener('click',()=>dialog.close());
 help?.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(queue?.length)show();});
 return ()=>{
  // Called after every update, so the count is seen at 2 exactly as the original tests it.
  if(queue===null&&world.updates>=2){
   options?.set(138,runs+1);
   Promise.resolve().then(()=>world.scene.writeToyOptions?.(new Map([[138,runs+1]]))).catch(error=>console.warn('Oddballz could not save its run count:',error));
   queue=runs!==0&&world.crate.newEggCount?world.crate.newEggSlots.slice():[];
   if(queue.length)show();
  }
  return Boolean(dialog.open);
 };
}

// The Shelf's window-size button (2: shelf-contents.js) leaves command 9 (11b0:286e calls 11b0:402e: the playpen's
// window gives way to the whole screen, +2b8 set) or 10 (11b0:43ca: back to the window). In the port the playpen fills
// the browser window and follows its size, so the two are the browser's full screen, entered and left by the menu
// bar's Full screen icon's own function (shared toggleBrowserFullScreen), on the browsers that icon is on
// (browserFullScreenAvailable: not an iPhone, where the button stays as unpressable as it was). shell.fullScreen is
// the page's state, whoever changed it (this button, the icon, Escape): the button's picture and pop-up text follow
// it. A request is believed until the browser has answered, so the button does not spring back meanwhile; a refused
// one puts it back. The original's +2b8 stays 0: the playpen is still a window with walls for the game.
// 11b0:402e also holds the timer's updates while it moves the window (DS:48b0); the page has nothing to hold: the
// resize is the ordinary one of the stage's box (mountOddballzPlaypen's ResizeObserver).
export function bindOddballzFullScreenCommand(world,doc,signal=null){
 if(!world.retail||!browserFullScreenAvailable(doc))return null;
 const {shell}=world,sync=()=>{shell.fullScreen=Number(doc.fullscreenElement!=null);};
 world.scene.fullScreenAvailable=true;sync();
 enableLegacyShelfButton(world,2);
 doc.addEventListener('fullscreenchange',sync,signal?{signal}:undefined);
 return ()=>{
  const command=shell.field4;
  if(command!==9&&command!==10)return;
  shell.field4=0;
  const full=command===9;
  if((doc.fullscreenElement!=null)===full){sync();return;}
  shell.fullScreen=Number(full);
  void toggleBrowserFullScreen(doc).then(sync);
 };
}

// The Shelf's button 3 (shelf-contents.js) leaves Shell command 5, the original's Create Starter Kit: 11b0:286e calls
// 11b0:4717, which asks for a confirmation (dialog 609), and on a yes 11b0:3e13, which starts the Starter Kit maker that
// writes two floppy disks (docs: oddballz/scope-and-assets.md). The port makes no Starter Kits. On a page with the menu
// bar the button is the bar's gear instead (port addition), drawn in the Shelf's own picture (shelf-gear.js, painted
// before the Shelf is made: mountOddballzPlaypen), and command 5 shows or hides the bar as Petz 5's gear does: nothing
// asks or starts anything else. The press keeps the original's frames, event, command and click, and Popup Help says what
// it does now. menuBar: the bar's switch (oddballzMenuBarOf); without a bar nothing is bound.
export function bindOddballzMenuBarCommand(world,menuBar,t=createBrowserI18n().t){
 if(!menuBar)return null;
 world.scene.menuBarAvailable=true;
 world.scene.menuBarLabel=()=>t(menuBar.visible?'oddballz.shelf.hideMenuBar':'oddballz.shelf.showMenuBar');
 if(world.retail)enableLegacyShelfButton(world,3);
 return ()=>{
  if(world.shell.field4!==5)return;
  world.shell.field4=0;menuBar.toggle();
 };
}

// Shelf command 13 posts WM_CLOSE. The existing Games link leaves the playpen
// through its normal page lifecycle, also when the browser keeps it in history.
export function bindOddballzQuitCommand(world,link){
 if(typeof link?.click!=='function')return;
 world.scene.quitAvailable=true;
 if(world.retail)enableLegacyShelfButton(world,5);
 return ()=>{
  if(world.shell.field4!==13)return false;
  world.shell.field4=0;link.click();return true;
 };
}

// 1150:2a1b / 2e4b set the original window caption. Editing Get Info
// refreshes it from the first occupied out-slot (1118:25c1).
export function bindOddballzPlaypenTitle(doc,world,t=createBrowserI18n().t){
 world.refreshPlaypenTitle=()=>{
  // Port addition (units.js): with several eggs out the caption names each, in the order they came out: the name
  // Egg Info keeps for it, or its breed.
  if(world.crate.out.length>1){
   const names=world.crate.out.map(out=>world.scene.creatureProfiles?.eggNames?.get(out.tray+'/'+out.slot)||
    world.crate.eggs.find(row=>row.tray===out.tray&&row.slot===out.slot+1)?.name).filter(Boolean);
   // Up to five names are all given; with more out, the first four and how many more there are.
   doc.title=names.length>5?t('oddballz.windowTitle.more',{names:names.slice(0,4).join(', '),count:names.length-4}):
    t('oddballz.windowTitle.several',{names:names.join(', ')});
   return;
  }
  const out=world.crate.out[0];
  const egg=out&&world.crate.eggs.find(row=>row.tray===out.tray&&row.slot===out.slot+1);
  if(!egg){doc.title=t('oddballz.windowTitle.empty');return;}
  const name=world.scene.creatureProfiles?.eggNames?.get(out.tray+'/'+out.slot);
  doc.title=t(name?'oddballz.windowTitle.named':'oddballz.windowTitle.unnamed',{name,breed:egg.name});
 };
 world.refreshPlaypenTitle();
}

export function oddballzBundleNotice(scene,t){
 const messages=[];
 if(!scene.stageContents)messages.push(t('oddballz.bundle.noShelfContents'));
 const closed=scene.eggs.filter(egg=>!scene.creatures?.has(egg.code));
 if(closed.length)messages.push(t('oddballz.bundle.closedEggs',{names:closed.map(egg=>egg.name).join(', ')}));
 return messages.join(' ');
}

// The updates' turns while the page is hidden. A browser gives a hidden page no animation frame and lets its timers
// fire about once a second; a worker's timer is not held back, so a small worker (background-ticker-worker.js) posts
// one message every update period (period(): the game speed's as the page is hidden) and each message is a turn (onTick). A browser without workers, or one that refuses
// this one, gets the page's own interval timer: slower there, but the game still moves on. start and stop are the
// page's hiding and showing; stopped, there is no worker and no timer.
export const ODDBALLZ_HIDDEN_CHECKPOINT_MS=60000;
// The same save on a page that is shown, asked for at the turns of its animation frames (time: a frame's time): once
// every period of shown time, counted from the first turn, never at every turn. save is the playpen's checkpoint as
// Back Up asks for it (bindOddballzCreatureProfiles' checkpointNow): the game goes on and nothing is written when
// nothing changed.
export function createOddballzShownCheckpoint(save,period=ODDBALLZ_HIDDEN_CHECKPOINT_MS){
 let last=null;
 return time=>{
  if(last===null)last=time;
  else if(time-last>=period){last=time;save();}
 };
}
export function createOddballzBackgroundTicker(win,onTick,{Worker=win?.Worker,period}={}){
 let worker=null,timer=null,running=false;
 function own(){
  if(running&&timer===null&&typeof win?.setInterval==='function')timer=win.setInterval(onTick,period());
 }
 function start(){
  if(running)return;
  running=true;
  if(typeof Worker==='function')try{
   const made=new Worker(new URL('./background-ticker-worker.js',import.meta.url));
   made.onmessage=()=>{if(worker===made)onTick();};
   made.onerror=()=>{if(worker!==made)return;worker=null;made.terminate();own();};
   worker=made;made.postMessage(period());
   return;
  }catch{worker=null;}
  own();
 }
 function stop(){
  running=false;
  if(worker){const made=worker;worker=null;made.terminate();}
  if(timer!==null){win.clearInterval(timer);timer=null;}
 }
 return{start,stop,get running(){return running;}};
}
export async function mountOddballzPlaypen(doc,{t=createBrowserI18n().t,fetch=globalThis.fetch,search=globalThis.location?.search??'',open=openOddballzBundle,ImageData=globalThis.ImageData,ResizeObserver=globalThis.ResizeObserver,
 requestFrame=globalThis.requestAnimationFrame?.bind(globalThis),win=globalThis.window??null,URL=globalThis.URL,openStorage=openOddballzStorage,
 onProgress=null,onFailure=null,gesture=null,now=()=>globalThis.performance.now(),createTicker=createOddballzBackgroundTicker,gameSpeed=oddballzGameSpeedOf(doc,win),nameTags=oddballzNameTagsOf(doc,win),
 rateOverlay=oddballzRateOverlayOf(doc,win),creatures=win?.__REFRAMED_DESKTOP__===true?ODDBALLZ_UNITS_LIMIT:ODDBALLZ_UNITS_DEFAULT,toyCopies=false,recovered=null,phoneView=null,getAlbum:initialAlbum=null,refreshPhotos:initialRefreshPhotos=null,beforeLocalFiles=null}={}){
 const canvas=doc.getElementById('oddballz-playpen'),note=doc.getElementById('oddballz-playpen-note'),box=doc.getElementById('oddballz-stage');
 const bundleStatus=doc.getElementById('oddballz-bundle-status');
 const params=new URLSearchParams(search);
 const lifetime=new AbortController();
 let releaseProfiles,resizeObserver,waveOutput,stopped=false,soundWorld=null;
 // gesture: an optional press that started the game. The sound output is made at mount and woken at once where
 // autoplay is allowed; a browser that suspends it until a gesture wakes the same context at the next press.
 // Sound Options' levels are kept in Oddballz's own preferences; the background mute needs a page to watch.
 const preferences=oddballzPreferenceStorage(win),welcomeOpen=()=>doc.getElementById('oddballz-welcome-dialog')?.open===true;
 const soundLevels={introVoices:createOddballzIntroMute(preferences,()=>soundWorld,welcomeOpen),eggVoices:createOddballzNoCreatureMute(preferences,()=>soundWorld),storage:preferences,backgroundMute:typeof win?.addEventListener==='function'&&typeof doc.addEventListener==='function'?createBrowserBackgroundMute({view:win,doc,storage:preferences}):null};
 if(win)try{waveOutput=createOddballzPlaypenWaveOutput(win,soundLevels);waveOutput.activate(gesture);}catch{}
 function stop(error,duringPlay=false){
  if(stopped)return;
  stopped=true;
  lifetime.abort();
  resizeObserver?.disconnect?.();
  phoneView?.dispose();
  waveOutput?.dispose();
  oddballzBackupPlaypen(doc,null);
  releaseProfiles?.();
  canvas.hidden=true;note.hidden=false;
  if(bundleStatus){bundleStatus.hidden=true;bundleStatus.textContent='';}
  if(duringPlay){
   note.textContent=t('oddballz.playpenStopped',{reason:String(error?.message??error)});
  }else note.textContent=t(error?.missing?'oddballz.artMissing':'oddballz.playpenError');
  if(duringPlay||!error?.missing){note.setAttribute('role','alert');globalThis.console?.error(error);}
  // onFailure (the page): the failure is said in the page's failure window too, never only here.
  onFailure?.(error,duringPlay);
 }
 function whilePlaying(callback){
  return value=>{
   if(stopped)return;
   try{callback(value);}catch(error){stop(error,true);}
  };
 }
 try{
  const requestedBackground=params.get('background');
  const served=await open({fetch,signal:lifetime.signal,...(onProgress?{onProgress}:{})});
  // The pictures the player ticked in File > File Manager... > Skinz and Toyz take the places of the game's own
  // filmstrips (local-files-runtime.js; port addition). With none ticked no store is opened and the bundle is the
  // served one itself.
  const prefStore=oddballzPreferenceStorage(win);
  const openLocalStore=storeOptions=>openOddballzLocalFilesStore({indexedDB:win?.indexedDB??null,...storeOptions});
  const tickedPictures=oddballzTickedPictures(prefStore);
  const {bundle:picturedBundle,applied:playerPictures}=tickedPictures.length?await withOddballzPlayerPictures(served,{names:tickedPictures,open:openLocalStore}):{bundle:served,applied:[]};
  const tickedTextures=oddballzTickedTextures(prefStore);
  const {bundle,applied:playerTextures}=tickedTextures.length?await withOddballzPlayerTextures(picturedBundle,{names:tickedTextures,open:openLocalStore}):{bundle:picturedBundle,applied:[]};
  // The eggs an older build installed from prepared packs all ship now: their database goes, quietly (storage.js).
  removeOddballzInstalledEggPacks((bundle.manifest.hatchable??[]).map(egg=>egg.code),{indexedDB:win?.indexedDB??null}).catch(()=>{});
  const scene=await loadOddballzPlaypen(bundle,{background:requestedBackground});
  scene.eggInfoAvailable=hasOddballzEggInfo(bundle)&&Boolean(doc.getElementById('egg-info-dialog'));
  if(bundle.manifest.brain!==undefined)scene.brainDefaults=await loadOddballzBrainDefaults(bundle);
  const startupSeed=oddballzStartupSeed();
  Object.assign(scene,await loadOddballzHatching(bundle,scene,startupSeed)??{randomState:startupSeed});
  canvas.dataset.startupSeed=String(startupSeed);
  const touchOnly=win?.matchMedia?.('(any-pointer: coarse)')?.matches&&!win.matchMedia('(any-pointer: fine)')?.matches;
  const deferCursors=touchOnly&&bundle.manifest.files?.cursors;
  const [initialCursors,waves]=await Promise.all([deferCursors?new Map():loadOddballzCursors(bundle),loadOddballzShelfWaves(bundle)]);
  let cursors=initialCursors;
  const styles=new Map();
  bindOddballzShelfWaves(scene,waves,()=>waveOutput??=createOddballzPlaypenWaveOutput(win,soundLevels));
  if(Object.hasOwn(bundle.manifest,'stageContents')){
   if(bundle.manifest.stageContents!==1||!waves)throw Error('Unsupported or incomplete Oddballz playpen contents.');
   const [shelf,food,tipStrings,eggTipTables,popupStrings]=await Promise.all([loadOddballzShelfResources(bundle,scene),loadOddballzFood(bundle,scene),loadOddballzTextTips(bundle),loadOddballzEggTipTables(bundle),loadOddballzPopupStrings(bundle)]);
   if(!tipStrings||!shelf.lollipop)throw Error('The Oddballz playpen contents lack hints or Lollipop resources.');
   scene.stageContents={shelf,food,tipStrings,popupStrings};
   scene.eggTipTables=eggTipTables;
  }else if(scene.header){
   [scene.tipStrings,scene.eggTipTables,scene.popupStrings]=await Promise.all([loadOddballzTextTips(bundle),loadOddballzEggTipTables(bundle),loadOddballzPopupStrings(bundle)]);
  }
  if(scene.stageContents||scene.tipStrings||scene.popupStrings){
   scene.textPlatform=createOddballzTextCanvas(doc,scene);
   scene.measureTextHeight=scene.textPlatform.measureTextHeight;
  }
  // The colours the playpen is shown in: the game's palette, or the palette the player ticked in File > Local
  // Files... > Palettes (local-files-runtime.js; port addition). scene.shown is that palette's colours (null: the
  // game's), for this picture, a photo and the dialogs' pictures; scene.rgb, the look-up and every index drawn stay
  // the game's. No store is opened for a player who ticked none. It is read here only: a change made in the window
  // is used from the next start (as Petz 5's Palettes folder), and this playpen keeps its colours.
  const palettePreferences=oddballzPreferenceStorage(win),tickedPalette=oddballzTickedPalette(palettePreferences);
  if(tickedPalette)scene.shown=await loadOddballzTickedPalette({storage:palettePreferences,open:storeOptions=>openOddballzLocalFilesStore({indexedDB:win?.indexedDB??null,...storeOptions})});
  const palette=oddballzPackedPalette(scene.shown??scene.rgb);
  // presented: the pictures put on the canvas, the FPS of Show FPS / TPS overlay (bindOddballzRateOverlay).
  let playpen=null,drawn='',image=null,imageWords=null,shownIndices=null,indexedSurface=null,mouseDisplaced,presented=0;
  const hand=createOddballzDisplacedHand(canvas,ImageData);
  // Options > General Options > Draw name tags on Oddballz (name-tags.js): the creature's tag on a canvas of the page over the playpen's
  // (shared/browser-name-tags.js), drawn again with each picture shown and when the option changes. While it is off
  // no canvas is made and a picture draws nothing more.
  let tagLayer=null;
  const showNameTags=()=>{
   if(!playpen||!nameTags.enabled){tagLayer?.draw([]);delete canvas.dataset.tags;return;}
   const tags=oddballzNameTags(playpen.world);
   (tagLayer??=createBrowserNameTagLayer({host:box,target:canvas,view:win})).draw(tags);
   canvas.dataset.tags=tags.map(tag=>tag.name).join('\n'); // the names drawn, one a line, for the browser checks
  };
  const stopNameTags=nameTags.subscribe(whilePlaying(showNameTags));
  lifetime.signal.addEventListener('abort',()=>{
   stopNameTags();tagLayer?.remove();
   hand.clear(false);
   canvas.style.cursor='';
   if(box?.style)box.style.cursor='';
   for(const {url} of styles.values())URL?.revokeObjectURL?.(url);
   styles.clear();
  },{once:true});
  if(scene.creatures)releaseProfiles=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage,
   onFailure:(key,error)=>showProfileFailure(doc,t,key,error),checkpoint:options=>{
    playpen?.world.checkpointActiveCreature(options);playpen?.world.checkpointEggTray();playpen?.world.checkpointShelfPosition();
    // Port addition (kept-playpen.js): the Switch, the toys standing in the playpen and the food colours.
    playpen?.world.checkpointKeptPlaypen?.();
    // The Food owners' four sliders, which the original writes at its exit (stage-contents.js, rows 21 to 24).
    playpen?.world.checkpointFoodSliders?.();
   }});
  // Port addition (egg-copies.js): the copies of eggs the player made lie in the crate after the installed eggs.
  addOddballzEggCopies(scene);
  // File > Back Up... and Restore... (backup-page.js) ask this playpen to save, and to stop saving before a restore.
  oddballzBackupPlaypen(doc,{checkpoint:()=>releaseProfiles?.checkpointNow?.(),finish:drain=>releaseProfiles?.finish?.(drain)});
  if(scene.creatureProfiles?.toyOptions?.get(0x2b)===0){
   if(win)try{waveOutput??=createOddballzPlaypenWaveOutput(win,soundLevels);}catch{}
   retireOddballzSoundEffectsChoice(scene,waveOutput?.soundOptions);
  }
  await restoreOddballzBackground(scene,requestedBackground,(background,error)=>{
   const notice=doc.getElementById('oddballz-background-status');
   if(notice){notice.textContent=t('oddballz.backgroundUnavailable',{background});notice.hidden=false;}
   oddballzNotices.get(doc)?.(t('oddballz.backgroundUnavailable',{background}),'status',{duration:12000});
   globalThis.console?.warn('Oddballz could not load the saved background.',error);
  });
  const stageData=canvas.dataset;
  // The Pop Box's window (pop-box-jukebox.js), once the playpen is made: which box it is for is a stage value.
  let popBoxPanel=null;
  function publishStageValue(key,value){
   if(stageData[key]!==value)stageData[key]=value;
  }
  function displayCursor(id){
   canvas.dataset.cursor=String(id);
   // 1038:0fbf maps the native cursor -99 to the Windows wait cursor.
   let next='';
   if(id===ODDBALLZ_CURSOR_RESOURCE-99)next='wait';
   else if(cursors.has(id)&&URL?.createObjectURL){
    if(!styles.has(id))styles.set(id,createStageCursor(cursors.get(id),URL));
    next=styles.get(id).style;
   }
   canvas.style.cursor=next;
   if(box?.style)box.style.cursor=next;
  }
  const paint=({surface,shelf})=>{
   const {width,height,pixels}=surface;presented++;
   const resized=canvas.width!==width||canvas.height!==height;
   const fresh=resized||!image||image.width!==width||image.height!==height;
   // At native scale the displaced hand paints directly over the previous stage pixels.
   hand.clear(!fresh);
   if(resized){canvas.width=width;canvas.height=height;}
   if(fresh){
    image=new ImageData(new Uint8ClampedArray(pixels.length*4),width,height);
    imageWords=new Uint32Array(image.data.buffer,image.data.byteOffset,pixels.length);
    for(let i=0;i<pixels.length;i++)imageWords[i]=palette[pixels[i]];
    shownIndices=pixels.slice();
    canvas.getContext('2d').putImageData(image,0,0);
   }else{
    // Only the box of the rows that changed is put on the canvas (playpen.js updateOddballzShownPicture).
    const box=updateOddballzShownPicture(pixels,shownIndices,imageWords,palette,width,height);
    if(box){const [left,top,right,bottom]=box;canvas.getContext('2d').putImageData(image,0,0,left,top,right-left,bottom-top);}
   }
   const c=playpen.creature,w=playpen.world;
   publishStageValue('stage',`${width}x${height}`);
   publishStageValue('shelf',`${shelf.x},${shelf.y}`);
   publishStageValue('updates',String(playpen.updates));
   publishStageValue('creature',c?`${c.left},${c.top},${c.right},${c.bottom}`:'');
   publishStageValue('frame',c?String(playpen.being.state[0]):'');
   publishStageValue('egg',w.crate.out.length?w.egg.code:'');
   publishStageValue('states',`${w.cat.gs.state},${w.cat.sm.state}`);
   // Port addition (units.js): the eggs out as tray/slot:code, and the creatures drawn with their rectangles.
   publishStageValue('out',oddballzUnitsOut(w).map(unit=>{const egg=oddballzUnitEgg(w,unit);return `${egg.tray}/${egg.slot}:${unit.egg.code??''}`;}).join(' '));
   publishStageValue('creatures',(w.allUnits??[w]).filter(unit=>unit.cat.shown&&unit.cat.being).map(({cat})=>{const r=cat.being.rect;return `${cat.code}:${r.left},${r.top},${r.right},${r.bottom}`;}).join(' '));
   // Port addition (toy-copies.js): the toys standing in the playpen or in the hand as type:x,y of each one's middle
   // (a type's first sprite first), the Shelf's thirteen toy slots as 1 where the picture shows a toy, and the
   // number of the Pop Box its window is for (0 the stage's own, from 1 its copies; nothing while it is shut).
   publishStageValue('toys',oddballzToysOutText(w));
   publishStageValue('toySlots',w.shelf.contents?.offer?Array.from(w.shelf.contents.offer).join(''):'');
   publishStageValue('popBox',popBoxPanel?.box()?String(popBoxPanel.box().copy??0):'');
   const id=oddballzDisplayedCursorId(playpen),displaced=mouseDisplaced?.()&&cursors.has(id);
   if(id!==null&&canvas.dataset.cursor!==String(id))displayCursor(id);
   if(displaced&&styles.has(id))hand.draw(image,cursors.get(id),playpen.pointer,styles.get(id).style);
   if(nameTags.enabled)showNameTags();
  };
  const show=()=>{
   // The whole CSS pixels of the window that lie inside the box (its edges may fall between pixels). On the game page
   // the box is the browser window below the menu bar (shared/browser-game-page.js's fill), so a resized browser
   // window is a resized playpen.
   const r=box.getBoundingClientRect(),left=Math.ceil(r.left),top=Math.ceil(r.top),width=Math.max(0,Math.floor(r.right)-left),height=Math.max(0,Math.floor(r.bottom)-top);
   const layout=phoneView?.layout(width,height)??oddballzStageLayout(width,height),{stage}=layout,size=`${stage.width}x${stage.height}`;
   if(!playpen){
    // Port addition (units.js): several creatures may be out together, as many as the page was started with
    // (a number, or a function asked now, when the playpen is made).
    playpen=createOddballzPlaypen(scene,stage,{retainTrace:false,creatures:typeof creatures==='function'?creatures():creatures,toyCopies});
    soundWorld=playpen.world;
    const buttons=playpen.world.shelf.staticButtons?.entries;
    if(buttons?.[10]||buttons?.[11])playpen.world.scene.textPlatform=createOddballzTextCanvas(doc,scene);
   }else if(size!==drawn)playpen.resize(stage);
   canvas.dataset.zoom=String(layout.zoom);
   canvas.style.width=layout.css.width+'px';canvas.style.height=layout.css.height+'px';
   canvas.style.left=(left-r.left+Math.floor((width-layout.css.width)/2))+'px';canvas.style.top=(top-r.top+Math.floor((height-layout.css.height)/2))+'px';
   phoneView?.place(layout,width,height);
   mouseDisplaced?.sampleLayout();
   if(size!==drawn){
    indexedSurface=createOddballzSurface(stage.width,stage.height);
    paint(playpen.draw(indexedSurface));drawn=size;
   }else if(nameTags.enabled)showNameTags(); // the playpen moved or was scaled in its box
  };
  // The menu bar takes its height from the game window before the playpen is made: the window's client area has its
  // final size when 11a0:1bbb places the shelf (1150:07a1, 40 pixels above the stage's bottom). Shown afterwards, the
  // bar made the stage shorter under a shelf placed for the taller one, and every start was a window resize (event 1).
  // The game page binds the bar when it is mounted, long before the start button is pressed; this is for a caller without it.
  bindOddballzMenubar(doc,t,win);
  // On a page with the bar, the Shelf's button 3 is its gear (bindOddballzMenuBarCommand): the Shelf is made with the
  // gear's pictures (shelf-gear.js).
  phoneView?.connect(whilePlaying(show),()=>mouseDisplaced?.cancelGesture(),()=>Boolean(playpen.world?.held));
  const menuBar=oddballzMenuBarOf(doc);
  if(menuBar)scene.shelf=oddballzShelfWithGear(scene.shelf);
  show();
  bindOddballzPlaypenTitle(doc,playpen.world,t);
  let album;
  const getAlbum=initialAlbum??(()=>album??=import('./photo-gallery-data.js')
   .then(({createOddballzPhotoGallery})=>createOddballzPhotoGallery({indexedDB:win.indexedDB}))
   .catch(error=>{album=undefined;throw error;}));
  const refreshPhotos=initialRefreshPhotos??bindOddballzPhotoLibrary(doc,win,t,getAlbum);
  const cameraReady=hasOddballzPhotoResources(scene);
  const hasManual=hasOddballzHelp(bundle);
  playpen.world.scene.showCameraNotice=bindOddballzCameraNotice(doc,win);
  const takePhoto=cameraReady?bindOddballzPhotoPreview(doc,win,playpen.world,t,refreshPhotos,{photoOptions:oddballzPhotoOptions(win),pictures:oddballzPhotoPictures(bundle),openGallery:refreshPhotos.open,gallery:{save:async(...args)=>(await getAlbum()).save(...args)}}):null;
  // The binder made the dialog's boxes and Gallery button: the dressed dialog gives them their places.
  if(takePhoto)redressOddballzDialog(doc,614);
  const dispatchCamera=bindOddballzCameraCommand(playpen.world,win,t,takePhoto);
  const dispatchCameraKey=bindOddballzCameraKey(doc,canvas,playpen.world,takePhoto);
  const dispatchQuit=bindOddballzQuitCommand(playpen.world,doc.getElementById('odd-file-exit')??doc.getElementById('oddballz-back'));
  const dispatchDemoEgg=scene.eggs.some(row=>row.demoEggOnly)&&playpen.world.retail
   ?await bindOddballzDemoEgg(doc,playpen.world,bundle):null;
  if(stopped)return;
  const dispatchNewEggs=bindOddballzNewEggs(doc,playpen.world);
  const dispatchToyOptions=bindOddballzToyOptions(doc,playpen.world,t);
  bindOddballzRestoreColors(doc,playpen.world,()=>paint(playpen.draw(indexedSurface)));
  if(hasOddballzAbout(bundle))bindOddballzAbout(doc,t,()=>loadOddballzAbout(bundle));
  const pendingOrder=hasOddballzOrder(bundle)&&Boolean(doc.getElementById('oddballz-order'));
  if(pendingOrder)prepareOddballzOrder(doc,bundle,t,fetch)
   .catch(error=>console.warn('Oddballz ordering information is unavailable:',error));
  // Help (help.js): the Help viewer both games share, in the game area as Sound Options is; a help picture that does not
  // rebuild is an error the page goes on after (recovered: the page's calm window).
  const help=hasManual&&bindOddballzHelp(doc,{t,container:doc.getElementById('oddballz-window')?.parentElement,load:()=>loadOddballzHelp(bundle),fetch,
   retail:playpen.world.retail,focus:focusMenuControl,join:watchOddballzDialog,onError:reason=>recovered?.(reason,'Help viewer')});
  if(help){doc.getElementById('oddballz-help-topics').hidden=false;syncOddballzMenubar(doc);}
  const dispatchHelp=bindOddballzShelfHelp(playpen.world,help&&(()=>doc.getElementById('oddballz-help-topics').click()));
  bindOddballzCleanup(doc,playpen.world,()=>paint(playpen.draw(indexedSurface)));
  bindOddballzSoundOptions(doc,t,waveOutput?.soundOptions,soundLevels.backgroundMute,lifetime.signal,soundLevels.eggVoices,help,soundLevels.introVoices);
  const dispatchFullScreen=bindOddballzFullScreenCommand(playpen.world,doc,lifetime.signal);
  const dispatchMenuBar=bindOddballzMenuBarCommand(playpen.world,menuBar,t);
  popBoxPanel=bindOddballzPopBoxJukebox(doc,playpen.world,t,{sound:waveOutput?.soundOptions,storage:soundLevels.storage,signal:lifetime.signal});
  // General Options, with the page's Draw name tags on Oddballz and Backup reminders (bound with File > Back Up...).
  const generalDialog=bindOddballzGeneralOptions(doc,playpen.world,()=>{
   canvas.dataset.background=playpen.world.scene.background;
   paint(playpen.draw(indexedSurface));
  },{nameTags,backupReminders:oddballzBackupRemindersOf(doc),rateOverlay,gameSpeed,t});
  let eggInfoData;
  const dispatchEggInfo=bindOddballzEggInfo(doc,playpen.world,t,()=>{
   eggInfoData??=loadOddballzEggInfo(bundle).catch(error=>{eggInfoData=undefined;throw error;});
   return eggInfoData;
  });
  const dispatchEggName=bindOddballzEggName(doc,playpen.world,t,dispatchEggInfo);
  // File > File Manager...: the window both games share, on this playpen's songs and eggs. A download starts while
  // the press that asked for it still counts (shared/browser-back-up-now.js).
  beforeLocalFiles?.();
  bindOddballzLocalFiles(doc,playpen.world,t,{win,storage:palettePreferences,palette:scene.shown?tickedPalette:null,signal:lifetime.signal,pictures:{...oddballzGamePictures(served),applied:playerPictures},textures:{...oddballzGameTextures(served),applied:playerTextures},open:storeOptions=>openOddballzLocalFilesStore({indexedDB:win?.indexedDB??null,...storeOptions}),
   download:win?.File?({name,bytes})=>startBrowserBackupDownload(win,new win.File([bytes],name,{type:'application/octet-stream'})):null});
  syncOddballzMenubar(doc); // the commands bound above are shown: their headings follow
  mouseDisplaced=bindOddballzPlaypenPointer({canvas,playpen,doc,win,signal:lifetime.signal,onPhysicalMove:hand.clear,eggInfoDialog:doc.getElementById('egg-info-dialog'),generalDialog,eggNameDialog:doc.getElementById('egg-name-dialog')});
  canvas.setAttribute('aria-label',t(scene.creatures?'oddballz.playpenEggs':'oddballz.playpen'));canvas.dataset.background=scene.background;canvas.hidden=false;note.hidden=true;note.textContent='';
  if(bundleStatus){
   bundleStatus.textContent=oddballzBundleNotice(scene,t);bundleStatus.hidden=!bundleStatus.textContent;
  }
  if(deferCursors){
   let loading=false;
   const loadOnHover=async event=>{
    if(stopped||loading||(event.pointerType!=='mouse'&&event.pointerType!=='pen'))return;
    loading=true;
    try{
     const loaded=await loadOddballzCursors(bundle);
     if(stopped)return;
     cursors=loaded;
     if(playpen.cursor!==null)displayCursor(playpen.cursor);
     canvas.removeEventListener('pointerover',loadOnHover);
    }catch(error){if(!stopped)console.warn('Oddballz hand artwork could not be loaded.',error);}
    finally{loading=false;}
   };
   canvas.addEventListener('pointerover',loadOnHover,{signal:lifetime.signal});
  }
  if(ResizeObserver){resizeObserver=new ResizeObserver(whilePlaying(show));resizeObserver.observe(box);}
  if(scene.creatures&&requestFrame){
   // Nothing the page opens stops the updates: no menu, no
   // dialog, no panel. It is the original's way too: its 30 ms timer is never stopped, a modal dialog's message loop
   // still delivers it, and the timer handler (11b0:36f1) tests no dialog word. The commands an update leaves in the
   // Shell (Egg Info, the Name prompt, the announcements) open their dialogs and the next update follows as due.
   // A hidden page (another tab, a minimised browser) gets no animation frame. The game still runs there (with
   // "Mute when the game is in the background" unticked it keeps playing, as Petz 5 does, whose
   // game runs in a worker on timers): a background ticker (createOddballzBackgroundTicker) gives the due updates
   // their turns while the page is hidden. They are counted on the same clock, with the same two-a-turn limit and
   // nothing owed carried beyond one update, so a return to the page brings no burst. A hidden update draws its stage
   // as every update does (the game's own drawing: it moves the random stream) and puts nothing on the canvas; the
   // last one is shown when the page is seen again.
   let last=null,owed=0,unshown=null,checkpointed=0;
   const hidden=()=>doc.visibilityState==='hidden';
   function advance(time,shown){
    if(gameSpeed.rate!==0&&last!==null&&time>last){
     owed+=time-last;let latest=null;const period=gameSpeed.period;
     for(let n=0;owed>=period&&n<ODDBALLZ_UPDATES_A_FRAME;n++){
      owed-=period;dispatchCameraKey?.();mouseDisplaced.sampleWindowMove();playpen.update();
      latest=playpen.draw(indexedSurface);dispatchToyOptions?.();
      dispatchCamera?.();dispatchHelp?.();dispatchFullScreen?.();dispatchMenuBar?.();
      if(dispatchQuit?.()){owed=0;break;}
      dispatchNewEggs?.();dispatchDemoEgg?.();dispatchEggName();dispatchEggInfo();
     }
     if(owed>=period)owed%=period;
     if(latest){if(shown){unshown=null;paint(latest);}else unshown=latest;}
    }
    if(last===null||time>last)last=time;
   }
   // A shown page saves what is in play now and then too (the creature that is out, the tray shown, the Shelf's
   // place): a browser that crashes or is killed sends no leave event, and without this the whole visit was lost.
   const shownCheckpoint=createOddballzShownCheckpoint(()=>releaseProfiles?.checkpointNow?.());
   const tick=whilePlaying(time=>{advance(time,true);shownCheckpoint(time);requestFrame(tick);});
   const ticker=createTicker(win,whilePlaying(()=>{
    if(!hidden())return;
    const time=now();advance(time,false);
    if(time-checkpointed>=ODDBALLZ_HIDDEN_CHECKPOINT_MS){checkpointed=time;releaseProfiles?.checkpointHidden?.();}
   }),{period:()=>gameSpeed.rate===0?ODDBALLZ_HIDDEN_CHECKPOINT_MS:gameSpeed.period});
   const unsubscribeSpeed=gameSpeed.subscribe((speed,previous)=>{
    if(speed==='pause'||previous==='pause'){owed=0;last=now();}
    if(hidden()){ticker.stop();ticker.start();}
   });
   lifetime.signal.addEventListener('abort',unsubscribeSpeed,{once:true});
   const visibilityChanged=whilePlaying(()=>{
    if(hidden()){checkpointed=now();ticker.start();return;}
    ticker.stop();
    const latest=unshown;unshown=null;
    if(latest&&latest.surface===indexedSurface)paint(latest);
   });
   doc.addEventListener?.('visibilitychange',visibilityChanged);
   lifetime.signal.addEventListener('abort',()=>{ticker.stop();doc.removeEventListener?.('visibilitychange',visibilityChanged);},{once:true});
   if(hidden())visibilityChanged();
   requestFrame(tick);
   bindOddballzRateOverlay(doc,t,rateOverlay,()=>({frames:presented,ticks:playpen.updates}),lifetime.signal);
  }
 }catch(error){stop(error);}
}
// The page's dialogs as windows over a running game: no menu or window stops it. Every
// dialog is opened with show(), never showModal(): nothing behind it is made inert, the playpen keeps its updates and a
// press beside a dialog is the playpen's. What a modal dialog gave is kept here for all of them:
// - the order: the dialog opened or pressed last is on top (--odd-layer; style.css gives it as the z-index), and each
//   is closed on its own; nothing closes at a press outside it (as Petz 5's panels). The layers are 2 to 9, under the
//   menu bar's drop-downs (10: shared/browser-application-menu-platform.js), which stay over every dialog;
// - Escape: the cancel request a modal dialog gets from the browser, sent to the dialog that has the keyboard, or to the
//   top one when the stage has it. Its own cancel listener answers (Cancel, or nothing while it is saving); a dialog
//   without one closes. A dialog that handles Escape itself (Toy Options, the Photo dialog), an open menu, the Sound
//   Options panel and the Help's windows (help.js) are before this.
// Keys typed in a dialog do nothing in the playpen: the playpen's keys are taken from the stage or the page alone
// (bindOddballzCameraKey) and the bar's from outside dialogs (bindOddballzMenubar).
export const ODDBALLZ_DIALOG_LAYER=2,ODDBALLZ_DIALOG_LAYERS=8;
// A window made after the page was mounted (File > Back Up... and Restore...: the shared transfer window) joins the
// order of its document's dialogs. So does the Help's layer (help.js), which is no dialog: it is open while its
// data-help-open is "true", it closes on its own cancel request, and style.css gives it its place in the order.
const oddballzDialogOrders=new WeakMap();
export function watchOddballzDialog(dialog){oddballzDialogOrders.get(dialog?.ownerDocument)?.watch(dialog);}
export function manageOddballzDialogs(doc){
 const view=doc?.defaultView;
 if(!view?.MutationObserver||typeof doc.querySelectorAll!=='function')return null;
 const stack=[];
 // More dialogs than layers (never seen): the lowest ones share the first layer.
 const order=()=>{
  const shared=Math.max(0,stack.length-ODDBALLZ_DIALOG_LAYERS);
  for(const [at,dialog] of stack.entries())dialog.style.setProperty('--odd-layer',String(ODDBALLZ_DIALOG_LAYER+Math.max(0,at-shared)));
 };
 function raise(dialog){
  if(stack.at(-1)===dialog)return;
  const at=stack.indexOf(dialog);
  if(at>=0)stack.splice(at,1);
  stack.push(dialog);order();
 }
 function drop(dialog){
  const at=stack.indexOf(dialog);
  if(at<0)return;
  stack.splice(at,1);dialog.style.removeProperty('--odd-layer');order();
 }
 const isOpen=dialog=>dialog.open??dialog.dataset?.helpOpen==='true';
 const sync=dialog=>{if(isOpen(dialog))raise(dialog);else drop(dialog);};
 const watch=new view.MutationObserver(records=>{for(const {target} of records)sync(target);});
 const join=dialog=>{
  watch.observe(dialog,{attributes:true,attributeFilter:['open','data-help-open']});
  dialog.addEventListener('pointerdown',()=>{if(isOpen(dialog))raise(dialog);},true);
  sync(dialog);
 };
 for(const dialog of doc.querySelectorAll('dialog'))join(dialog);
 doc.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||event.repeat)return;
  const bar=doc.getElementById('oddballz-menubar');
  if(bar&&oddballzMenuOpen(bar))return;
  const dialog=event.target?.closest?.('dialog[open]')??stack.at(-1);
  if(!dialog||!isOpen(dialog))return;
  event.preventDefault();
  if(dialog.dispatchEvent(new view.Event('cancel',{cancelable:true})))dialog.close?.();
 });
 const order_=()=>stack.slice();
 oddballzDialogOrders.set(doc,{watch:join});
 return{raise,order:order_,watch:join};
}
// The game page's own parts for a document: the frame (shared/browser-game-page.js, filling the browser window) with
// the game window in its game area, the notices over the game, and the report windows both games share
// (reports-page.js): fail(error, text) opens the crash popup over the stopped playpen with that sentence and the
// report's Copy, Download and Send; recovered(error, where), an error the page went on after (port addition), opens its
// calm form under the shared rules (once for each kind of error, one at a time, never over the crash popup, which closes
// it). Options > Online Options... and Help > Report a Bug... are bound here; playing() says the playpen is up, which
// offers Report a Bug.... phase(): the page's phase, for a failure the one it failed in.
function createOddballzPageFrame(doc,t,win,{fetch,phase}={}){
 const preferenceStorage=oddballzPreferenceStorage(win);
 const selectedLoadingPicture=readSelectedLoadingScreen(preferenceStorage,ODDBALLZ_LOADING_PICTURE_NAME);
 const customLoading=selectedLoadingPicture?{
  game:'oddballz',
  name:selectedLoadingPicture,
  async loadBytes(name){
   let store=null;
   try{
    store=await openOddballzLocalFilesStore({indexedDB:win?.indexedDB??null,create:false});
    const file=await store.read(localFileKey(LOADING_SCREEN_FOLDER,name));
    return file?.bytes??null;
   }catch{return null;}
   finally{try{store?.close();}catch{}}
  },
 }:null;
 const frame=createBrowserGameFrame(doc,{t,gameLabel:t('oddballz.windowTitle.empty'),icon:'/oddballz/icons/icon-192.png',loadingPicture:'/oddballz/loading.jxl',loadingBarBottom:'5.8%',loadingBarInset:'6.5%',loadingTips:ODDBALLZ_LOADING_TIPS,loadingTipStorage:preferenceStorage,loadingTipKey:'splash-tip-index',customLoading,fill:true}),game=doc.getElementById('oddballz-window');
 frame.workspace.append(game);game.hidden=false;frame.page.append(frame.viewport);doc.body.prepend(frame.page);
 const phoneView=createOddballzPhoneView({doc,win,game,box:doc.getElementById('oddballz-stage'),canvas:doc.getElementById('oddballz-playpen'),storage:oddballzPreferenceStorage(win),t});
 const notices=createBrowserGameStatus({status:doc.createElement('p'),viewport:frame.viewport});notices.hide();
 const reports=createOddballzReports(doc,{t,win,storage:oddballzPreferenceStorage(win),area:frame.workspace,fetch,phase,notice:notices.show});
 const rows=bindOddballzReportRows(doc,reports,{changed:()=>syncOddballzMenubar(doc)});
 frame.start.addEventListener('click',()=>reports.breadcrumb('run'));
 return{...frame,phoneView,notice:notices.show,recovered:reports.recovered,fail:reports.fail,playing:rows.playing,closeOnline:reports.closeOnline};
}
// The page's plain text of a failure, where no failure window can be made (showOddballzPlainFailure): the game, the
// time, the browser, the page, and the error with its message, its stack and what caused it. Firefox's stack holds no
// message, so the message is always written out.
export function oddballzFailureReport(win,error){
 const lines=['Oddballz',new Date().toISOString(),String(win?.navigator?.userAgent??''),String(win?.location?.href??'')];
 for(let cause=error,depth=0;cause!=null&&depth<4;cause=cause.cause,depth++){
  const said=String(cause),stack=typeof cause.stack==='string'?cause.stack:'';
  lines.push((depth?'Caused by: ':'')+said);
  if(stack)lines.push(stack.startsWith(said)?stack.slice(said.length).replace(/^\r?\n/,''):stack);
 }
 return lines.join('\n');
}
// A start that fails before the page is up (mountOddballzPage throws): said in the crash popup with the reason and its
// report (reports-page.js) and, where that popup cannot be made either, as plain text on the page. Never in the console
// alone.
export function showOddballzStartFailure(doc,error,{t=null,win=globalThis.window??null}={}){
 suppressBrowserContextMenu(win??doc);
 globalThis.console?.error(error);
 try{
  t??=createBrowserI18n().t;
  createOddballzReports(doc,{t,win,storage:oddballzPreferenceStorage(win),phase:()=>'starting'}).fail(error,t('oddballz.playpenError')+' '+String(error?.message??error));
 }catch{showOddballzPlainFailure(doc,error,win);}
}
function showOddballzPlainFailure(doc,error,win){
 const note=doc.createElement('pre');
 note.setAttribute('role','alert');note.style.whiteSpace='pre-wrap';
 note.textContent='Oddballz could not start. '+String(error?.message??error)+'\n\n'+oddballzFailureReport(win,error);
 doc.body.append(note);
}
// The page, from its first picture to the playpen. Mounted: the game window with its menu bar (File alone, until the
// playpen gives the other menus their rows) and, over its middle, the start button. Pressed (the press also wakes the
// sound): the loading line takes the button's place and says how many of the bundle's files are in, until the playpen
// is up. The playpen is made only then, in a game window that has had its size since the page was mounted, so nothing
// that comes later changes the stage's box but the player's own resize of the browser window. A start or a playpen that fails opens the failure window with the reason;
// a server without the Oddballz art says so in the game window and is no failure.
// When the loading line is done the Welcome page opens (welcome-page.js: Petz 5's Welcome page with Oddballz's changelog),
// over the playpen, which is running: no dialog of this page stops it.
export function bindOddballzDesktopUpdate(doc,win,phase,onError,t=null){
 return bindDesktopUpdate(win,{phase,busy:()=>Boolean(oddballzBackupOf(doc)?.busy),
  finish:()=>finishOddballzDesktopVisit(doc),onError,
  menuBar:()=>doc.getElementById('oddballz-menubar'),t});
}
export async function mountOddballzPage(doc,options={}){
 const t=options.t??createBrowserI18n().t,win=options.win===undefined?globalThis.window??null:options.win;
 suppressBrowserContextMenu(win??doc);
 // The dialogs take their classic windows before anything opens one; the elements and their listeners are unchanged.
 dressOddballzDialogs(doc,t);
 manageOddballzDialogs(doc);
 const welcome=bindOddballzWelcome(doc,{t,win,fetch:options.fetch});
 // The page's phase; a report of a failure names the phase it failed in (failedFrom).
 let phase='idle',failedFrom='idle';
 const frame=options.frame??createOddballzPageFrame(doc,t,win,{fetch:options.fetch,phase:()=>phase==='failed'?failedFrom:phase}),{start,progress,label,overlay}=frame;
 oddballzNotices.set(doc,frame.notice);
 // An uncaught error outside the playpen's own updates (those stop it: onFailure below) leaves the page running: the
 // failure window's calm form says it (frame.recovered). An error event without an error (the browser's ResizeObserver
 // loop notice, a script of another origin) has nothing to report.
 if(typeof win?.addEventListener==='function'){
  win.addEventListener('error',event=>{if(event.error!=null&&phase!=='failed')frame.recovered?.(event.error,'page error');});
  win.addEventListener('unhandledrejection',event=>{if(phase!=='failed')frame.recovered?.(event.reason,'unhandled rejection');});
 }
 const menuBarNode=doc.getElementById('oddballz-menubar');
 const controls=()=>{
  const pregame=phase==='idle'||phase==='loading';
  start.hidden=start.disabled=phase!=='idle';overlay.style.display=start.hidden&&progress.hidden?'none':'flex';
  overlay.style.top=pregame?'22px':'0';
  if(menuBarNode?.style)menuBarNode.style.zIndex=pregame?'10001':'';
 };
 const showProgress=(text,fraction=null)=>{if(frame.setLoading)frame.setLoading(text,{splash:true,fraction});else{label.textContent=text;progress.hidden=false;}controls();};
 let pregameLocalFiles=null;
 const closePregamePanels=(except=null)=>{
  if(phase==='playing')return;
  if(except!=='local-files')pregameLocalFiles?.close?.();
  if(except!=='photos'){const photosDialog=doc.getElementById('oddballz-photos');if(photosDialog?.open)photosDialog.close();}
  if(except!=='online')frame.closeOnline?.();
 };
 async function launch(event){
  if(phase!=='idle'||desktopUpdate.pending)return;
  closePregamePanels();
  phase='loading';showProgress(t('progress.files'));
  const onFailure=(error,duringPlay)=>{
   failedFrom=phase;phase='failed';progress.hidden=true;controls();
   if(error?.missing)return;
   // A failure window that cannot be opened leaves the reason on the page as plain text.
   try{frame.fail(error,duringPlay?t('oddballz.playpenStopped',{reason:String(error?.message??error)}):t('oddballz.playpenError')+' '+String(error?.message??error));}
   catch(second){globalThis.console?.error(second);showOddballzPlainFailure(doc,error,win);}
  };
  // The playpen reports its own failures (onFailure). One raised before it can (nothing known does) is said the same
  // way, so a start never ends on the loading line with only a console error.
  // The deployment's limit of creatures out is asked for at the press and never waited for: the playpen takes the
  // answer that is there when it is made, after the bundle's files, and the default when none has come.
  const desktop=win?.__REFRAMED_DESKTOP__===true;
  let most=desktop?ODDBALLZ_UNITS_LIMIT:ODDBALLZ_UNITS_DEFAULT;
  if(!desktop)oddballzMostCreatures(options.fetch).then(value=>{most=value;});
  try{
   // toyCopies (toy-copies.js): the page's Shelf hands a toy out again while that toy is out.
   await mountOddballzPlaypen(doc,{...options,t,win,gesture:event??null,creatures:()=>most,toyCopies:true,recovered:frame.recovered,phoneView:frame.phoneView,
    getAlbum:pregameAlbum,refreshPhotos:pregamePhotos,beforeLocalFiles:()=>pregameFiles?.abort(),
    onProgress:({files,bytes})=>{if(phase==='loading'){const fraction=bytes?.total>0?bytes.loaded/bytes.total:files.count>0?files.done/files.count:null;showProgress(t('oddballz.progress.load',{done:files.done,count:files.count,loaded:(bytes.loaded/1048576).toFixed(1)}),fraction);}},
    onFailure});
  }catch(error){
   globalThis.console?.error(error);
   if(phase!=='failed')onFailure(error,false);
   return;
  }
  if(phase==='loading'){phase='playing';progress.hidden=true;controls();frame.playing?.();void welcome?.open();}
 }
 // File > File Manager..., Picture Gallery..., Back Up... and Restore... are there from the first picture, matching Petz and Babyz.
 let albumPromise;
 const pregameAlbum=()=>albumPromise??=import('./photo-gallery-data.js')
  .then(({createOddballzPhotoGallery})=>createOddballzPhotoGallery({indexedDB:win?.indexedDB}))
  .catch(error=>{albumPromise=undefined;throw error;});
 const pregamePhotos=bindOddballzPhotoLibrary(doc,win,t,pregameAlbum);
 const pregameFiles=typeof AbortController==='function'?new AbortController():null;
 pregameLocalFiles=bindOddballzLocalFiles(doc,null,t,{win,storage:oddballzPreferenceStorage(win),signal:pregameFiles?.signal,
  open:storeOptions=>openOddballzLocalFilesStore({indexedDB:win?.indexedDB??null,...storeOptions}),
  download:win?.File?({name,bytes})=>startBrowserBackupDownload(win,new win.File([bytes],name,{type:'application/octet-stream'})):null});
 // Before the playpen starts, switching between pre-game panels closes the previous one so none gets trapped behind another.
 const pregameOptions=pregameFiles?{capture:true,signal:pregameFiles.signal}:{capture:true};
 for(const [id,kind] of [['oddballz-local-files','local-files'],['oddballz-photos-open','photos'],['oddballz-online','online'],['oddballz-backup','transfer'],['oddballz-restore','transfer']]){
  doc.getElementById(id)?.addEventListener('click',()=>closePregamePanels(kind),pregameOptions);
 }
 bindOddballzBackup(doc,t,{win,notice:frame.notice,onDialog:watchOddballzDialog});
 const desktopUpdate=bindOddballzDesktopUpdate(doc,win,()=>phase,
  error=>frame.notice(t('oddballz.profileSaveFailed',{reason:String(error?.message??error)}),'alert'),t);
 bindOddballzMenubar(doc,t,win);
 desktopUpdate.sync();
 if(win?.__REFRAMED_DESKTOP__!==true){
  watchServerUpdate({view:win,game:'oddballz',fetch:options.fetch,onUpdate:()=>{
   if(phase!=='failed')frame.notice(t('update.available'),'status',{duration:15000});
  }});
 }
 start.addEventListener('click',launch);controls();
 if(options.autoStart===true||win?.__REFRAMED_DESKTOP__===true)void launch();
 await mountOddballzShell(doc,{...options,t});
 // Said once, here: a browser that keeps no option (oddballzOptionsNotice).
 const optionsNotice=oddballzOptionsNotice(doc,t,win);
 if(optionsNotice)frame.notice(optionsNotice,'status',{duration:12000});
 return Object.freeze({start:launch,snapshot:()=>({phase,loading:progress.hidden?null:label.textContent})});
}
if(globalThis.document)try{await mountOddballzPage(document,{autoStart:true});}catch(error){showOddballzStartFailure(document,error);}
