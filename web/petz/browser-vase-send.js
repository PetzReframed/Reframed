// Port addition: the page's room list for sending a
// Marble Vase with flowers to another room. The game asks for it when the
// player right-clicks such a Vase (native-vase-send.js; on a phone, Lift and
// then a touch) and supplies the rooms: the Go To list's scenes without the
// current one. The player picks a room and presses Send (or double-clicks the
// room, or presses Enter); the game then checks the Vase again and moves it.
// The press that opened the list cannot choose or send anything.
// The list is a classic port panel (browser-classic-dialog-style.js) over the
// game area, marked data-browser-options so phones lay it out like the others.
import {classicPortPanel,classicPushButton,installClassicDialogStyle} from '../shared/browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP,smallGameControlsMedia} from '../shared/browser-game-area.js';

// The list's rows: a separator between Go To's groups (home, travel, custom scenes).
export function browserVaseSendRows(rooms){
 const rows=[];for(const room of rooms){if(rows.length&&rows.at(-1).room.group!==room.group)rows.push({separator:true});rows.push({room});}
 return rows;
}
export function createBrowserVaseSend({container,runtime,i18n,notify=()=>{}}){
 const {t}=i18n;let active=null;
 const doc=()=>container.ownerDocument,node=(tag,text)=>{const e=doc().createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return;active=null;p.overlay.remove();if(p.previous?.isConnected)p.previous.focus?.({preventScroll:true});}
 function open(request){
  if(!runtime()||!Array.isArray(request?.rooms)||!request.rooms.length)return;
  close();const d=doc();installClassicDialogStyle(d);installPhoneStyle(d);const title=t('vaseSend.title'),previous=d.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(d,title,()=>{if(!p.busy)close();},t('dialog.closeWindow'));
  overlay.dataset.browserOptions='vase-send';overlay.dataset.vaseSend='true';Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title);dialog.tabIndex=-1;dialog.style.width='320px';
  const p={overlay,dialog,previous,busy:false};let chosen=null;
  for(const type of ['pointerdown','pointerup','pointermove','click','dblclick','contextmenu','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('contextmenu',e=>e.preventDefault());
  // The press that opened the list ends over it: on a phone its click would land on whatever lies under the
  // finger. Only a click whose press began on the list counts (a keyboard click has detail 0).
  let pressed=false;overlay.addEventListener('pointerdown',()=>{pressed=true;},true);
  for(const type of ['click','dblclick'])overlay.addEventListener(type,e=>{if(!pressed&&e.detail!==0){e.stopImmediatePropagation();e.preventDefault();}},true);
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!p.busy)close();return;}if(e.key==='Enter'&&e.target?.getAttribute?.('role')==='option'){e.preventDefault();confirm();return;}
   if(e.key==='Tab'){const items=[...dialog.querySelectorAll('button,[role=option][tabindex="0"]')].filter(x=>!x.disabled);if(!items.length){e.preventDefault();return;}const first=items[0],last=items.at(-1);if(e.shiftKey&&(d.activeElement===first||d.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(d.activeElement===last||d.activeElement===dialog)){e.preventDefault();first.focus();}}});
  const intro=node('p',t('vaseSend.intro'));intro.style.margin='0 0 6px';body.appendChild(intro);
  const box=node('div');box.className='nd-list nd-sunken nd-scroll';box.setAttribute('role','listbox');box.setAttribute('aria-label',title);box.dataset.windowGrow='true';Object.assign(box.style,{maxHeight:'260px',overflowY:'auto',margin:'6px 0'}); //a taller window (its size grip) gives the list its room
  const options=[];
  function select(option){chosen=option.room;for(const o of options){o.element.setAttribute('aria-selected',String(o===option));o.element.tabIndex=o===option?0:-1;}send.disabled=p.busy;}
  for(const row of browserVaseSendRows(request.rooms)){
   if(row.separator){const line=node('div');line.setAttribute('role','separator');Object.assign(line.style,{height:'0',margin:'3px 2px',borderTop:'1px solid #808080',borderBottom:'1px solid #fff'});box.appendChild(line);continue;}
   const element=node('div',row.room.label),option={element,room:row.room},index=options.length;element.setAttribute('role','option');element.setAttribute('aria-selected','false');element.tabIndex=index===0?0:-1;element.dataset.vaseSendRoom=row.room.name;
   element.addEventListener('click',()=>{if(!p.busy)select(option);});element.addEventListener('dblclick',()=>{if(!p.busy){select(option);confirm();}});
   element.addEventListener('keydown',e=>{const step=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;if(step&&!p.busy){e.preventDefault();const next=options[Math.max(0,Math.min(options.length-1,index+step))];select(next);next.element.focus();}});
   options.push(option);box.appendChild(element);
  }
  body.appendChild(box);
  const status=node('p');status.setAttribute('role','alert');Object.assign(status.style,{margin:'8px 0 0',color:'#a00000',whiteSpace:'pre-wrap'});body.appendChild(status);
  const footer=node('div');footer.dataset.windowFooter='true';Object.assign(footer.style,{display:'flex',justifyContent:'flex-end',flexWrap:'wrap',gap:'6px',marginTop:'10px'});
  const send=classicPushButton(d,t('vaseSend.send')),cancel=classicPushButton(d,t('vaseSend.cancel'));send.classList.add('nd-default');send.disabled=true;send.dataset.vaseSendAction='send';cancel.dataset.vaseSendAction='cancel';
  send.addEventListener('click',()=>confirm());cancel.addEventListener('click',()=>{if(!p.busy)close();});footer.append(send,cancel);body.appendChild(footer);
  // The game answers {sent:true,room} or {sent:false,reason:'vase'|'room'|'busy'}; a failure keeps the list open.
  async function confirm(){
   const room=chosen,rt=runtime();if(p.busy||!room)return;
   p.busy=true;send.disabled=cancel.disabled=true;status.textContent='';dialog.setAttribute('aria-busy','true');let result=null;
   try{result=rt?await rt.move(request.vase,room.name):null;}catch{result=null;}
   if(active!==p)return;p.busy=false;dialog.setAttribute('aria-busy','false');cancel.disabled=false;
   if(result?.sent===true){close();notify(t('vaseSend.sent',{room:room.label}));return;}
   send.disabled=false;status.textContent=t('vaseSend.error.'+(['vase','room'].includes(result?.reason)?result.reason:'busy'));
  }
  overlay.appendChild(dialog);container.appendChild(overlay);active=p;(options[0]?.element??dialog).focus({preventScroll:true});
 }
 return Object.freeze({open,close,get busy(){return Boolean(active?.busy);}});
}
// Phone layout: the rooms become touch targets (browser-mobile-layout.js reflows the panel itself).
const styled=new WeakSet();
function installPhoneStyle(doc){if(styled.has(doc)||typeof doc.defaultView?.CSSStyleSheet!=='function')return;const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync(smallGameControlsMedia(doc.defaultView)+'{[data-vase-send] [role=listbox]{max-height:45vh!important}[data-vase-send] [role=option]{min-height:44px;line-height:44px;font-size:16px;white-space:normal}[data-vase-send] p{font-size:16px;line-height:22px}}');doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);}
