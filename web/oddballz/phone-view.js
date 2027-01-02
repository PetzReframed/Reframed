import {BROWSER_BACK_UP_NOW} from '../shared/browser-back-up-now.js';
import {createBrowserMobileControls} from '../shared/browser-mobile-controls.js';
import {BROWSER_TOUCH_COLUMN,browserMobilePlacement} from '../shared/browser-mobile-layout.js';
import {createBrowserPhoneView} from '../shared/browser-phone-view.js';
import {browserStageLayout} from '../shared/browser-stage-layout.js';
import {ODDBALLZ_MIN_STAGE} from './playpen.js';

// Leave room above the Shelf for returning a held creature to the funnel.
// The original minimum window puts the Shelf against the top edge.
const FIT_STAGE=Object.freeze({width:640,height:480});
const PINCH_THRESHOLD=12,PAN_THRESHOLD=10,EDGE=28,EDGE_STEP=8;

// Fit a complete playpen, or let its logical boundaries follow the phone.
// Magnification affects only presentation, never the world's size or update rate.
export function oddballzPhoneLayout(width,height,mode,zoom=1){
 const native=browserStageLayout(width,height,{minimum:ODDBALLZ_MIN_STAGE});
 const stage=mode==='native'?native.stage:{...FIT_STAGE};
 const base=mode==='native'?native.scale:Math.min(width/stage.width,height/stage.height);
 const scale=base*zoom;
 return{stage,zoom,scale,css:{width:stage.width*scale,height:stage.height*scale}};
}

export function createOddballzPhoneView({doc,win,game,box,canvas,storage,t}){
 if(!doc.defaultView)doc.defaultView=win;
 const setting=createBrowserPhoneView({storage,key:'phone-room-view'}),bar=doc.createElement('div');
 bar.dataset.phoneControls='true';bar.dataset.touchBar='true';
 Object.assign(bar.style,{flex:'none',display:'none',padding:'8px',boxSizing:'border-box'});bar.hidden=true;game.appendChild(bar);
 let zoom=1,active=false,sideColumn=false,last=null,changed=()=>{},cancel=()=>{},holding=()=>false;
 const menubar=doc.getElementById?.('oddballz-menubar')??null;
 const backUpCmd=()=>doc.getElementById?.('oddballz-backup')??null;

 let mobile=null;
 mobile=createBrowserMobileControls({
  container:game,
  controls:bar,
  i18n:{t},
  onRoomMode:value=>setting.set(value),
  onZoomLevel:value=>{cancel();zoom=Math.max(1,Math.min(4,Number(value)||1));refresh();changed();},
  onBackUp:()=>{const cmd=backUpCmd();if(cmd&&!cmd.disabled)cmd.click();},
  onChange:()=>{if(mobile)syncFileIcons();},
 });

 function syncFileIcons(){
  if(!mobile?.backUp)return;
  const cmd=backUpCmd();
  const canBackUp=Boolean(active&&cmd&&!cmd.hidden);
  mobile.backUp.dataset.portCommand=BROWSER_BACK_UP_NOW.kind;
  mobile.backUp.hidden=!canBackUp;
  mobile.backUp.style.display=canBackUp?'':'none';
  if(cmd){
   mobile.backUp.disabled=Boolean(cmd.disabled);
   const label=t('backup.now')||'Download a backup';
   mobile.backUp.title=label;
   mobile.backUp.setAttribute?.('aria-label',label);
  }
  mobile.showFiles();
  for(const icon of menubar?.querySelectorAll?.('[data-port-command]')??[]){
   icon.style.display=active?'none':'';
  }
 }

 function applyPlacement(){
  const vw=Number(win.innerWidth)||1024,vh=Math.max(120,(Number(win.innerHeight)||768)-26);
  const placement=browserMobilePlacement(vw,vh,{bar:active,shownHeight:FIT_STAGE.height,stageWidth:FIT_STAGE.width});
  const nextSide=Boolean(active&&placement.side);
  if(nextSide!==sideColumn){
   sideColumn=nextSide;
   if(sideColumn){
    Object.assign(game.style,{display:'grid',gridTemplateColumns:`minmax(0, 1fr) ${BROWSER_TOUCH_COLUMN}px`,gridTemplateRows:'auto minmax(0, 1fr)'});
    if(menubar)menubar.style.gridColumn='1 / -1';
    Object.assign(bar.style,{width:`${BROWSER_TOUCH_COLUMN}px`,maxHeight:'100%',overflowY:'auto'});
   }else{
    Object.assign(game.style,{display:'',gridTemplateColumns:'',gridTemplateRows:''});
    if(menubar)menubar.style.gridColumn='';
    Object.assign(bar.style,{width:'',maxHeight:'35dvh',overflowY:'auto'});
   }
  }else if(active&&!sideColumn&&!bar.style.maxHeight){
   bar.style.maxHeight='35dvh';bar.style.overflowY='auto';
  }
 }

 function refresh(){
  const next=Boolean(mobile.capable&&Number(win.innerWidth)<1056);
  if(!next||!active){zoom=1;last=null;}
  const wasActive=active;
  active=next;
  bar.hidden=!active;
  bar.style.display=active?'flex':'none';
  applyPlacement();
  mobile.setPhoneView(active?{mode:setting.mode,zoom}:null);
  syncFileIcons();
  box.style.overflow='hidden';
  canvas.style.touchAction='none';
  if(wasActive&&!active){box.scrollLeft=0;box.scrollTop=0;}
 }

 // Two-finger pinch-to-zoom and two-finger pan directly on the stage, matching Petz Reframed.
 // Stationary quick two-finger taps pass through undisturbed for classic secondary-finger clicks.
 const fingers=new Map();
 let gesture=null,edgeTimer=null;
 const span=()=>{
  const [a,b]=[...fingers.values()];
  return{distance:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 };
 const stopEdge=()=>{if(edgeTimer!==null){win.clearInterval?.(edgeTimer);edgeTimer=null;}};
 const updateEdge=()=>{
  if(!active||zoom<=1||fingers.size!==1||gesture||!holding()){stopEdge();return;}
  const finger=fingers.values().next().value;
  const r=box.getBoundingClientRect?.();
  if(!r?.width||!r?.height){stopEdge();return;}
  const dx=finger.x<r.left+EDGE?-EDGE_STEP:finger.x>r.right-EDGE?EDGE_STEP:0;
  const dy=finger.y<r.top+EDGE?-EDGE_STEP:finger.y>r.bottom-EDGE?EDGE_STEP:0;
  if(!dx&&!dy){stopEdge();return;}
  if(edgeTimer===null&&typeof win.setInterval==='function'){
   edgeTimer=win.setInterval(()=>{
    if(!active||zoom<=1||fingers.size!==1||gesture||!holding()){stopEdge();return;}
    const f=fingers.values().next().value,rect=box.getBoundingClientRect?.();
    if(!f||!rect)return;
    const sx=f.x<rect.left+EDGE?-EDGE_STEP:f.x>rect.right-EDGE?EDGE_STEP:0;
    const sy=f.y<rect.top+EDGE?-EDGE_STEP:f.y>rect.bottom-EDGE?EDGE_STEP:0;
    if(!sx&&!sy){stopEdge();return;}
    box.scrollLeft=Math.max(0,box.scrollLeft+sx);
    box.scrollTop=Math.max(0,box.scrollTop+sy);
   },30);
  }
 };

 const onPointerDown=e=>{
  if(!active||e.pointerType!=='touch')return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===2){
   stopEdge();
   if(holding()){gesture=null;return;}
   const s=span();
   const origins=new Map([...fingers.entries()].map(([id,pt])=>[id,{x:pt.x,y:pt.y}]));
   gesture={active:false,startDist:s.distance,startX:s.x,startY:s.y,lastX:s.x,lastY:s.y,startZoom:zoom,origins};
  }
 };
 const onPointerMove=e=>{
  if(!active||e.pointerType!=='touch'||!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===1&&!gesture){updateEdge();return;}
  if(fingers.size<2||!gesture)return;
  if(!gesture.active&&holding()){gesture=null;return;}
  const s=span();
  const pinchDelta=Math.abs(s.distance-gesture.startDist);
  const panDelta=Math.hypot(s.x-gesture.startX,s.y-gesture.startY);
  const bothMoved=[...gesture.origins.entries()].every(([id,orig])=>{
   const cur=fingers.get(id);
   return cur&&Math.hypot(cur.x-orig.x,cur.y-orig.y)>=6;
  });
  if(!gesture.active&&bothMoved&&(pinchDelta>PINCH_THRESHOLD||(zoom>1&&panDelta>PAN_THRESHOLD))){
   gesture.active=true;
   cancel();
   for(const id of fingers.keys()){
    const cancelEv=new Event('pointercancel',{bubbles:true});
    cancelEv.pointerId=id;cancelEv.pointerType='touch';cancelEv.viewGesture=true;
    doc.dispatchEvent?.(cancelEv);
   }
  }
  if(!gesture.active)return;
  e.preventDefault?.();
  e.stopImmediatePropagation?.();
  const nextZoom=Math.max(1,Math.min(4,Number((gesture.startZoom*s.distance/gesture.startDist).toFixed(3))));
  const dx=s.x-gesture.lastX,dy=s.y-gesture.lastY;
  gesture.lastX=s.x;gesture.lastY=s.y;
  if(Math.abs(nextZoom-zoom)>=0.01){
   zoom=nextZoom;
   mobile.setPhoneView({mode:setting.mode,zoom});
   changed();
  }
  if(zoom>1){
   box.scrollLeft=Math.max(0,box.scrollLeft-dx);
   box.scrollTop=Math.max(0,box.scrollTop-dy);
  }
 };
 const onPointerEnd=e=>{
  if(e.pointerType!=='touch'||!fingers.has(e.pointerId))return;
  const wasGesture=Boolean(gesture?.active);
  fingers.delete(e.pointerId);
  if(fingers.size<2)gesture=null;
  if(fingers.size===0)stopEdge();
  if(wasGesture){
   e.preventDefault?.();
   e.stopImmediatePropagation?.();
  }
 };

 canvas.addEventListener?.('pointerdown',onPointerDown,true);
 canvas.addEventListener?.('pointermove',onPointerMove,true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener?.(type,onPointerEnd,true);

 const cmdObserver=menubar&&typeof win.MutationObserver==='function'
  ?new win.MutationObserver(()=>syncFileIcons())
  :null;
 if(cmdObserver){
  const commands=doc.getElementById?.('oddballz-commands');
  if(commands)cmdObserver.observe(commands,{attributes:true,subtree:true,attributeFilter:['hidden','disabled']});
 }

 const resized=()=>{cancel();refresh();changed();};
 const unsubscribe=setting.subscribe(()=>{cancel();zoom=1;last=null;box.scrollLeft=0;box.scrollTop=0;refresh();changed();});
 win.addEventListener?.('resize',resized);refresh();
 return{
  mobile,
  connect(onChange,onCancel,isHolding=()=>false){changed=onChange;cancel=onCancel;holding=isHolding;syncFileIcons();},
  layout(width,height){refresh();return active?oddballzPhoneLayout(width,height,setting.mode,zoom):null;},
  place(layout,width,height){
   if(!active){box.scrollLeft=0;box.scrollTop=0;return;}
   const w=layout.css.width,h=layout.css.height,left=Math.max(0,(width-w)/2),top=Math.max(0,(height-h)/2);
   canvas.style.left=left+'px';canvas.style.top=top+'px';
   if(last&&(last.w!==w||last.h!==h||last.width!==width||last.height!==height)){
    box.scrollLeft=Math.max(0,Math.min(w-width,(box.scrollLeft+last.width/2-last.left)/last.w*w+left-width/2));
    box.scrollTop=Math.max(0,Math.min(h-height,(box.scrollTop+last.height/2-last.top)/last.h*h+top-height/2));
   }
   last={w,h,width,height,left,top};
  },
  dispose(){
   stopEdge();
   cmdObserver?.disconnect();
   unsubscribe();
   win.removeEventListener?.('resize',resized);
   canvas.removeEventListener?.('pointerdown',onPointerDown,true);
   canvas.removeEventListener?.('pointermove',onPointerMove,true);
   for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.removeEventListener?.(type,onPointerEnd,true);
   for(const icon of menubar?.querySelectorAll?.('[data-port-command]')??[])icon.style.display='';
   Object.assign(game.style,{display:'',gridTemplateColumns:'',gridTemplateRows:''});
   if(menubar)menubar.style.gridColumn='';
   mobile.dispose();
   bar.remove();
   box.style.overflow='hidden';canvas.style.touchAction='none';box.scrollLeft=0;box.scrollTop=0;
  },
 };
}
