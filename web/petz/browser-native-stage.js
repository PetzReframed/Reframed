import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeAreaActivation} from './native-area-activation.js';

// The logical desktop the game runs on (port design, docs interface/page-and-windows.md#the-stage), one service
// for its size in every mode. The page arranges itself by what it reports (onStage).
// - room: retain the full drawing desktop and align the logical client to the page's centered crop. Apply a
//   resize at the next update, pulling sprites inside the new visible bounds with the Playpen's clip rule.
// - monitor (Desktop mode) and showcase (the screen saver's showcase): the size the page gives for that mode, taken as
//   the Area is entered (resizeFullscreenStage, native-world-renderer-surfaces.js). The screen, the work area and the
//   main window are all of it, and the main window loses its border and menu bar (setDesktopBounds of
//   browser-application-window-platform.js).
// - playpen: the space the page gives the game, by the Playpen's stage rule (readViewport('playpen'), which
//   shared/browser-mobile-layout.js answers). The main window covers the stage with its border, caption and menu bar,
//   so its client is the stage less those. The work area (Shell +29c..+2a8, what SPI_GETWORKAREA answers) is the stage.
//   The screen (Shell +288..+294, the desktop canvas) is never smaller than 1024 by 768: Petz 5's screen draw port is
//   made for no smaller screen.
// Entering the Playpen applies its stage at once, before the base Area's entry places the toys kept there (at the
// game's start too). Afterwards the page asks again whenever its space may have changed (changed()): what was asked
// since the last update is applied once, at the start of the next update (apply(), from the shell timer 404310), so
// the game keeps its 20 updates a second and no input waits for a resize. Leaving the Playpen puts the room size back
// at once, before the next room is entered, as leaving Desktop mode does.
// A resize of the Playpen sends WM_SIZE, whose FixSpritesOffscreen (4ce3a0) holds the toys and the pets to the new
// client while world.nativePlaypenResize is set (native-alpo-draw-point.js). Between resizes a pet keeps the room's
// world boundary, as in the original, so it may walk past the edge again.
// The game window is Shell +540, read again at each use and used only while it is a window (IsWindow). A Close
// destroys it before the world is taken down (native-application-close.js, then the controller deletion of
// native-application-cleanup.js), so the Playpen's exit at a Close finds no window: the sizes are put back and no window
// is touched, as for Desktop mode's exit then. An apply that finds no window during play applies nothing and says so
// (onWindowGone, the diagnostics). The window a stage was applied to is kept to compare only, so a stage of the same
// size still goes to a window that is not that one.
export const NATIVE_ROOM_STAGE=Object.freeze({width:1024,height:768});
const METRICS=['field288','field28c','field290','field294','field29c','field2a0','field2a4','field2a8'];
export function createBrowserNativeStage({world,canvas,windows,placement,readViewport,roomViewport,onStage=()=>{},onWindowGone=()=>{}}){
 let mode='room',desktopViewport=null,windowed=null,applied=null,appliedTo=null,pending=false;
 let roomClient=null,roomApplied=null,roomArea=null,trialClosed=null;
 const shell=()=>world.getShlGlobals();
 const gameWindow=()=>{const hwnd=shell()?.field540;return hwnd!==null&&hwnd!==undefined&&hwnd!==0&&world.isWindow?.(hwnd)===true?hwnd:null;};
 const screen=()=>{const s=shell();return{width:s.field290-s.field288,height:s.field294-s.field28c};};
 function put(size,work){
  if(canvas.width!==size.width)canvas.width=size.width;
  if(canvas.height!==size.height)canvas.height=size.height;
  const s=shell();[0,0,size.width,size.height,0,0,work.width,work.height].forEach((value,i)=>{s[METRICS[i]]=value;});
 }
 function save(){const s=shell();windowed={width:canvas.width,height:canvas.height,metrics:METRICS.map(key=>s[key])};}
 function restore(){
  const previous=windowed,s=shell();
  if(canvas.width!==previous.width)canvas.width=previous.width;
  if(canvas.height!==previous.height)canvas.height=previous.height;
  previous.metrics.forEach((value,i)=>{s[METRICS[i]]=value;});
  desktopViewport=null;windowed=null;
 }
 // The stage's surfaces follow a changed screen size (48dd40), as resizeFullscreenStage does for Desktop mode.
 function surfaces(before,active=true){
  const now=screen();if(before&&now.width===before.width&&now.height===before.height)return;
  const args=[world.global668e30,active&&!shell().flag2a,active];
  if(world.initializeNativeRendererSurfaces48dd40!==undefined)world.initializeNativeRendererSurfaces48dd40(...args);else createNativeWorldRendererSurfaces(world).initialize(...args);
 }
 // Desktop mode and the showcase (world.setDesktopSceneViewport).
 function setDesktop(active,viewportMode='monitor'){
  if(active===(mode==='monitor'||mode==='showcase'))return;
  if(active){
   world.nativeRoomViewportCropped=false;
   const monitor=readViewport(viewportMode);
   const width=monitor.right-monitor.left,height=monitor.bottom-monitor.top;
   if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||width>32767||height>32767)throw Error('Desktop scene requires a positive monitor size.');
   save();desktopViewport={left:0,top:0,right:width,bottom:height};put({width,height},{width,height});mode=viewportMode;
  }else{restore();mode='room';}
  const hwnd=gameWindow();if(hwnd)windows.setDesktopBounds(hwnd,desktopViewport);
 }
 // The Playpen's entry and exit (world.setNativePlaypenStage, native-playpen-area.js +78 and +7c). Leaving gives the
 // window back the placement it had when the Playpen took it (a room's, or the created window's at a start in the
 // Playpen), and the next room places it from there as every room's entry does (MoveMyWindow +58). The WM_SIZE of
 // that restore leaves the Playpen's own sprites where they are (world.nativePlaypenLeave, native-alpo-draw-point.js).
 function setPlaypen(active){
  if(active){if(mode==='room'){world.nativeRoomViewportCropped=false;mode='playpen';pending=true;apply();}return;}
  if(mode!=='playpen')return;
  mode='room';pending=false;
  if(!applied)return;
  const before=screen();applied=null;appliedTo=null;restore();
  const hwnd=gameWindow();
  if(hwnd){world.nativePlaypenLeave=true;try{placement.setDesktopBounds(hwnd,null);}finally{world.nativePlaypenLeave=false;}}
  surfaces(before);
  onStage({mode:'room'});
 }
 // Use the Playpen's stage while the private Area is current. Its window can
 // grow beyond the home room, so give the trial its own pair of draw ports.
 function openTrial(){
  const previous={mode,desktopViewport,windowed,applied,appliedTo};
  const wide=world.wideRoomActive?.(),cropped=world.nativeRoomViewportCropped,clip=world.nativePlaypenResize;
  const s=shell(),client={...s.field2ac},x=s.field2bc,y=s.field2c0;
  const renderer=world.global668e30,ports={field8:renderer.field8,fieldc:renderer.fieldc};
  function origin(left,top){
   s.field2bc=left;s.field2c0=top;
   const display=world.global663500;
   if(display){display.fieldc=left;display.field10=top;}
  }
  save();
  mode='trial';applied=null;appliedTo=null;pending=true;
  world.nativeRoomViewportCropped=false;
  let finishTrial;
  trialClosed=new Promise(resolve=>{finishTrial=resolve;});
  world.nativeAssetTrial=true;
  origin(0,0);
  renderer.field8=null;renderer.fieldc=null;
  function restoreTrial(){
   surfaces(null,false);
   Object.assign(renderer,ports);
   restore();
   ({desktopViewport,windowed,applied,appliedTo}=previous);
   world.nativeAssetTrial=false;
   trialClosed=null;
   finishTrial();
   world.nativePlaypenResize=clip;
   origin(x,y);
   const hwnd=gameWindow();
   if(hwnd){
    if(wide)windows.setWideRoom(hwnd,true);
    else placement.setDesktopBounds(hwnd,desktopViewport);
   }
   mode=previous.mode;
   Object.assign(s.field2ac,client);
   world.nativeRoomViewportCropped=cropped;
   pending=true;
   onStage(mode==='playpen'?{mode,...applied}:{mode});
  }
  try{if(!apply())throw Error('The Test Pen needs a game window.');}
  catch(error){restoreTrial();throw error;}
  return restoreTrial;
 }
 function apply(){
  if(!pending)return false;
  if(mode==='room'){
   if(world.holdWideRoomFrame?.())return false;
   pending=false;
   if(!roomClient||!gameWindow())return false;
   const bounds=roomBounds(roomClient),before=roomApplied,sameArea=roomArea===world.global66a820;
   Object.assign(shell().field2ac,bounds);
   // A widescreen room's added activity regions keep to the visible bounds (native-wide-room-regions.js).
   world.fitWideRoomRegions?.();
   roomApplied=bounds;roomArea=world.global66a820;
   if(sameArea&&before&&Object.keys(bounds).every(key=>before[key]===bounds[key]))return false;
   // Publication retains pixels outside the logical client. A larger crop must
   // repaint those pixels even when no actor has dirtied the newly visible area.
   if(before&&(bounds.left<before.left||bounds.top<before.top||bounds.right>before.right||bounds.bottom>before.bottom))
    world.global668e30.flag10=1;
   if(world.global66a820&&world.global66a810){
    world.nativeRoomResize=true;
    try{
     if(world.finalizeNativeAreaScene4ce3a0)world.finalizeNativeAreaScene4ce3a0(world.global66a810);
     else createNativeAreaActivation(world).finalize(world.global66a810);
    }finally{world.nativeRoomResize=false;}
   }
   return true;
  }
  if(mode!=='playpen'&&mode!=='trial')return false;
  pending=false;
  const hwnd=gameWindow();if(!hwnd){onWindowGone('apply');return false;}
  const r=readViewport(mode),width=r?.right-r?.left,height=r?.bottom-r?.top;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||width>32767||height>32767)throw Error('The Playpen stage requires a positive size.');
  if(applied?.width===width&&applied?.height===height&&appliedTo===hwnd)return false;
  const before=mode==='trial'&&!applied?null:screen();
  if(!applied&&mode==='playpen')save();
  applied={width,height};appliedTo=hwnd;desktopViewport={left:0,top:0,right:width,bottom:height};
  put({width:Math.max(width,NATIVE_ROOM_STAGE.width),height:Math.max(height,NATIVE_ROOM_STAGE.height)},applied);
  world.nativePlaypenResize=true;
  try{placement.setDesktopBounds(hwnd,desktopViewport);}finally{world.nativePlaypenResize=mode==='trial';}
  surfaces(before);
  onStage({mode,width,height});
  return true;
 }
 function roomBounds(rect){
  const shown=readViewport('room');
  world.nativeRoomViewportCropped=false;
  if(!shown||shown.wide!==(world.wideRoomActive?.()===true)||!(shown.right>shown.left&&shown.bottom>shown.top))return {...rect};
  const bounds={left:Math.min(rect.right-1,rect.left+shown.left),top:rect.top,
   right:Math.min(rect.right,rect.left+shown.right),bottom:Math.min(rect.bottom,rect.top+shown.bottom)};
  world.nativeRoomViewportCropped=Object.keys(bounds).some(key=>bounds[key]!==rect[key]);
  return bounds;
 }
 return{
  // The work area: the stage of Desktop mode, the showcase or the Playpen, else the room's.
  viewport:()=>desktopViewport??roomViewport(),
  desktopViewport:()=>desktopViewport,
  setDesktop,setPlaypen,openTrial,apply,
  // A room download or a fallback to classic can finish during a trial. Run it
  // after the synchronous close has put both the draw ports and the Area back.
  afterTrial:operation=>trialClosed?trialClosed.then(operation):operation(),
  clientRectangle(rect){
   if(mode!=='room')return rect;
   roomClient={...rect};pending=true;return roomBounds(rect);
  },
  changed(){if(mode==='playpen'||mode==='trial'||mode==='room')pending=true;},
  snapshot:()=>({mode,pending,stage:applied?{...applied}:null}),
 };
}
