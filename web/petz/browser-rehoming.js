import {createRehomeTransport} from '../shared/browser-rehome-transport.js';
import {readPetPortraitCoverage,writePetPortraitCoverage} from './browser-pet-portrait-store.js';
import {clearPetPortraitBackdrop,applyPetPortraitCoverage} from './browser-pet-portrait.js';
// The Adoption Center's split Rehome row offers Adopt (Petz Looking for a Home)
// on the left and Rehome (Return a Pet to the Adoption Center) on the right.
// Each dialog's footer also lets the player switch between the two lists.
// "Return a Pet to the Adoption Center": the player picks a pet, may tick "Let another player
// adopt this pet" (only when the deployment allows it, PETZ_REHOMING_ENABLED),
// and confirms in a second dialog that the pet goes back and cannot be got back.
// Without the check box the game returns the pet and deletes its file. With it
// the pet's file is offered to the server first; only after the server has
// stored it does the game return the pet, and if the game cannot, the offer is
// withdrawn. "Petz Looking for a Home" is the list of pets
// other players gave up. Choosing one claims it on the server, checks the file
// here (browser-rehoming-pet-file.js) and lets it out of the Adoption Center's
// Door as a visitor (native-adoption-rehome.js). While it visits, the page
// renews the claim and watches the visit; when it ends without an adoption (sent
// back through the Door, its time up, the player left the room, the game closed
// or the page went away) the claim is released and the pet is listed again.
// Adopt Now adopts it like any adoption pet; before the game completes the
// adoption it asks here (confirmVisit), and the server must accept it.
// Both lists show the row the player is on in a side panel laid out as the Petz Profile: the pet's saved
// picture in the profile's frame with "Name the Breed" under it, and a Petz Info box with the profile's own
// lines about the pet (breed, gender, adopted or born, age, spayed or neutered, pregnant), worded by the
// game (native-adoption-rehome.js describe). A pet of the player's is read from the game (its picture from
// its saved file, as the confirmation's); a listed pet from the server's preview of it (facts the server's
// strict reader found, and the file's picture block, decoded here by browserRehomingPicture, which accepts
// one 108x80 24-bit picture and nothing else). A pet is loaded when its row is first shown and kept for the
// dialog's lifetime. The dialog keeps one size whatever is shown; what does not fit scrolls in the info box.
// The dialogs are classic port panels (browser-classic-dialog-style.js) over the
// game area, marked data-browser-options so phones lay them out like the others.
import {classicPortPanel,classicPushButton,installClassicDialogStyle} from '../shared/browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP,smallGameControlsMedia} from '../shared/browser-game-area.js';
import {createUiAvailability} from '../shared/ui-availability.js';
import {readRehomingPet,savedPetPortraitDib,encodePetPortraitMask,decodePetPortraitMask} from './browser-rehoming-pet-file.js';
import {createBrowserRehomingNameCheck} from './browser-rehoming-name-filter.js';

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
const decode=text=>{
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
 const raw=atob(text),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
};
function encode(bytes){
 if(bytes.toBase64)return bytes.toBase64();
 const chunks=[];
 for(let i=0;i<bytes.length;i+=32768)chunks.push(String.fromCharCode(...bytes.subarray(i,i+32768)));
 return btoa(chunks.join(''));
}
// The longest picture block a preview may carry (the marker, the size and at most 65536 bytes, as the readers allow), as base64 text.
const PICTURE_TEXT=4*Math.ceil((PICTURE.length+4+65536)/3);
// The pet's picture: the 108x80 24-bit bottom-up DIB after the file's picture marker.
export function browserRehomingPicture(bytes,coverage=null){
 const dib=savedPetPortraitDib(bytes);if(!dib)return null;
 const rgba=new Uint8ClampedArray(108*80*4);
 for(let y=0;y<80;y++)for(let x=0;x<108;x++){const s=40+(79-y)*324+x*3,d=(y*108+x)*4;rgba[d]=dib[s+2];rgba[d+1]=dib[s+1];rgba[d+2]=dib[s];rgba[d+3]=255;}
 const image={width:108,height:80,data:rgba};
 if(!applyPetPortraitCoverage(image,coverage))clearPetPortraitBackdrop(image);
 return rgba;
}
async function storedCoverage(bytes){
 const dib=bytes&&savedPetPortraitDib(bytes);return dib?readPetPortraitCoverage(dib).catch(()=>null):null;
}
export function createBrowserRehoming({container,runtime,attachments=null,uiConfiguration={},i18n,fetch,storage=null,playerSetting=null,origin=globalThis.location?.origin,desktop=false,notify=()=>{},setInterval=globalThis.setInterval.bind(globalThis),clearInterval=globalThis.clearInterval.bind(globalThis),setTimeout=globalThis.setTimeout.bind(globalThis)}){
 const {t}=i18n,policy=createUiAvailability(uiConfiguration),server=()=>uiConfiguration.rehoming?.enabled===true||playerSetting?.usesCustomServer===true,visitSeconds=uiConfiguration.rehoming?.visitSeconds??60;let active=null,visit=null;
 const doc=()=>container.ownerDocument,node=(tag,text)=>{const e=doc().createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const playerEnabled=()=>playerSetting?.enabled!==false;
 const shareShown=()=>server()&&!policy.hidden(BROWSER_REHOMING_CONTROLS.share),lookingAllowed=()=>server()&&policy.allowed(BROWSER_REHOMING_CONTROLS.looking);
 const returnShown=()=>!policy.hidden(BROWSER_REHOMING_CONTROLS.button);
 const message=error=>{const code=error?.code;return ['too-large','invalid','files','files-changed','conflict','mount','name-blocked','full','duplicate','upload-limit','visit-limit','adoption-limit','adopted','file','away','busy','visitor'].includes(code)?t('rehome.error.'+code):error?.status===404?t('rehome.error.disabled'):error?.status!==undefined||error?.message==='network'?t('rehome.error.network'):t('rehome.error.busy');};
 const failure=code=>Object.assign(Error(code),{code});
 const fileTypes=new Map([['catz','.cat'],['dogz','.dog'],['textures','.bmp'],['palettes','.bmp'],['sounds','.pzsound']]);
 function fileList(p,files,description){
  if(!Array.isArray(files)||!files.length||files.length>64)throw failure('files');
  const list=node('div');
  list.className='nd-list nd-sunken nd-scroll';
  Object.assign(list.style,{maxHeight:'26vh',overflow:'auto',overflowWrap:'anywhere',padding:'4px'});
  let total=0;
  for(const {folder,name,bytes,sha256} of files){
   const size=bytes instanceof Uint8Array?bytes.length:bytes;
   if(!(bytes instanceof Uint8Array)&&(typeof sha256!=='string'||!/^[0-9a-f]{64}$/.test(sha256))||
      !fileTypes.has(folder)||typeof name!=='string'||!name.toLowerCase().endsWith(fileTypes.get(folder))||
      !name||name.length>255||/[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(name)||
      !Number.isSafeInteger(size)||size<=0||(total+=size)>32*1024*1024)throw failure('files');
   list.appendChild(node('div',folder+' / '+name+' ('+Math.ceil(size/1024)+' KB)'));
  }
  p.body.append(node('p',t(description)),list);
 }
 function checkedFiles(approved,files){
  if(!Array.isArray(files)||files.length!==approved.length)throw failure('files-changed');
  return approved.map(({folder,name,bytes,sha256},i)=>{
   const claim=files[i];
   if(claim?.folder!==folder||claim.name!==name||typeof claim.data!=='string'||claim.data.length!==4*Math.ceil(bytes/3))throw failure('files-changed');
   const data=decode(claim.data);
   if(data.length!==bytes)throw failure('files-changed');
   return {folder,name,bytes:data,sha256};
  });
 }
 const shareChoice=createBrowserRehomingShareChoice(storage);
 // The name check of shared pets, here for a word before any upload (browser-rehoming-name-filter.js); the server decides.
 const endpoint=()=>playerSetting?.serverUrl??origin;
 const transport=createRehomeTransport({fetch,origin,desktop});
 let nameCheck=null;
 function namesFor(serverUrl){
  if(nameCheck?.serverUrl!==serverUrl||!nameCheck){
   nameCheck={serverUrl,rules:createBrowserRehomingNameCheck({enabled:server()&&(playerSetting?.usesCustomServer===true||uiConfiguration.rehoming?.nameFilter===true),
    fetch:(path,options)=>transport(serverUrl,path,options)})};
  }
  return nameCheck.rules;
 }
 async function api(path,body,{keepalive=false,serverUrl=endpoint()}={}){
  let response;try{response=await transport(serverUrl,path,body===undefined?{cache:'no-store'}:{method:'POST',cache:'no-store',keepalive,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}catch(error){throw Object.assign(Error('network'),{cause:error});}
  let data=null;try{data=await response.json();}catch{}
  if(!response.ok)throw Object.assign(Error(data?.error??`HTTP ${response.status}`),{code:data?.error,status:response.status});return data;
 }
 // The visit in progress: its claim is renewed while the game reports the visitor out,
 // and released when the visit ends any way but an adoption.
 function endVisit({release=true,keepalive=false}={}){
  const v=visit;if(!v)return;
  // Never race the server's adoption decision with a release on pagehide.
  if(v.confirming){v.endAfterConfirmation={release,keepalive};return;}
  visit=null;clearInterval(v.watch);clearInterval(v.renew);
  if(release&&!v.adopted&&!v.lost)void api(`/api/rehoming/pets/${v.id}/release`,{claim:v.claim},{keepalive,serverUrl:v.serverUrl}).catch(()=>{});
  void v.runtime.forget?.()?.catch?.(()=>{});
 }
 function startVisit(id,claim,name,live,renewSeconds,serverUrl){
  const v={id,claim,name,serverUrl,runtime:live,adopted:false,lost:false,checking:false};visit=v;
  v.watch=setInterval(async()=>{
   if(visit!==v||v.checking||v.confirming)return;
   // The visit notice gives way to a game dialog (Adopt Now's naming dialog opens over the same place).
   if(v.notice&&Date.now()-v.notice<9000&&container.querySelector('[role=dialog][data-native-dialog-id]')){v.notice=0;notify(null);}
   const accepted=v.adopted;
   v.checking=true;
   let state;
   try{state=await v.runtime.visitor();}catch{state=null;}finally{v.checking=false;}
   // A poll started before the pledge cannot decide the outcome of the save.
   if(visit!==v||v.confirming||accepted!==v.adopted)return;
   if(state&&!state.outcome)return;
   if(state?.outcome==='adopted')v.adopted=true;
   else if(v.adopted)notify(t('rehome.error.save',{id}),'alert');
   else if(state?.leaving&&!v.lost&&!v.failed)notify(t('rehome.wentHome',{name}));
   endVisit();
  },1000);
  const held=()=>visit===v&&!v.confirming&&!v.adopted&&!v.lost;
  v.renew=setInterval(async()=>{
   if(!held())return;
   try{await api(`/api/rehoming/pets/${id}/renew`,{claim},{serverUrl});}
   catch(error){
    if(held()&&error.status===409){
     v.lost=true;v.notice=0;
     notify(t('rehome.error.expired'),'alert');
     void v.runtime.sendHome().catch(()=>{});
    }
   }
  },Math.max(5,renewSeconds)*1000);
 }
 // Adopt Now, after the naming dialog and the pledge: the server must accept the adoption of a claim still held.
 async function confirmVisit(){
  const v=visit;if(!v||v.lost||v.confirming||v.adopted||!playerEnabled())return false;
  v.confirming=true;v.notice=0;
  try{
   const result=await api(`/api/rehoming/pets/${v.id}/adopted`,{claim:v.claim},{serverUrl:v.serverUrl});
   if(result?.adopted!==true)throw failure('unconfirmed');
   v.adopted=true;return true;
  }catch(error){
   v.failed=true;
   if(error.status===409){v.lost=true;notify(t('rehome.error.expired'),'alert');}
   else if(error.status===429)notify(message(error),'alert');
   else notify(t('rehome.error.unconfirmed',{id:v.id}),'alert');
   return false;
  }finally{
   v.confirming=false;
   if(v.endAfterConfirmation)endVisit(v.endAfterConfirmation);
   else if(v.stopAfterConfirmation)stopUsingServer();
  }
 }
 function close(){const p=active;if(!p)return;active=null;p.overlay.remove();if(p.previous?.isConnected)p.previous.focus?.({preventScroll:true});}
 // One classic port panel at a time over the game area.
 function panel(title,kind,width='400px'){
  close();const d=doc();installClassicDialogStyle(d);installPhoneStyle(d);const previous=d.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(d,title,()=>{if(!p.busy)close();},t('dialog.closeWindow'));
  overlay.dataset.browserOptions='rehoming';overlay.dataset.rehoming=kind;Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title);dialog.tabIndex=-1;dialog.style.width=width;
  const status=node('p');status.setAttribute('role','alert');Object.assign(status.style,{margin:'8px 0 0',color:'#a00000',whiteSpace:'pre-wrap'});
  const p={overlay,dialog,body,status,previous,busy:false,buttons:[]};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!p.busy)close();return;}if(e.key==='Tab'){const items=[...dialog.querySelectorAll('button,input,[role=option][tabindex="0"]')].filter(x=>!x.disabled&&x.tabIndex!==-1);if(!items.length){e.preventDefault();return;}const first=items[0],last=items.at(-1);if(e.shiftKey&&(d.activeElement===first||d.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(d.activeElement===last||d.activeElement===dialog)){e.preventDefault();first.focus();}}});
  overlay.appendChild(dialog);container.appendChild(overlay);active=p;dialog.focus({preventScroll:true});return p;
 }
 // The row of buttons stays at the window's bottom when its size grip makes it taller (browser-window-resize.js).
 function footer(p,rows){p.body.appendChild(p.status);const row=node('div');row.dataset.windowFooter='true';Object.assign(row.style,{display:'flex',justifyContent:'flex-end',flexWrap:'wrap',gap:'6px',marginTop:'10px'});
  for(const [label,action,{primary=false}={}]of rows){const b=classicPushButton(doc(),label);if(primary)b.classList.add('nd-default');b.addEventListener('click',()=>{if(!b.disabled)action();});row.appendChild(b);p.buttons.push(b);}p.body.appendChild(row);return p.buttons;}
 async function busy(p,work){if(p.busy)return;p.busy=true;p.status.textContent='';p.status.style.color='#000';p.status.textContent=t('rehome.working');const states=p.buttons.map(b=>b.disabled);for(const b of p.buttons)b.disabled=true;p.dialog.setAttribute('aria-busy','true');
  try{await work();}catch(error){if(active===p){p.status.style.color='#a00000';p.status.textContent=message(error);}}
  finally{p.busy=false;p.dialog.setAttribute('aria-busy','false');if(active===p){p.buttons.forEach((b,i)=>{if(b.isConnected)b.disabled=states[i];});if(p.status.textContent===t('rehome.working'))p.status.textContent='';}}}
 // A classic list box of pets. A click or an arrow key shows a row (onShow(index)); a row that can be chosen is then the
 // chosen one (onPick(index)), one that cannot (its reason is in its text) leaves nothing chosen (onPick(-1)).
 function list(box,rows,onPick,onShow){
  box.replaceChildren();
  box.setAttribute('aria-busy','false');
  const options=rows.map((row,i)=>{const o=node('div',row.text);o.setAttribute('role','option');o.setAttribute('aria-selected','false');o.tabIndex=i===0?0:-1;o.dataset.rehomingPet=row.id;if(row.disabled){o.setAttribute('aria-disabled','true');o.className='nd-disabled';}
   o.addEventListener('click',()=>select(i));o.addEventListener('keydown',e=>{const step=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;if(step){e.preventDefault();const next=Math.max(0,Math.min(rows.length-1,i+step));select(next);options[next].focus();}});box.appendChild(o);return o;});
  let at=0; // the row shown last (the first row holds the tab stop until one is shown); only it and the new row change
  function select(i){const ok=!rows[i].disabled;for(const k of at===i?[i]:[at,i]){const o=options[k];o.setAttribute('aria-selected',String(ok&&k===i));o.dataset.rehomingShown=String(k===i);o.tabIndex=k===i?0:-1;}at=i;onShow(i);onPick(ok?i:-1);}
 }
 // The pet's picture as the Petz Profile frames it (its control 1182, 116x88): 108x80 inside a black frame line three pixels off it;
 // a file without a usable picture gives the empty frame.
 function picture(rgba){const frame=node('div'),canvas=node('canvas');canvas.width=108;canvas.height=80;canvas.setAttribute('aria-hidden','true');canvas.dataset.rehomingPicture=rgba?'pet':'none';Object.assign(canvas.style,{display:'block',width:'108px',height:'80px',background:'#d4d0c8'});
  Object.assign(frame.style,{flex:'none',border:'1px solid #000',padding:'3px',lineHeight:'0',background:'#d4d0c8'});frame.appendChild(canvas);
  const ctx=rgba&&canvas.getContext?.('2d');if(ctx){const image=ctx.createImageData(108,80);image.data.set(rgba);ctx.putImageData(image,0,0);}return frame;}
 // The picture with "Name the Breed" under it, as the profile's top left corner.
 function portrait(rgba,title){const column=node('div'),name=node('p',title);column.dataset.rehomingPortrait='true';Object.assign(column.style,{flex:'none',display:'flex',flexDirection:'column',alignItems:'flex-start',gap:'4px',minWidth:'0',maxWidth:'100%'});
  name.dataset.rehomingName='true';name.title=title;Object.assign(name.style,{margin:'0',maxWidth:'100%',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'});column.append(picture(rgba),name);return column;}
 // The side panel: the portrait, "Petz Info:" over a sunken white box of [label, value] rows, and a line for the reason a row cannot
 // be chosen. Every part has a fixed height, so the dialog does not change size with what is shown.
 function side(){
  const box=node('div'),top=node('div'),label=node('p',t('rehome.infoTitle')),info=node('div'),reason=node('p');box.dataset.rehomingSide='true';box.setAttribute('role','group');box.setAttribute('aria-label',t('rehome.infoTitle'));box.setAttribute('aria-live','polite');
  Object.assign(box.style,{flex:'none',width:'214px',display:'flex',flexDirection:'column',gap:'4px',minWidth:'0'});top.dataset.rehomingTop='true';Object.assign(top.style,{flex:'none',minHeight:'106px'});label.style.margin='0';
  info.className='nd-sunken nd-scroll';info.dataset.rehomingInfo='true';info.tabIndex=-1;Object.assign(info.style,{flex:'none',height:'106px',overflow:'auto',background:'#fff',padding:'2px 4px',boxSizing:'border-box'});
  reason.dataset.rehomingReason='true';reason.className='nd-disabled';Object.assign(reason.style,{flex:'none',margin:'0',height:'2.4em',overflow:'hidden'});box.append(top,label,info,reason);
  const text=value=>{const e=node('p',value);e.style.margin='0';info.replaceChildren(e);};
  return{box,hint(hint=t('rehome.panelHint')){top.replaceChildren(portrait(null,''));text(hint);reason.textContent='';box.dataset.rehomingShown='';},
   show(id,title,pet,why=''){top.replaceChildren(portrait(pet?.rgba??null,title));reason.textContent=why;box.dataset.rehomingShown=id;box.dataset.rehomingLoaded=String(pet!==null);
    if(pet===null)text(t('rehome.loading'));else if(!pet.rows.length)text(pet.error??t('rehome.infoNone'));
    else{const grid=node('div');Object.assign(grid.style,{display:'grid',gridTemplateColumns:'auto minmax(0,1fr)',gap:'1px 8px'});for(const [name,value]of pet.rows)grid.append(node('span',name),node('span',value));info.replaceChildren(grid);}}};
 }
 // Build the full window before the roster or server request can yield a frame.
 function browseFrame(parent,label){
  const both=node('div'),box=node('div'),view=side();
  both.dataset.rehomingBrowse='true';Object.assign(both.style,{display:'flex',gap:'10px',alignItems:'stretch',margin:'6px 0'});
  box.className='nd-list nd-sunken nd-scroll';box.dataset.windowGrow='true';
  Object.assign(box.style,{flex:'1 1 auto',contain:'size',minHeight:'214px',minWidth:'0',overflowY:'auto'});
  box.setAttribute('role','listbox');box.setAttribute('aria-label',label);box.setAttribute('aria-busy','true');
  box.appendChild(node('p',t('rehome.loading')));view.hint();both.append(box,view.box);parent.appendChild(both);
  return{box,view,unavailable(text){
   view.hint('');box.setAttribute('role','status');box.replaceChildren(node('p',text));box.setAttribute('aria-busy','false');
  }};
 }
 // A list with its side panel. load(row) gives {rgba, rows} for a row. It runs when the row is first shown, after `wait`
 // milliseconds and only if the player is still on that row (so running down the list with the arrow keys asks for the pet
 // the player stops on, not for every pet passed); its answer is kept for this dialog, and a load that failed shows why and
 // is tried again the next time the row is shown.
 function browse(p,{box,view},rows,onPick,load,wait=0){
  const loaded=new Map();let shown=-1;
  const pause=()=>wait>0?new Promise(resolve=>setTimeout(resolve,wait)):Promise.resolve();
  list(box,rows,onPick,i=>{shown=i;const row=rows[i],why=row.disabled?row.text:'';
   if(!loaded.has(i))loaded.set(i,pause().then(async()=>{if(active!==p||shown!==i){loaded.delete(i);return;}let pet;
    try{const got=await load(row);pet={rgba:got?.rgba??null,rows:Array.isArray(got?.rows)?got.rows:[]};loaded.set(i,pet);}catch(error){pet={rgba:null,rows:[],error:message(error)};loaded.delete(i);}
    if(active===p&&shown===i)view.show(row.id,row.title,pet,why);}));
   const pet=loaded.get(i);view.show(row.id,row.title,typeof pet?.then==='function'?null:pet,why);});
 }
 function lines(p,texts,image=null){const row=node('div');Object.assign(row.style,{display:'flex',gap:'12px',alignItems:'center'});if(image)row.appendChild(image);const text=node('div');for(const line of texts)if(line){const e=node('p',line);e.style.margin='0 0 6px';text.appendChild(e);}row.appendChild(text);p.body.appendChild(row);}
 function done(title,text){const p=panel(title,'done');lines(p,[text]);const [ok]=footer(p,[[t('rehome.ok'),close,{primary:true}]]);ok.focus();}
 // The screens have different instructions and only one has a sharing checkbox.
 // Keep the opposite switch under the pointer, within the visible game area.
 function switchList(from,kind){
  // On small screens both switches occupy the same row in the sticky footer.
  const before=active.overlay.style.transform?null:from.getBoundingClientRect?.();
  void open(kind);
  const target=active?.buttons[0];
  if(!before||!target?.dataset.rehomingChoice)return;
  const {body,overlay,dialog}=active,area=overlay.getBoundingClientRect(),bounds=dialog.getBoundingClientRect();
  if(!area.width)return;
  const scale=overlay.offsetWidth/area.width;
  if(body.scrollHeight>body.clientHeight)body.scrollTop=(target.getBoundingClientRect().top-before.top)*scale;
  const after=target.getBoundingClientRect();
  const dx=Math.max(area.left-bounds.left,Math.min(area.right-bounds.right,before.left-after.left));
  const dy=Math.max(area.top-bounds.top,Math.min(area.bottom-bounds.bottom,before.top-after.top));
  dialog.style.translate=`${dx*scale}px ${dy*scale}px`;
 }
 function browseFooter(p,other,label,action){
  const rows=[[label,action,{primary:true}],[t('rehome.cancel'),close]];
  if(other)rows.unshift([t(other==='adopt'?'rehome.lookingTitle':'rehome.chooseReturn'),()=>switchList(swap,other)]);
  const buttons=footer(p,rows),swap=other?buttons[0]:null,next=buttons.at(-2),cancel=buttons.at(-1);
  if(swap){p.dialog.dataset.rehomingLists='true';swap.dataset.rehomingChoice=other;swap.style.marginRight='auto';}
  next.disabled=true;
  return{next,cancel,swap};
 }
 // "choose" is the Adoption Center button event in both runtimes.
 function openChooser(){return lookingAllowed()?openLooking():openReturn();}
 // Return a Pet to the Adoption Center.
 async function openReturn(){
  const rt=runtime();if(!playerEnabled()||!rt||!policy.allowed(BROWSER_REHOMING_CONTROLS.button))return;
  const p=panel(t('rehome.title'),'rehome',BROWSE_WIDTH);
  p.body.appendChild(node('p',t('rehome.intro')));
  const frame=browseFrame(p.body,t('rehome.title'));
  let state,chosen=-1;
  let share=null;if(shareShown()){const line=node('label'),box=node('input');box.type='checkbox';box.dataset.rehomingShare='true';box.disabled=true;box.checked=shareChoice.initial(policy.allowed(BROWSER_REHOMING_CONTROLS.share));Object.assign(line.style,{display:'flex',alignItems:'center',gap:'4px',margin:'6px 0'});line.append(box,node('span',t('rehome.share')));p.body.appendChild(line);share=box;}
  const {next,cancel}=browseFooter(p,lookingAllowed()?'adopt':null,t('rehome.next'),
   ()=>confirmReturn(state.pets[chosen],share?.checked===true&&!share.disabled,!!share&&!share.disabled));
  function unavailable(text){
   frame.unavailable(text);
   if(share){share.disabled=true;share.parentElement.style.visibility='hidden';}
   next.remove();cancel.textContent=t('rehome.ok');cancel.classList.add('nd-default');
   if(doc().activeElement===p.dialog)cancel.focus({preventScroll:true});
  }
  try{state=await rt.snapshot();}catch(error){if(active===p)unavailable(message(error));return;}
  if(active!==p)return;
  if(!state.available||!state.pets.length){unavailable(t(state.available?'rehome.none':'rehome.away'));return;}
  if(share)share.disabled=!policy.allowed(BROWSER_REHOMING_CONTROLS.share);
  const rows=state.pets.map(pet=>({id:pet.id,disabled:pet.reason!==null,title:t('rehome.pet',{name:pet.name,breed:pet.breed}),text:pet.reason?t('rehome.reason.'+pet.reason,{name:pet.name,breed:pet.breed}):t('rehome.pet',{name:pet.name,breed:pet.breed})}));
  // A pet of the player's: its saved picture (the file's, as the confirmation shows) and the game's own words for it.
  browse(p,frame,rows,i=>{chosen=i;next.disabled=i<0;},async row=>{const live=runtime();if(!live)throw failure('away');const [file,words]=await Promise.all([Promise.resolve(live.file(row.id)).catch(()=>null),Promise.resolve(live.describe({id:row.id})).catch(()=>null)]);
   const bytes=file&&decode(file.data);return{rgba:bytes?browserRehomingPicture(bytes,await storedCoverage(bytes)):null,rows:words?.rows};});
  // With the box ticked, a pet whose name the server's name check would refuse cannot go on: the dialog says why and what to do
  // (rename it, or return it without sharing). Read after the list's and the box's own handlers, and when the rules arrive.
  if(share&&!share.disabled){const names=namesFor(endpoint());const named=()=>{const pet=state.pets[chosen],no=!!pet&&share.checked&&names.blocked(pet.name);if(pet)next.disabled=no;p.status.textContent=no?t('rehome.nameBlocked',{name:pet.name}):'';p.status.dataset.rehomingNameBlocked=String(no);};
   for(const type of ['click','keydown','change'])p.body.addEventListener(type,named);void names.load().then(()=>{if(active===p)named();});}
 }
 function recoveryPolicy(){
  // The desktop configuration is packaged locally and a custom host has its own policy.
  const hours=uiConfiguration.rehoming?.adoptedRetentionHours;
  if(desktop||playerSetting?.usesCustomServer||endpoint()!==origin||!Number.isSafeInteger(hours)||hours<1)return t('rehome.recoveryUnknown');
  return hours===1?t('rehome.recoveryHour'):t('rehome.recoveryHours',{hours});
 }
 async function confirmReturn(pet,shared,remember){
  const rt=runtime();if(!playerEnabled()||!rt||!pet)return;const p=panel(t('rehome.confirmTitle',{name:pet.name}),'confirm-return');
  let file=null;try{file=await rt.file(pet.id);}catch{}if(active!==p)return;const bytes=file?decode(file.data):null,coverage=await storedCoverage(bytes);if(active!==p)return;
  const details=[t('rehome.confirmText',{name:pet.name,breed:pet.breed}),t('rehome.confirmFinal',{name:pet.name})];
  if(shared)details.push(t('rehome.confirmShare',{name:pet.name}),recoveryPolicy());
  else details.push(t('rehome.confirmPrivate',{name:pet.name}));
  lines(p,details,portrait(bytes&&browserRehomingPicture(bytes,coverage),t('rehome.pet',{name:pet.name,breed:pet.breed})));
  let files=[];
  if(shared&&bytes&&attachments){
   try{
    files=await attachments.collect(bytes);
    if(active!==p)return;
    if(files.length)fileList(p,files,'rehome.shareFiles');
   }catch(error){
    if(active!==p)return;
    p.status.textContent=t(error instanceof RangeError?'rehome.error.too-large':error?.code==='replacement'?'rehome.error.replacement':'rehome.error.files');
    footer(p,[[t('rehome.cancel'),openReturn,{primary:true}]]);
    return;
   }
  }
  const [, no]=footer(p,[[t('rehome.yes',{name:pet.name}),()=>busy(p,async()=>{
   const live=runtime();if(!live)throw failure('away');let offer=null;const serverUrl=endpoint();
   // The player's own file is checked as Local Files checks it (ownPet): what the game reads but does not write (a sex or spayed
   // byte above 1, a saved trait outside 0..100, other bytes in the LnZ text) goes to the server, which repairs it in the copy it stores.
   if(shared){if(!bytes)throw failure('file');try{readRehomingPet(bytes,{ownPet:true,requireIdentity:files.some(f=>f.folder==='sounds'||f.folder==='palettes')});}catch{throw failure('invalid');}offer=await api('/api/rehoming/pets',{pet:file.data,...(files.length?{files:files.map(({folder,name,bytes})=>({folder,name,data:encode(bytes)}))}:{}),...(coverage?{portraitMask:encodePetPortraitMask(coverage)}:{})},{serverUrl});}
   let returned=false;try{if(active===p&&playerEnabled())returned=await live.surrender(pet.id);}finally{if(offer&&!returned)await api(`/api/rehoming/pets/${offer.id}/withdraw`,{withdraw:offer.withdraw},{serverUrl}).catch(()=>{});}
   if(!returned)throw failure('busy');
   // The choice is remembered when a surrender is confirmed with the check box shown and enabled (as the port's OK/Cancel panels save on OK).
   if(remember)shareChoice.save(shared);
   if(active===p)done(t('rehome.title'),shared?t('rehome.shared',{name:pet.name}):t('rehome.returned',{name:pet.name}));
  })],[t('rehome.no',{name:pet.name}),()=>{if(!p.busy)void openReturn();},{primary:true}]]);no.focus();
 }
 // Petz Looking for a Home: the chosen pet comes out of the Door as a visitor.
 async function openLooking(){
  const rt=runtime();if(!playerEnabled()||!rt||!lookingAllowed())return;
  const p=panel(t('rehome.lookingTitle'),'looking',BROWSE_WIDTH);
  const results=node('div');
  p.body.append(node('p',t('rehome.lookingIntro',{time:duration()})),results);
  const frame=browseFrame(results,t('rehome.lookingTitle'));
  let pets,state,chosen=-1;
  const {next,cancel,swap:giveBack}=browseFooter(p,returnShown()?'rehome':null,t('rehome.meet'),
   ()=>pets[chosen]?.files===true?review(p,pets[chosen],state.breeds):meet(p,pets[chosen],state.breeds));
  if(giveBack&&!policy.allowed(BROWSER_REHOMING_CONTROLS.button)){
   const why=node('p',t('rehome.chooseUnavailable'));why.id='rehoming-return-why';why.className='nd-disabled';
   results.appendChild(why);giveBack.disabled=true;giveBack.setAttribute('aria-describedby',why.id);
  }
  function unavailable(text){
   frame.unavailable(text);next.remove();cancel.textContent=t('rehome.ok');cancel.classList.add('nd-default');
   if(doc().activeElement===p.dialog)(giveBack&&!giveBack.disabled?giveBack:cancel).focus({preventScroll:true});
  }
  if(visit){unavailable(t('rehome.error.visitor'));return;}
  try{
   [{pets},state]=await Promise.all([api('/api/rehoming/pets'),rt.snapshot()]);
   if(active!==p)return;
   const installed=new Set(state.breeds.map(name=>name.toLowerCase()));
   pets=pets.filter(pet=>pet.files===true?attachments:installed.has(pet.breed.toLowerCase()));
  }catch(error){if(active===p)unavailable(message(error));return;}
  if(!state.available||!state.room||!pets.length){unavailable(t(!state.available?'rehome.away':!state.room?'rehome.error.slots':'rehome.lookingNone'));return;}
  // A listed pet: the server's preview of it (never its file, which only a claim hands over); the game words its facts.
  browse(p,frame,pets.map(pet=>({id:pet.id,title:t('rehome.pet',{name:pet.name,breed:pet.breed}),text:t('rehome.pet',{name:pet.name,breed:pet.breed})})),i=>{chosen=i;next.disabled=i<0;next.textContent=t(pets[i]?.files===true?'rehome.review':'rehome.meet');},async row=>{
   const shown=await api(`/api/rehoming/pets/${row.id}/preview`),live=runtime();let rgba=null;try{if(typeof shown?.picture==='string'&&shown.picture.length<=PICTURE_TEXT)rgba=browserRehomingPicture(decode(shown.picture),shown.portraitMask===undefined?null:decodePetPortraitMask(shown.portraitMask));}catch{}
   const words=live?await Promise.resolve(live.describe({species:shown?.species,breed:shown?.breed,facts:shown?.facts})).catch(()=>null):null,rows=Array.isArray(words?.rows)?[...words.rows]:[];
   if(rows.length&&Number.isInteger(shown?.since)&&shown.since>0)rows.push([t('rehome.waitingSince'),new Date(shown.since*1000).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})]);return{rgba,rows};},LISTED_WAIT);
  if(doc().activeElement===p.dialog)frame.box.children[0].focus({preventScroll:true});
 }
 const duration=()=>visitSeconds===60?t('rehome.minute'):visitSeconds>60&&visitSeconds%60===0?t('rehome.minutes',{count:visitSeconds/60}):t('rehome.seconds',{count:visitSeconds});
 function review(p,pet,breeds){
  return busy(p,async()=>{
   const preview=await api(`/api/rehoming/pets/${pet.id}/preview`);
   if(active!==p||!playerEnabled())return;
   const q=panel(t('rehome.reviewTitle',{name:pet.name}),'review-files');
   try{fileList(q,preview?.files,'rehome.installFiles');}
   catch{q.body.appendChild(node('p',t('rehome.error.files')));footer(q,[[t('rehome.cancel'),openLooking]]);return;}
   const [,cancel]=footer(q,[[t('rehome.install'),()=>meet(q,pet,breeds,preview.files)],[t('rehome.cancel'),openLooking,{primary:true}]]);
   cancel.focus();
  });
 }
 function meet(p,pet,breeds,approved=null){
  if(!pet)return;
  return busy(p,async()=>{
   const live=runtime();if(!live)throw failure('away');if(visit)throw failure('visitor');
   const serverUrl=endpoint();
   const claim=await api(`/api/rehoming/pets/${pet.id}/claim`,approved?{files:true}:{},{serverUrl}),release=()=>api(`/api/rehoming/pets/${pet.id}/release`,{claim:claim.claim},{serverUrl}).catch(()=>{});
   // The server's check again, in this browser, before the game sees the file.
   try{
    const bytes=decode(claim.pet),info=readRehomingPet(bytes,approved?{requireIdentity:approved.some(f=>f.folder==='sounds'||f.folder==='palettes')}:{breeds:new Set(breeds)});
    const mask=claim.portraitMask===undefined?null:decodePetPortraitMask(claim.portraitMask);
    if(!approved&&claim.files!==undefined)throw failure('files-changed');
    if(approved){
     if(active!==p||!playerEnabled()){await release();return;}
     if(info.name!==pet.name||info.breed!==pet.breed||info.species!==pet.species)throw failure('files-changed');
     const files=checkedFiles(approved,claim.files);
     if(!breeds.some(name=>name.toLowerCase()===pet.breed.toLowerCase())&&!files.some(f=>f.folder==='catz'||f.folder==='dogz'))throw failure('files');
     const install=await attachments.prepare(bytes,files);
     if(active!==p||!playerEnabled()){await release();return;}
     await install();
     readRehomingPet(bytes,{breeds:new Set((await live.snapshot()).breeds)});
    }
    if(mask)await writePetPortraitCoverage(savedPetPortraitDib(bytes),mask).catch(()=>{});
   }catch(error){
    await release();
    if(error?.code==='files-changed')throw error;
    if(approved)throw failure(['exists','disabled'].includes(error?.code)||error?.code?.startsWith?.('breed:')?'conflict':error?.code==='mount'?'mount':'files');
    throw failure('invalid');
   }
   if(active!==p||!playerEnabled()){await release();return;}
   let result;try{result=await live.visit(claim.pet);}catch(error){await release();throw error;}
   if(!result?.out){await release();throw failure(result?.reason==='away'?'away':'busy');}
   if(active!==p||!playerEnabled()){try{await live.sendHome();}finally{await release();}return;}
   startVisit(pet.id,claim.claim,result.name,live,claim.renew??30,serverUrl);
   if(active===p)close();notify(t('rehome.visiting',{name:result.name,time:duration()}));visit.notice=Date.now();
  });
 }
 function stopUsingServer(){
  close();
  if(!visit)return;
  // Finish an adoption the player already confirmed before settling its claim.
  if(visit.confirming){visit.stopAfterConfirmation=true;return;}
  if(visit.adopted)return; // Keep watching the first local save.
  void visit.runtime.sendHome().catch(()=>{});
  endVisit();
 }
 playerSetting?.subscribe(on=>{if(!on)stopUsingServer();});
 playerSetting?.subscribeServer?.(stopUsingServer);
 async function open(kind){if(!playerEnabled())return;try{if(kind==='choose')await openChooser();else if(kind==='rehome')await openReturn();else if(kind==='adopt')await openLooking();}catch(error){if(active){active.status.style.color='#a00000';active.status.textContent=message(error);}}}
 // A stopped worker may never answer the next visit poll. Keep the public
 // reference in the dialog description, outside the shareable error report.
 function recoveryNotice(){
  return visit&&(visit.confirming||visit.adopted)?t('rehome.error.interrupted',{id:visit.id}):'';
 }
 return Object.freeze({open,close,confirmVisit,endVisit,recoveryNotice,visiting:()=>visit!==null,get busy(){return Boolean(active?.busy);}});
}
// The list dialogs' width (list and side panel side by side). Phone layout: the list rows become touch targets
// (browser-mobile-layout.js reflows the panel itself, whose body scrolls over its buttons); on a narrow screen the
// side panel goes under the list.
const BROWSE_WIDTH='620px';
// How long the player must rest on a listed pet's row before the server is asked for it (milliseconds).
const LISTED_WAIT=150;
const styled=new WeakSet();
function installPhoneStyle(doc){if(styled.has(doc)||typeof doc.defaultView?.CSSStyleSheet!=='function')return;const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync('[data-rehoming] [role=option][aria-disabled=true][data-rehoming-shown=true]{outline:1px dotted #000;outline-offset:-1px}[data-rehoming-info] span:first-child,[data-rehoming-info] span:nth-child(odd){white-space:nowrap}'+
  smallGameControlsMedia(doc.defaultView)+'{[data-rehoming-choice]{flex-basis:100%}'+
  '[data-rehoming-lists]{height:100%}[data-rehoming-lists]>.nd-scroll{display:flex;flex-direction:column;padding-bottom:0!important}'+
  '[data-rehoming-lists]>.nd-scroll>*{flex:none}[data-rehoming-lists] [role=alert]{margin-top:auto!important}'+
  '[data-rehoming-lists] [data-window-footer]{bottom:0!important}'+
  '[data-rehoming] [role=listbox]{height:auto!important;max-height:40vh}[data-rehoming] [role=option]{min-height:44px;line-height:44px;font-size:16px;white-space:normal}[data-rehoming] p{font-size:16px;line-height:22px}[data-rehoming-browse] .nd-list{min-height:132px!important;max-height:none}[data-rehoming-side]{width:230px!important}[data-rehoming-top]{min-height:116px!important}[data-rehoming-info]{height:118px!important;font-size:16px;line-height:22px}}'+
  '@media (max-width:640px){[data-rehoming-browse]{flex-direction:column}[data-rehoming-browse] .nd-list{min-height:132px!important;max-height:30vh!important}[data-rehoming-side]{width:auto!important}[data-rehoming=looking] [data-rehoming-info]{height:164px!important}}');doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];styled.add(doc);}
