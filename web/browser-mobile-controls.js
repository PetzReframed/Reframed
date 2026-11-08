// Page-owned touch controls; gameplay keeps its native left/right button semantics.
export function createBrowserMobileControls({container,controls,i18n}){
 const t=(key,fallback)=>i18n?.t(key)??fallback;
 const doc=container.ownerDocument,group=doc.createElement('div'),buttons=new Map();let mode='interact';
 group.setAttribute('role','group');group.setAttribute('aria-label',t('mobile.controls','Touch interaction'));group.dataset.mobileControls='true';Object.assign(group.style,{display:'flex',gap:'8px',flexWrap:'wrap'});
 function setMode(value){if(!['interact','lift'].includes(value))throw TypeError('Unknown touch interaction mode.');mode=value;container.setAttribute('data-touch-mode',mode);for(const [key,button]of buttons)button.setAttribute('aria-pressed',String(key===mode));}
 for(const [key,label]of [['interact','Interact'],['lift','Lift / right-click']]){const button=doc.createElement('button');button.type='button';button.textContent=t('mobile.'+key,label);Object.assign(button.style,{minHeight:'44px',minWidth:'88px',touchAction:'manipulation'});button.addEventListener('click',()=>setMode(key));buttons.set(key,button);group.appendChild(button);}
 const view=doc.defaultView,media=view?.matchMedia?.('(any-pointer: coarse)');let observedTouch=false;
 const visibility=()=>{const visible=observedTouch||media?.matches||Number(view?.navigator?.maxTouchPoints)>0;group.hidden=!visible;group.style.display=visible?'flex':'none';};
 const observe=event=>{if(event.pointerType==='touch'){observedTouch=true;visibility();}};
 doc.addEventListener?.('pointerdown',observe,{capture:true});media?.addEventListener?.('change',visibility);
 controls.appendChild(group);setMode('interact');visibility();
 return{setMode,get mode(){return mode;},dispose(){doc.removeEventListener?.('pointerdown',observe,{capture:true});media?.removeEventListener?.('change',visibility);group.remove();container.removeAttribute('data-touch-mode');}};
}
