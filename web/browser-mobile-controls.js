// Page-owned touch controls; gameplay keeps its native left/right button semantics.
// The bar sits outside the game (browser-mobile-layout.js places it below or beside it), so it never covers
// the play area. Its labels cannot be selected, and the selected mode and a held arrow are shown filled.
const PRESSED={background:'#285b60',color:'#fff'},RELEASED={background:'',color:''};
export function createBrowserMobileControls({container,controls,i18n,onArrow=null,onChange=null}){
 const t=(key,fallback)=>i18n?.t(key)??fallback;
 const doc=container.ownerDocument,group=doc.createElement('div'),buttons=new Map();let mode='interact';
 const press=(button,on)=>{button.setAttribute('aria-pressed',String(on));Object.assign(button.style,on?PRESSED:RELEASED);};
 // In a row the group is as wide as its buttons; in the narrow column beside the game each button fills its line.
 group.setAttribute('role','group');group.setAttribute('aria-label',t('mobile.controls','Touch interaction'));group.dataset.mobileControls='true';Object.assign(group.style,{display:'flex',gap:'8px',flexWrap:'wrap',alignItems:'flex-start',width:'fit-content',maxWidth:'100%',userSelect:'none',webkitUserSelect:'none',webkitTouchCallout:'none'});
 function setMode(value){if(!['interact','lift'].includes(value))throw TypeError('Unknown touch interaction mode.');mode=value;lifting=null;container.setAttribute('data-touch-mode',mode);for(const [key,button]of buttons)press(button,key===mode);}
 for(const [key,label]of [['interact','Interact'],['lift','Lift / right-click']]){const button=doc.createElement('button');button.type='button';button.textContent=t('mobile.'+key,label);Object.assign(button.style,{minHeight:'44px',minWidth:'88px',flex:'1 1 auto',touchAction:'manipulation'});button.addEventListener('click',()=>setMode(key));buttons.set(key,button);group.appendChild(button);}
 let expanded=false,lifting=null;const pointers=new Map();
 function releaseArrows(){for(const [id,{button,code}]of pointers){pointers.delete(id);press(button,false);if(button.hasPointerCapture?.(id))button.releasePointerCapture(id);onArrow?.(code,false);}}
 if(onArrow){
  // A cross: up over down, left and right beside the empty middle.
  const toggle=doc.createElement('button'),pad=doc.createElement('div');toggle.type='button';toggle.textContent=t('mobile.arrows','Arrow keys');toggle.setAttribute('aria-expanded','false');Object.assign(toggle.style,{minHeight:'44px',flex:'1 1 auto',touchAction:'manipulation'});pad.hidden=true;pad.setAttribute('role','group');pad.setAttribute('aria-label',t('mobile.arrows.help','Hold an arrow to drive the Red Toy Car'));Object.assign(pad.style,{display:'none',gridTemplateColumns:'repeat(3, 44px)',gridTemplateRows:'repeat(3, 44px)',gap:'4px'});
  toggle.title=t('mobile.arrows.help','Hold an arrow to drive the Red Toy Car');toggle.addEventListener('pointerdown',e=>e.preventDefault());
  toggle.addEventListener('click',()=>{expanded=!expanded;if(!expanded)releaseArrows();toggle.setAttribute('aria-expanded',String(expanded));pad.hidden=!expanded;pad.style.display=expanded?'grid':'none';});
  for(const [code,label,glyph,cell]of [[38,'up','↑','1 / 2'],[40,'down','↓','3 / 2'],[37,'left','←','2 / 1'],[39,'right','→','2 / 3']]){
   const button=doc.createElement('button');button.type='button';button.textContent=glyph;button.setAttribute('aria-label',t('mobile.arrow.'+label,label));button.setAttribute('aria-pressed','false');Object.assign(button.style,{minWidth:'44px',minHeight:'44px',padding:'0',gridArea:cell,touchAction:'none',fontSize:'20px'});
   button.addEventListener('pointerdown',e=>{if(e.button!==0||[...pointers.values()].some(p=>p.code===code))return;e.preventDefault();pointers.set(e.pointerId,{button,code});button.setPointerCapture?.(e.pointerId);press(button,true);onArrow(code,true);});
   const release=e=>{const held=pointers.get(e.pointerId);if(held?.button!==button)return;pointers.delete(e.pointerId);press(button,false);if(button.hasPointerCapture?.(e.pointerId))button.releasePointerCapture(e.pointerId);onArrow(code,false);};
   for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,release);
   button.addEventListener('contextmenu',e=>e.preventDefault());pad.appendChild(button);
  }
  group.appendChild(toggle);group.appendChild(pad);
 }
 // Shown where touch is the primary pointer (phones, tablets). A desktop that merely has a touchscreen
 // (fine primary pointer, maxTouchPoints above zero) shows them only once the screen is actually touched.
 // capable is the steadier answer the page layout reserves room by: any sign that the bar may show.
 const view=doc.defaultView,media=view?.matchMedia?.('(pointer: coarse)');let observedTouch=false;
 const capable=()=>observedTouch||media?.matches===true||Number(view?.navigator?.maxTouchPoints)>0;
 const visibility=()=>{const visible=observedTouch||media?.matches===true;group.hidden=!visible;group.style.display=visible?'flex':'none';onChange?.();};
 // Lift is for one gesture: the touch that starts in the game while it is selected keeps the native right
 // button until it ends, then Interact returns. Touches on page controls and menus do not use it up.
 const inGame=target=>container.contains?.(target)===true&&!target.closest?.('button,input,textarea,select,a,[role=menubar],[role=menu]');
 const observe=event=>{
  if(event.pointerType!=='touch')return;
  if(!observedTouch){observedTouch=true;visibility();}
  if(mode!=='lift'||event.isPrimary===false)return;
  if(lifting!==null)setMode('interact');else if(inGame(event.target))lifting=event.pointerId;
 };
 const finish=event=>{if(lifting!==null&&event.pointerId===lifting)setMode('interact');};
 const blur=()=>{releaseArrows();if(lifting!==null)setMode('interact');};
 doc.addEventListener?.('pointerdown',observe,{capture:true});for(const type of ['pointerup','pointercancel'])doc.addEventListener?.(type,finish,{capture:true});
 view?.addEventListener?.('blur',blur);media?.addEventListener?.('change',visibility);
 controls.appendChild(group);setMode('interact');visibility();
 return{setMode,releaseArrows,get mode(){return mode;},get capable(){return capable();},dispose(){releaseArrows();view?.removeEventListener?.('blur',blur);doc.removeEventListener?.('pointerdown',observe,{capture:true});for(const type of ['pointerup','pointercancel'])doc.removeEventListener?.(type,finish,{capture:true});media?.removeEventListener?.('change',visibility);group.remove();container.removeAttribute('data-touch-mode');}};
}
