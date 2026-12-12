import {classicPortPanel,classicOptionsFooter} from '../shared/browser-classic-dialog-style.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
// Informational only: opening this panel never creates or summons a host.
// It opens centred in the shown game area, below the rows the page cuts off (browser-game-area.js).
export function createBrowserHostAbout({container,info,i18n=createBrowserI18n()}={}){
 const doc=container.ownerDocument,t=i18n.t;let active=null;
 function close(){if(!active)return;const {overlay,previous}=active;active=null;overlay.remove();if(previous?.isConnected)previous.focus();}
 function available(){const room=info();return Boolean(room&&(room.original.length||room.modded.length));}
 function open(){
  const room=info();if(!room||!(room.original.length||room.modded.length))return false;close();
  const previous=doc.activeElement,overlay=doc.createElement('div'),{dialog,body}=classicPortPanel(doc,t('hostAbout.title'),close,t('dialog.closeWindow'));
  overlay.dataset.hostAbout='true';Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('hostAbout.title'));dialog.tabIndex=-1;
  const line=(tag,text,parent=body)=>{const node=doc.createElement(tag);node.textContent=text;parent.appendChild(node);return node;};
  const heading=line('h2',room.label);Object.assign(heading.style,{font:'inherit',fontWeight:'bold',margin:'0 0 8px'});
  line('p',t(room.mode==='none'?'hostAbout.disabled':'hostAbout.visitors'));
  for(const host of [...room.original,...room.modded]){
   const group=line('fieldset','');group.style.margin='8px 0';line('legend',t('hostAbout.breed',{breed:host.breed,animal:host.animal}),group);
   line('p',host.description??host.details,group);line('p',t(host.origin==='original'?'hostAbout.original':'hostAbout.modded'),group);
   if(room.off?.includes(host.lnz))line('p',t('hostAbout.off'),group); //Local Files' Hosts folder (native-content-switch.js)
  }
  const actions=classicOptionsFooter(doc,t,{keep:close,hint:'hostAbout.help'});
  body.appendChild(actions);
  for(const type of ['pointerdown','pointerup','pointermove','click','dblclick','contextmenu','wheel','keyup'])overlay.addEventListener(type,event=>event.stopPropagation());
  overlay.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();close();}else if(event.key==='Tab'){
   const [dismiss,help]=actions.children;
   event.preventDefault();(doc.activeElement===dismiss||doc.activeElement!==help&&event.shiftKey?help:dismiss).focus();
  }});
  overlay.appendChild(dialog);container.appendChild(overlay);active={overlay,previous};dialog.focus();return true;
 }
 return Object.freeze({available,open,close,dispose:close});
}

