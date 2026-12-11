import {PHONE_ZOOM_LEVELS} from './browser-phone-view.js';
// Page-owned touch controls; gameplay keeps its native left/right button semantics.
// The bar sits outside the game (browser-mobile-layout.js places it below or beside it), so it never covers
// the play area. Its labels cannot be selected, and a selected button and a held arrow are shown filled.
const PRESSED={background:'#285b60',color:'#fff'},RELEASED={background:'',color:''};
export function createBrowserMobileControls({container,controls,i18n,onArrow=null,onChange=null,onZoom=null,onRoomMode=null,onZoomLevel=null,onSave=null,onBackUp=null}){
 const t=(key,fallback)=>i18n?.t(key)??fallback;
 const doc=container.ownerDocument,view=doc.defaultView,group=doc.createElement('div');let mode='interact';
 const press=(button,on)=>{button.setAttribute('aria-pressed',String(on));Object.assign(button.style,on?PRESSED:RELEASED);};
 const show=(node,on,display='')=>{node.hidden=!on;node.style.display=on?display:'none';};
 const make=(label,parent=group)=>{const button=doc.createElement('button');button.type='button';button.textContent=label;Object.assign(button.style,{minHeight:'44px',flex:'1 1 auto',touchAction:'manipulation'});parent.appendChild(button);return button;};
 // In a row the group is as wide as its buttons; in the narrow column beside the game each button fills its line.
 group.setAttribute('role','group');group.setAttribute('aria-label',t('mobile.controls','Touch interaction'));group.dataset.mobileControls='true';Object.assign(group.style,{display:'flex',gap:'8px',flexWrap:'wrap',alignItems:'flex-start',width:'fit-content',maxWidth:'100%',userSelect:'none',webkitUserSelect:'none',webkitTouchCallout:'none'});
 // One Lift button. Released, a touch is the native left button (interact); pressed, the next touch on the
 // game is the native right button, which lifts a pet and works a toy's right-button action.
 const lift=make(t('mobile.lift','Lift / right-click'));lift.style.minWidth='88px';
 function setMode(value){if(!['interact','lift'].includes(value))throw TypeError('Unknown touch interaction mode.');mode=value;lifting=null;container.setAttribute('data-touch-mode',mode);press(lift,mode==='lift');}
 lift.addEventListener('click',()=>setMode(mode==='lift'?'interact':'lift'));
 // Zoom is offered by the small-screen layout, which owns the magnified view (setZoom): null takes the button
 // away, false and true show it released or pressed.
 let zoom=null;const zoomButton=onZoom?make(t('mobile.zoom','Zoom')):null;
 if(zoomButton){show(zoomButton,false);press(zoomButton,false);zoomButton.addEventListener('click',()=>onZoom());}
 function setZoom(value){value=value===null?null:Boolean(value);if(!zoomButton||value===zoom)return;const resized=(value===null)!==(zoom===null);zoom=value;show(zoomButton,zoom!==null);press(zoomButton,zoom===true);if(resized)onChange?.();}
 let phoneView=null;
 const roomButton=onRoomMode?make(''):null,zoomRow=onZoomLevel?doc.createElement('div'):null;
 if(roomButton){roomButton.dataset.phoneRoomMode='true';show(roomButton,false);roomButton.addEventListener('click',()=>onRoomMode(phoneView?.mode==='native'?'fit':'native'));}
 let zoomOut,zoomReset,zoomIn;
 if(zoomRow){
  zoomRow.dataset.phoneZoom='true';zoomRow.setAttribute('role','group');zoomRow.setAttribute('aria-label',t('mobile.zoom','Zoom'));Object.assign(zoomRow.style,{gap:'4px'});group.appendChild(zoomRow);show(zoomRow,false,'flex');
  zoomOut=make('−',zoomRow);zoomReset=make('100%',zoomRow);zoomIn=make('+',zoomRow);
  zoomOut.setAttribute('aria-label',t('mobile.zoomOut','Zoom Out'));zoomReset.setAttribute('aria-label',t('mobile.zoomReset','Reset Zoom'));zoomIn.setAttribute('aria-label',t('mobile.zoomIn','Zoom In'));
  for(const button of [zoomOut,zoomReset,zoomIn])button.style.minWidth='44px';
  zoomOut.addEventListener('click',()=>onZoomLevel([...PHONE_ZOOM_LEVELS].reverse().find(n=>n<(phoneView?.zoom??1)-0.01)??1));
  zoomReset.addEventListener('click',()=>onZoomLevel(1));
  zoomIn.addEventListener('click',()=>onZoomLevel(PHONE_ZOOM_LEVELS.find(n=>n>(phoneView?.zoom??1)+0.01)??4));
 }
 function setPhoneView(value){
  const resized=Boolean(phoneView)!==Boolean(value);phoneView=value;
  if(roomButton){show(roomButton,Boolean(value)&&value.room!==false);roomButton.textContent=t(value?.mode==='native'?'mobile.nativeRoom':'mobile.scaleToScreen',value?.mode==='native'?'Native Room':'Scale to Screen');press(roomButton,value?.mode==='native');}
  if(zoomRow){show(zoomRow,Boolean(value),'flex');zoomReset.textContent=Math.round((value?.zoom??1)*100)+'%';zoomOut.disabled=(value?.zoom??1)<=1;zoomIn.disabled=(value?.zoom??1)>=4;}
  if(resized)onChange?.();
 }
 // The menu bar's download and save icons (browser-back-up-now.js) are, in phone mode, these two 44-pixel buttons in that
 // order, each a picture span, on a line of their own ([data-mobile-files]) 12 pixels apart: a finger meant for one does
 // not press the other, and the two never wrap apart. They start hidden; the page names them, shows them and keeps their
 // state, then calls showFiles(), which shows their line only while one of them shows. The line follows Zoom, which phone
 // mode also shows. While the Arrow keys pad is open the line steps aside: in the column beside the game of a phone held
 // sideways the pad would otherwise run off the screen. Closing the pad brings it back.
 const files=onSave||onBackUp?doc.createElement('div'):null;if(files){files.dataset.mobileFiles='true';Object.assign(files.style,{gap:'12px',flex:'1 1 auto'});show(files,false,'flex');group.appendChild(files);}
 const icon=handler=>{if(!handler)return null;const button=make('',files),glyph=doc.createElement('span');glyph.setAttribute('aria-hidden','true');button.appendChild(glyph);button.style.minWidth='44px';button.hidden=true;button.addEventListener('click',()=>handler());return button;};
 const backUp=icon(onBackUp),save=icon(onSave),showFiles=()=>{if(files)show(files,[backUp,save,files&&full].some(button=>button&&!button.hidden)&&!(offered&&expanded),'flex');};
 // Full screen hides the browser's bars where the browser allows a page to do that (not on an iPhone).
 // With the icons' line it is that line's last icon (data-port-command full-screen: browser-back-up-now.js draws it).
 const root=doc.documentElement,full=doc.fullscreenEnabled===true&&typeof root?.requestFullscreen==='function'?make(files?'':t('mobile.fullscreen','Full screen'),files??undefined):null;
 if(full&&files){const glyph=doc.createElement('span');glyph.setAttribute('aria-hidden','true');full.appendChild(glyph);full.style.minWidth='44px';full.dataset.portCommand='full-screen';}
 const fullChanged=()=>{const on=doc.fullscreenElement!=null;press(full,on);if(files){const text=t(on?'fullscreen.leave':'mobile.fullscreen',on?'Leave full screen':'Full screen');full.title=text;full.setAttribute('aria-label',text);}};
 if(full){fullChanged();full.addEventListener('click',()=>{void Promise.resolve(doc.fullscreenElement?doc.exitFullscreen():root.requestFullscreen({navigationUI:'hide'})).catch(()=>{});});doc.addEventListener('fullscreenchange',fullChanged);}
 let expanded=false,lifting=null,offered=true,layoutArrows=()=>{};const pointers=new Map();showFiles();
 const arrowHeld=button=>{for(const held of pointers.values())if(held.button===button)return true;return false;};
 function releaseArrow(id,button){
  const held=pointers.get(id);if(held?.button!==button)return;
  pointers.delete(id);
  if(button.hasPointerCapture?.(id))button.releasePointerCapture(id);
  if(!arrowHeld(button)){press(button,false);onArrow(held.code,false);}
 }
 function releaseArrows(){for(const [id,{button}]of pointers)releaseArrow(id,button);}
 if(onArrow){
  // A cross: up over down, left and right beside the empty middle.
  const toggle=make(t('mobile.arrows','Arrow keys')),pad=doc.createElement('div');toggle.setAttribute('aria-expanded','false');pad.hidden=true;pad.setAttribute('role','group');pad.setAttribute('aria-label',t('mobile.arrows.help','Hold an arrow to drive the Red Toy Car'));Object.assign(pad.style,{display:'none',gridTemplateColumns:'repeat(3, 44px)',gridTemplateRows:'repeat(3, 44px)',gap:'4px'});
  toggle.title=t('mobile.arrows.help','Hold an arrow to drive the Red Toy Car');toggle.addEventListener('pointerdown',e=>e.preventDefault());
  layoutArrows=()=>{const open=offered&&expanded;show(toggle,offered);show(pad,open,'grid');showFiles();};
  toggle.addEventListener('click',()=>{expanded=!expanded;if(!expanded)releaseArrows();toggle.setAttribute('aria-expanded',String(expanded));layoutArrows();onChange?.();});
  for(const [code,label,glyph,cell]of [[38,'up','↑','1 / 2'],[40,'down','↓','3 / 2'],[37,'left','←','2 / 1'],[39,'right','→','2 / 3']]){
   const button=doc.createElement('button');button.type='button';button.textContent=glyph;button.setAttribute('aria-label',t('mobile.arrow.'+label,label));button.setAttribute('aria-pressed','false');Object.assign(button.style,{minWidth:'44px',minHeight:'44px',padding:'0',gridArea:cell,touchAction:'none',fontSize:'20px'});
   button.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.has(e.pointerId))return;
    e.preventDefault();const first=!arrowHeld(button);
    pointers.set(e.pointerId,{button,code});button.setPointerCapture?.(e.pointerId);
    if(first){press(button,true);onArrow(code,true);}
   });
   const release=e=>releaseArrow(e.pointerId,button);
   for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,release);
   button.addEventListener('contextmenu',e=>e.preventDefault());pad.appendChild(button);
  }
  group.appendChild(pad);
 }
 // The page offers the arrow keys only while there is something to drive (a Red Toy Car in the room). Taking
 // them away releases held arrows; a pad that was open is open again when they return.
 function setArrows(value){value=Boolean(value);if(value===offered)return;offered=value;if(!offered)releaseArrows();layoutArrows();onChange?.();}
 // Shown where touch is the primary pointer (phones, tablets). A desktop that merely has a touchscreen
 // (fine primary pointer, maxTouchPoints above zero) shows them only once the screen is actually touched.
 // capable is the steadier answer the page layout reserves room by: any sign that the bar may show.
 // Debug Options can force the bar shown or hidden for this page load (setVisible); null returns to the rule above.
 const media=view?.matchMedia?.('(pointer: coarse)');let observedTouch=false,forced=null;
 const shown=()=>forced??(observedTouch||media?.matches===true);
 const capable=()=>forced??(observedTouch||media?.matches===true||Number(view?.navigator?.maxTouchPoints)>0);
 const visibility=()=>{show(group,shown(),'flex');onChange?.();};
 function setVisible(value){forced=value===null?null:Boolean(value);if(forced===false){releaseArrows();setMode('interact');}visibility();}
 // Lift is for one gesture: the touch that starts in the game while it is pressed keeps the native right
 // button until it ends, then the button is released. Touches on page controls and menus do not use it up,
 // and neither does a touch the layout takes for its own two-finger zoom (a pointercancel it marks viewGesture).
 const inGame=target=>container.contains?.(target)===true&&!target.closest?.('button,input,textarea,select,a,[role=menubar],[role=menu]');
 const observe=event=>{
  if(event.pointerType!=='touch')return;
  if(!observedTouch){observedTouch=true;visibility();}
  if(mode!=='lift'||event.isPrimary===false)return;
  if(lifting!==null)setMode('interact');else if(inGame(event.target))lifting=event.pointerId;
 };
 const finish=event=>{if(lifting===null||event.pointerId!==lifting)return;if(event.viewGesture===true)lifting=null;else setMode('interact');};
 const blur=()=>{releaseArrows();if(lifting!==null)setMode('interact');};
 const visibilityChanged=()=>{if(doc.hidden)blur();};
 doc.addEventListener?.('visibilitychange',visibilityChanged);
 doc.addEventListener?.('pointerdown',observe,{capture:true});for(const type of ['pointerup','pointercancel'])doc.addEventListener?.(type,finish,{capture:true});
 view?.addEventListener?.('blur',blur);view?.addEventListener?.('pagehide',blur);media?.addEventListener?.('change',visibility);
 controls.appendChild(group);setMode('interact');visibility();
 return{setMode,releaseArrows,setArrows,setZoom,setPhoneView,setVisible,save,backUp,showFiles,get mode(){return mode;},get visible(){return shown();},get capable(){return capable();},dispose(){releaseArrows();view?.removeEventListener?.('blur',blur);view?.removeEventListener?.('pagehide',blur);doc.removeEventListener?.('visibilitychange',visibilityChanged);doc.removeEventListener?.('pointerdown',observe,{capture:true});for(const type of ['pointerup','pointercancel'])doc.removeEventListener?.(type,finish,{capture:true});if(full)doc.removeEventListener('fullscreenchange',fullChanged);media?.removeEventListener?.('change',visibility);group.remove();container.removeAttribute('data-touch-mode');}};
}
