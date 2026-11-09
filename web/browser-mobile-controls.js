// Page-owned touch controls; gameplay keeps its native left/right button semantics.
export function createBrowserMobileControls({container,controls,i18n,onArrow=null}){
 const t=(key,fallback)=>i18n?.t(key)??fallback;
 const doc=container.ownerDocument,group=doc.createElement('div'),buttons=new Map();let mode='interact';
 // Only the group takes presses: it is as wide as its buttons, and its labels cannot be selected.
 group.setAttribute('role','group');group.setAttribute('aria-label',t('mobile.controls','Touch interaction'));group.dataset.mobileControls='true';Object.assign(group.style,{display:'flex',gap:'8px',flexWrap:'wrap',width:'fit-content',maxWidth:'100%',pointerEvents:'auto',userSelect:'none',webkitUserSelect:'none',webkitTouchCallout:'none'});
 function setMode(value){if(!['interact','lift'].includes(value))throw TypeError('Unknown touch interaction mode.');mode=value;container.setAttribute('data-touch-mode',mode);for(const [key,button]of buttons)button.setAttribute('aria-pressed',String(key===mode));}
 for(const [key,label]of [['interact','Interact'],['lift','Lift / right-click']]){const button=doc.createElement('button');button.type='button';button.textContent=t('mobile.'+key,label);Object.assign(button.style,{minHeight:'44px',minWidth:'88px',touchAction:'manipulation'});button.addEventListener('click',()=>setMode(key));buttons.set(key,button);group.appendChild(button);}
 let expanded=false;const pointers=new Map();
 function releaseArrows(){for(const [id,{button,code}]of pointers){pointers.delete(id);button.setAttribute('aria-pressed','false');if(button.hasPointerCapture?.(id))button.releasePointerCapture(id);onArrow?.(code,false);}}
 if(onArrow){
  const toggle=doc.createElement('button'),pad=doc.createElement('div');toggle.type='button';toggle.textContent=t('mobile.arrows','Arrow keys');toggle.setAttribute('aria-expanded','false');Object.assign(toggle.style,{minHeight:'44px',touchAction:'manipulation'});pad.hidden=true;pad.setAttribute('role','group');pad.setAttribute('aria-label',t('mobile.arrows.help','Hold an arrow to drive the Red Toy Car'));Object.assign(pad.style,{display:'none',gap:'4px',flexWrap:'wrap'});
  toggle.title=t('mobile.arrows.help','Hold an arrow to drive the Red Toy Car');toggle.addEventListener('pointerdown',e=>e.preventDefault());
  toggle.addEventListener('click',()=>{expanded=!expanded;if(!expanded)releaseArrows();toggle.setAttribute('aria-expanded',String(expanded));pad.hidden=!expanded;pad.style.display=expanded?'flex':'none';});
  for(const [code,label,glyph]of [[38,'up','↑'],[40,'down','↓'],[37,'left','←'],[39,'right','→']]){
   const button=doc.createElement('button');button.type='button';button.textContent=glyph;button.setAttribute('aria-label',t('mobile.arrow.'+label,label));button.setAttribute('aria-pressed','false');Object.assign(button.style,{minWidth:'44px',minHeight:'44px',touchAction:'none',fontSize:'20px'});
   button.addEventListener('pointerdown',e=>{if(e.button!==0||[...pointers.values()].some(p=>p.code===code))return;e.preventDefault();pointers.set(e.pointerId,{button,code});button.setPointerCapture?.(e.pointerId);button.setAttribute('aria-pressed','true');onArrow(code,true);});
   const release=e=>{const held=pointers.get(e.pointerId);if(held?.button!==button)return;pointers.delete(e.pointerId);button.setAttribute('aria-pressed','false');if(button.hasPointerCapture?.(e.pointerId))button.releasePointerCapture(e.pointerId);onArrow(code,false);};
   for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,release);
   button.addEventListener('contextmenu',e=>e.preventDefault());pad.appendChild(button);
  }
  group.appendChild(toggle);group.appendChild(pad);
 }
 doc.defaultView?.addEventListener?.('blur',releaseArrows);
 // Shown where touch is the primary pointer (phones, tablets). A desktop that merely has a touchscreen
 // (fine primary pointer, maxTouchPoints above zero) shows them only once the screen is actually touched.
 const view=doc.defaultView,media=view?.matchMedia?.('(pointer: coarse)');let observedTouch=false;
 const visibility=()=>{const visible=observedTouch||media?.matches===true;group.hidden=!visible;group.style.display=visible?'flex':'none';};
 const observe=event=>{if(event.pointerType==='touch'){observedTouch=true;visibility();}};
 doc.addEventListener?.('pointerdown',observe,{capture:true});media?.addEventListener?.('change',visibility);
 controls.appendChild(group);setMode('interact');visibility();
 return{setMode,releaseArrows,get mode(){return mode;},dispose(){releaseArrows();view?.removeEventListener?.('blur',releaseArrows);doc.removeEventListener?.('pointerdown',observe,{capture:true});media?.removeEventListener?.('change',visibility);group.remove();container.removeAttribute('data-touch-mode');}};
}
