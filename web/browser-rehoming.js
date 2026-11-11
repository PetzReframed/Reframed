// Port addition (owner request): the page's rehoming dialogs. The Adoption
// Center's Rehome a Pet button (native-adoption-rehome.js) opens "Return a Pet
// to the Adoption Center": the player picks a pet, may tick "Let another player
// adopt this pet" (only when the deployment allows it, PETZ_REHOMING_ENABLED),
// and confirms in a second dialog that the pet goes back and cannot be got back.
// Without the check box the game returns the pet and deletes its file. With it
// the pet's file is offered to the server first; only after the server has
// stored it does the game return the pet, and if the game cannot, the offer is
// withdrawn. Pick A Pet's "Petz Looking for a Home" row opens the list of pets
// other players gave up. Choosing one claims it on the server, checks the file
// here (browser-rehoming-pet-file.js) and lets it out of the Adoption Center's
// Door as a visitor (native-adoption-rehome.js). While it visits, the page
// renews the claim and watches the visit; when it ends without an adoption (sent
// back through the Door, its time up, the player left the room, the game closed
// or the page went away) the claim is released and the pet is listed again.
// Adopt Now adopts it like any adoption pet; before the game completes the
// adoption it asks here (confirmVisit), and the server must accept it.
// The dialogs are classic port panels (browser-classic-dialog-style.js) over the
// game area, marked data-browser-options so phones lay them out like the others.
import {classicPortPanel,classicPushButton,installClassicDialogStyle} from './browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {createUiAvailability} from './ui-availability.js';
import {readRehomingPet} from './browser-rehoming-pet-file.js';

// Deployment keys (also native-adoption-rehome.js).
// The check box's last confirmed state, kept per browser like the other port settings.
export const BROWSER_REHOMING_SHARE_KEY='petz-port.rehome-share';
// Unticked when nothing is stored or storage fails; a hidden or disabled box (enabled false) opens unticked
// and leaves the stored choice alone. save() runs when a surrender with the box enabled is confirmed.
export function createBrowserRehomingShareChoice(storage){
 return Object.freeze({initial:enabled=>{if(!enabled)return false;try{return storage?.getItem(BROWSER_REHOMING_SHARE_KEY)==='true';}catch{return false;}},
  save:checked=>{try{storage?.setItem(BROWSER_REHOMING_SHARE_KEY,String(checked===true));}catch{}}});
}
export const BROWSER_REHOMING_CONTROLS=Object.freeze({button:'adoption.rehome',share:'adoption.rehome.share',looking:'adoption.looking_for_home'});
const PICTURE=Uint8Array.from('PFMAGICPETZIII\0',c=>c.charCodeAt(0));
const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
// The pet's picture: the 108x80 24-bit bottom-up DIB after the file's picture marker.
export function browserRehomingPicture(bytes){
 for(let at=bytes.length-PICTURE.length;at>=0;at--){if(!PICTURE.every((b,i)=>bytes[at+i]===b))continue;const dib=at+PICTURE.length+4,view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(dib+40+108*80*3>bytes.length||view.getUint32(dib,true)!==40||view.getInt32(dib+4,true)!==108||view.getInt32(dib+8,true)!==80||view.getUint16(dib+14,true)!==24)return null;
  const rgba=new Uint8ClampedArray(108*80*4);for(let y=0;y<80;y++)for(let x=0;x<108;x++){const s=dib+40+(79-y)*324+x*3,d=(y*108+x)*4;rgba[d]=bytes[s+2];rgba[d+1]=bytes[s+1];rgba[d+2]=bytes[s];rgba[d+3]=255;}
  return rgba;}
 return null;
}
export function createBrowserRehoming({container,runtime,uiConfiguration={},i18n,fetch,storage=null,notify=()=>{},setInterval=globalThis.setInterval.bind(globalThis),clearInterval=globalThis.clearInterval.bind(globalThis)}){
 const {t}=i18n,policy=createUiAvailability(uiConfiguration),server=uiConfiguration.rehoming?.enabled===true,visitSeconds=uiConfiguration.rehoming?.visitSeconds??60;let active=null,visit=null;
 const doc=()=>container.ownerDocument,node=(tag,text)=>{const e=doc().createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const shareShown=()=>server&&!policy.hidden(BROWSER_REHOMING_CONTROLS.share),lookingAllowed=()=>server&&policy.allowed(BROWSER_REHOMING_CONTROLS.looking);
 const message=error=>{const code=error?.code;return code==='name'?t('rehome.error.name',{name:error.name}):['too-large','invalid','full','duplicate','upload-limit','visit-limit','adoption-limit','adopted','file','away','busy','visitor'].includes(code)?t('rehome.error.'+code):error?.status===404?t('rehome.error.disabled'):error?.status!==undefined||error?.message==='network'?t('rehome.error.network'):t('rehome.error.busy');};
 const failure=code=>Object.assign(Error(code),{code});
 const shareChoice=createBrowserRehomingShareChoice(storage);
 async function api(path,body,{keepalive=false}={}){
  let response;try{response=await fetch(path,body===undefined?{cache:'no-store'}:{method:'POST',cache:'no-store',keepalive,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}catch(error){throw Object.assign(Error('network'),{cause:error});}
  let data=null;try{data=await response.json();}catch{}
  if(!response.ok)throw Object.assign(Error(data?.error??`HTTP ${response.status}`),{code:data?.error,status:response.status});return data;
 }
 // The visit in progress: its claim is renewed while the game reports the visitor out,
 // and released when the visit ends any way but an adoption.
 function endVisit({release=true,keepalive=false}={}){const v=visit;if(!v)return;visit=null;clearInterval(v.watch);clearInterval(v.renew);
  if(release&&!v.adopted&&!v.lost)void api(`/api/rehoming/pets/${v.id}/release`,{claim:v.claim},{keepalive}).catch(()=>{});void v.runtime.forget?.()?.catch?.(()=>{});}
 function startVisit(id,claim,name,live,renewSeconds){
  const v={id,claim,name,runtime:live,adopted:false,lost:false,checking:false};visit=v;
  v.watch=setInterval(async()=>{if(visit!==v||v.checking)return;
   // The visit notice gives way to a game dialog (Adopt Now's naming dialog opens over the same place).
   if(v.notice&&Date.now()-v.notice<9000&&container.querySelector('[role=dialog][data-native-dialog-id]')){v.notice=0;notify(null);}
   v.checking=true;try{const state=await v.runtime.visitor();if(visit!==v)return;
   if(!state||state.outcome==='home'){if(state?.leaving&&!v.lost)notify(t('rehome.wentHome',{name}));endVisit();}else if(state.outcome==='adopted'){v.adopted=true;endVisit();}}catch{endVisit();}finally{v.checking=false;}},1000);
  v.renew=setInterval(async()=>{if(visit!==v)return;try{await api(`/api/rehoming/pets/${id}/renew`,{claim});}catch(error){if(visit===v&&error.status===409){v.lost=true;void v.runtime.sendHome().catch(()=>{});}}},Math.max(5,renewSeconds)*1000);
 }
 // Adopt Now, after the naming dialog and the pledge: the server must accept the adoption of a claim still held.
 async function confirmVisit(){const v=visit;if(!v||v.lost)return false;
  try{await api(`/api/rehoming/pets/${v.id}/adopted`,{claim:v.claim});v.adopted=true;return true;}
  catch(error){if(error.status===409)v.lost=true;notify(message(error.status===409?{code:'adopted'}:error),'alert');return false;}}
 function close(){const p=active;if(!p)return;active=null;p.overlay.remove();if(p.previous?.isConnected)p.previous.focus?.({preventScroll:true});}
 // One classic port panel at a time over the game area.
 function panel(title,kind){
  close();const d=doc();installClassicDialogStyle(d);installPhoneStyle(d);const previous=d.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(d,title,()=>{if(!p.busy)close();},t('dialog.closeWindow'));
  overlay.dataset.browserOptions='rehoming';overlay.dataset.rehoming=kind;Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title);dialog.tabIndex=-1;dialog.style.width='400px';
  const status=node('p');status.setAttribute('role','alert');Object.assign(status.style,{margin:'8px 0 0',color:'#a00000',whiteSpace:'pre-wrap'});
  const p={overlay,dialog,body,status,previous,busy:false,buttons:[]};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!p.busy)close();return;}if(e.key==='Tab'){const items=[...dialog.querySelectorAll('button,input,[role=option][tabindex="0"]')].filter(x=>!x.disabled&&x.tabIndex!==-1);if(!items.length){e.preventDefault();return;}const first=items[0],last=items.at(-1);if(e.shiftKey&&(d.activeElement===first||d.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(d.activeElement===last||d.activeElement===dialog)){e.preventDefault();first.focus();}}});
  overlay.appendChild(dialog);container.appendChild(overlay);active=p;dialog.focus({preventScroll:true});return p;
 }
 function footer(p,rows){p.body.appendChild(p.status);const row=node('div');Object.assign(row.style,{display:'flex',justifyContent:'flex-end',flexWrap:'wrap',gap:'6px',marginTop:'10px'});
  for(const [label,action,{primary=false}={}]of rows){const b=classicPushButton(doc(),label);if(primary)b.classList.add('nd-default');b.addEventListener('click',()=>{if(!b.disabled)action();});row.appendChild(b);p.buttons.push(b);}p.body.appendChild(row);return p.buttons;}
 async function busy(p,work){if(p.busy)return;p.busy=true;p.status.textContent='';p.status.style.color='#000';p.status.textContent=t('rehome.working');const states=p.buttons.map(b=>b.disabled);for(const b of p.buttons)b.disabled=true;p.dialog.setAttribute('aria-busy','true');
  try{await work();}catch(error){if(active===p){p.status.style.color='#a00000';p.status.textContent=message(error);}}
  finally{p.busy=false;p.dialog.setAttribute('aria-busy','false');if(active===p){p.buttons.forEach((b,i)=>{if(b.isConnected)b.disabled=states[i];});if(p.status.textContent===t('rehome.working'))p.status.textContent='';}}}
 // A classic list box of pets; onPick(index) when one is chosen.
 function list(p,rows,label,onPick){
  const box=node('div');box.className='nd-list nd-sunken nd-scroll';box.setAttribute('role','listbox');box.setAttribute('aria-label',label);Object.assign(box.style,{height:'150px',overflowY:'auto',margin:'6px 0'});
  const options=rows.map((row,i)=>{const o=node('div',row.text);o.setAttribute('role','option');o.setAttribute('aria-selected','false');o.tabIndex=i===0?0:-1;o.dataset.rehomingPet=row.id;if(row.disabled){o.setAttribute('aria-disabled','true');o.className='nd-disabled';}
   o.addEventListener('click',()=>select(i));o.addEventListener('keydown',e=>{const step=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;if(step){e.preventDefault();const next=Math.max(0,Math.min(rows.length-1,i+step));select(next);options[next].focus();}});box.appendChild(o);return o;});
  function select(i){if(rows[i].disabled)return;options.forEach((o,k)=>{o.setAttribute('aria-selected',String(k===i));o.tabIndex=k===i?0:-1;});onPick(i);}
  p.body.appendChild(box);return box;
 }
 function picture(p,bytes){const rgba=bytes&&browserRehomingPicture(bytes);if(!rgba)return null;const canvas=node('canvas');canvas.width=108;canvas.height=80;canvas.setAttribute('aria-hidden','true');Object.assign(canvas.style,{flex:'none',width:'108px',height:'80px'});canvas.className='nd-static-sunken';
  const ctx=canvas.getContext?.('2d');if(ctx){const image=ctx.createImageData(108,80);image.data.set(rgba);ctx.putImageData(image,0,0);}return canvas;}
 function lines(p,texts,image=null){const row=node('div');Object.assign(row.style,{display:'flex',gap:'12px',alignItems:'center'});if(image)row.appendChild(image);const text=node('div');for(const line of texts)if(line){const e=node('p',line);e.style.margin='0 0 6px';text.appendChild(e);}row.appendChild(text);p.body.appendChild(row);}
 function done(title,text){const p=panel(title,'done');lines(p,[text]);const [ok]=footer(p,[[t('rehome.ok'),close,{primary:true}]]);ok.focus();}
 // Return a Pet to the Adoption Center.
 async function openReturn(){
  const rt=runtime();if(!rt||!policy.allowed(BROWSER_REHOMING_CONTROLS.button))return;
  const p=panel(t('rehome.title'),'rehome');p.body.appendChild(node('p',t('rehome.loading')));
  let state;try{state=await rt.snapshot();}catch(error){if(active===p){p.body.replaceChildren(node('p',message(error)));footer(p,[[t('rehome.ok'),close,{primary:true}]]);}return;}
  if(active!==p)return;p.body.replaceChildren();
  if(!state.available){p.body.appendChild(node('p',t('rehome.away')));footer(p,[[t('rehome.ok'),close,{primary:true}]]);return;}
  if(!state.pets.length){p.body.appendChild(node('p',t('rehome.none')));footer(p,[[t('rehome.ok'),close,{primary:true}]]);return;}
  p.body.appendChild(node('p',t('rehome.intro')));let chosen=-1,next=null;
  const rows=state.pets.map(pet=>({id:pet.id,disabled:pet.reason!==null,text:pet.reason?t('rehome.reason.'+pet.reason,{name:pet.name,breed:pet.breed}):t('rehome.pet',{name:pet.name,breed:pet.breed})}));
  list(p,rows,t('rehome.title'),i=>{chosen=i;next.disabled=false;});
  let share=null;if(shareShown()){const line=node('label'),box=node('input');box.type='checkbox';box.dataset.rehomingShare='true';box.disabled=!policy.allowed(BROWSER_REHOMING_CONTROLS.share);box.checked=shareChoice.initial(!box.disabled);Object.assign(line.style,{display:'flex',alignItems:'center',gap:'4px',margin:'6px 0'});line.append(box,node('span',t('rehome.share')));p.body.appendChild(line);share=box;}
  [next]=footer(p,[[t('rehome.next'),()=>confirmReturn(state.pets[chosen],share?.checked===true&&!share.disabled,!!share&&!share.disabled),{primary:true}],[t('rehome.cancel'),close]]);next.disabled=true;
 }
 async function confirmReturn(pet,shared,remember){
  const rt=runtime();if(!rt||!pet)return;const p=panel(t('rehome.confirmTitle',{name:pet.name}),'confirm-return');
  let file=null;try{file=await rt.file(pet.id);}catch{}if(active!==p)return;const bytes=file?decode(file.data):null;
  lines(p,[t('rehome.confirmText',{name:pet.name,breed:pet.breed}),t('rehome.confirmFinal',{name:pet.name}),shared?t('rehome.confirmShare',{name:pet.name}):t('rehome.confirmPrivate',{name:pet.name})],picture(p,bytes));
  const [, no]=footer(p,[[t('rehome.yes',{name:pet.name}),()=>busy(p,async()=>{
   const live=runtime();if(!live)throw failure('away');let offer=null;
   if(shared){if(!bytes)throw failure('file');try{readRehomingPet(bytes);}catch{throw failure('invalid');}offer=await api('/api/rehoming/pets',{pet:file.data});}
   let returned=false;try{returned=await live.surrender(pet.id);}finally{if(offer&&!returned)await api(`/api/rehoming/pets/${offer.id}/withdraw`,{withdraw:offer.withdraw}).catch(()=>{});}
   if(!returned)throw failure('busy');
   // The choice is remembered when a surrender is confirmed with the check box shown and enabled (as the port's OK/Cancel panels save on OK).
   if(remember)shareChoice.save(shared);
   if(active===p)done(t('rehome.title'),shared?t('rehome.shared',{name:pet.name}):t('rehome.returned',{name:pet.name}));
  })],[t('rehome.no',{name:pet.name}),()=>{if(!p.busy)void openReturn();},{primary:true}]]);no.focus();
 }
 // Petz Looking for a Home: the chosen pet comes out of the Door as a visitor.
 async function openLooking(){
  const rt=runtime();if(!rt||!lookingAllowed())return;
  const p=panel(t('rehome.lookingTitle'),'looking');p.body.appendChild(node('p',t('rehome.loading')));let pets,state;
  try{[{pets},state]=await Promise.all([api('/api/rehoming/pets'),rt.snapshot()]);}catch(error){if(active===p){p.body.replaceChildren(node('p',message(error)));footer(p,[[t('rehome.ok'),close,{primary:true}]]);}return;}
  if(active!==p)return;p.body.replaceChildren();const installed=new Set(state.breeds);pets=pets.filter(pet=>installed.has(pet.breed));
  if(!state.available||visit||!pets.length){p.body.appendChild(node('p',t(!state.available?'rehome.away':visit?'rehome.error.visitor':'rehome.lookingNone')));footer(p,[[t('rehome.ok'),close,{primary:true}]]);return;}
  p.body.appendChild(node('p',t('rehome.lookingIntro',{time:duration()})));let chosen=-1,next=null;
  list(p,pets.map(pet=>({id:pet.id,text:t('rehome.pet',{name:pet.name,breed:pet.breed})})),t('rehome.lookingTitle'),i=>{chosen=i;next.disabled=false;});
  [next]=footer(p,[[t('rehome.meet'),()=>meet(p,pets[chosen],state.breeds),{primary:true}],[t('rehome.cancel'),close]]);next.disabled=true;
 }
 const duration=()=>visitSeconds===60?t('rehome.minute'):visitSeconds>60&&visitSeconds%60===0?t('rehome.minutes',{count:visitSeconds/60}):t('rehome.seconds',{count:visitSeconds});
 function meet(p,pet,breeds){
  if(!pet)return;
  return busy(p,async()=>{
   const live=runtime();if(!live)throw failure('away');if(visit)throw failure('visitor');
   const claim=await api(`/api/rehoming/pets/${pet.id}/claim`,{}),release=()=>api(`/api/rehoming/pets/${pet.id}/release`,{claim:claim.claim}).catch(()=>{});
   // The server's check again, in this browser, before the game sees the file.
   try{readRehomingPet(decode(claim.pet),{breeds:new Set(breeds)});}catch{await release();throw failure('invalid');}
   let result;try{result=await live.visit(claim.pet);}catch(error){await release();throw error;}
   if(!result?.out){await release();throw Object.assign(failure(['away','name'].includes(result?.reason)?result.reason:'busy'),{name:pet.name});}
   startVisit(pet.id,claim.claim,result.name,live,claim.renew??30);
   if(active===p)close();notify(t('rehome.visiting',{name:result.name,time:duration()}));visit.notice=Date.now();
  });
 }
 async function open(kind){try{if(kind==='rehome')await openReturn();else if(kind==='adopt')await openLooking();}catch(error){if(active){active.status.style.color='#a00000';active.status.textContent=message(error);}}}
 return Object.freeze({open,close,confirmVisit,endVisit,visiting:()=>visit!==null});
}
// Phone layout: the list rows become touch targets (browser-mobile-layout.js reflows the panel itself).
const styled=new WeakSet();
function installPhoneStyle(doc){if(styled.has(doc)||typeof doc.defaultView?.CSSStyleSheet!=='function')return;const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync('@media (max-width:1055px){[data-rehoming] [role=listbox]{height:auto!important;max-height:40vh}[data-rehoming] [role=option]{min-height:44px;line-height:44px;font-size:16px;white-space:normal}[data-rehoming] p{font-size:16px;line-height:22px}}');doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);}
