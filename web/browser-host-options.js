import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';
// Per-room host policy, shared by page controls and the native worker.
export const BROWSER_HOST_OPTIONS_KEY='petz-port.host-options';
export const BROWSER_HOST_MODES=Object.freeze([['none','No hosts'],['original','Original hosts only'],['modded','Modded hosts only'],['all','All hosts']].map(Object.freeze));
export const BROWSER_HOST_ROOMS=Object.freeze(NATIVE_ROOM_HOSTS.filter(({key})=>!['adoptionCenter','familyRoom','nursery','kitchen','salon'].includes(key)).map(({key,label,original,modded})=>Object.freeze({key,label,hasHosts:original.length+modded.length>0})));
export function createBrowserHostSettings({storage=null}={}){
 const emptyRooms=new Set(BROWSER_HOST_ROOMS.filter(r=>!r.hasHosts).map(r=>r.key)),normalize=(key,mode)=>emptyRooms.has(key)?'none':mode;
 const keys=NATIVE_ROOM_HOSTS.map(r=>r.key),valid=value=>BROWSER_HOST_MODES.some(([mode])=>mode===value)&&value!=='modded',listeners=new Set();let memory=null;
 const defaults=mode=>Object.fromEntries(keys.map(key=>[key,normalize(key,mode)]));
 function stored(){let text;try{text=storage?.getItem(BROWSER_HOST_OPTIONS_KEY)??memory;}catch{text=memory;}if(!text)return null;try{const value=JSON.parse(text);if(value?.version!==1||!value.rooms||Array.isArray(value.rooms))return null;return Object.fromEntries(keys.map(key=>[key,normalize(key,valid(value.rooms[key])?value.rooms[key]:'original')]));}catch{return null;}}
 let cached=stored();
 function snapshot(){return {...(cached??defaults('original'))};}
 function apply(value){const next={};for(const key of keys){if(!valid(value?.[key]))throw TypeError('Invalid host mode for '+key);next[key]=normalize(key,value[key]);}const before=snapshot();if(keys.every(key=>before[key]===next[key])&&cached)return;const text=JSON.stringify({version:1,rooms:next});storage?.setItem(BROWSER_HOST_OPTIONS_KEY,text);memory=text;cached=next;for(const listener of listeners)listener({...next});}
 return Object.freeze({rooms:BROWSER_HOST_ROOMS,snapshot,apply,
  get(key){if(!keys.includes(key))throw TypeError('Unknown host room '+key);return cached?.[key]??normalize(key,'original');},
  set(key,mode){if(!keys.includes(key)||!valid(mode))throw TypeError('Invalid host choice');apply({...snapshot(),[key]:mode});},
  migrateLegacy(disabled){if(cached)return false;const next=defaults(disabled?'none':'original');try{apply(next);}catch{cached=next;memory=JSON.stringify({version:1,rooms:next});}return true;},
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}

export async function buildBrowserHostPanel(p,{node,hosts,close,isActive,i18n}){
 const t=(key,fallback)=>i18n?.t(key)??fallback;let initial=null,accepted=false;
 const fields=new Map(),values=()=>({...initial,...Object.fromEntries([...fields].map(([key,select])=>[key,select.value]))});
 const note=node('p',t('hosts.description','Choose which hosts may visit each room.'));p.body.appendChild(note);
 const rows=node('div');rows.className='nd-scroll';Object.assign(rows.style,{display:'grid',gridTemplateColumns:'minmax(130px,1fr) minmax(160px,1fr)',gap:'6px 12px',maxHeight:'420px',overflowY:'auto'});p.body.appendChild(rows);
 for(const {key,label,hasHosts}of hosts.rooms){
  const title=node('label'),caption=node('span',t('hosts.room.'+key,label)),select=node('select');title.appendChild(caption);
  select.className='nd-combo';select.setAttribute('aria-label',t('hosts.room.'+key,label));select.dataset.hostRoom=key;
  for(const [value,text]of BROWSER_HOST_MODES){const option=node('option',t('hosts.mode.'+value,text));option.value=value;option.disabled=value==='modded'||(!hasHosts&&value!=='none');select.appendChild(option);}
  select.disabled=true;fields.set(key,select);title.appendChild(select);title.style.display='contents';rows.appendChild(title);p.controls.push({element:select,allowed:()=>initial!==null});
  select.addEventListener('change',()=>{if(!isActive()||select.disabled||p.closing)return;void hosts.apply(values()).catch(error=>{if(isActive())p.error.textContent=String(error.message??error);});});
 }
 p.beforeClose=async()=>{for(const select of fields.values())select.disabled=true;await hosts.flush();if(initial)await hosts.apply(accepted?values():initial);};
 p.closeFailed=()=>{accepted=false;for(const select of fields.values())select.disabled=initial===null;};
 p.dismiss=()=>close();p.keep=()=>{if(!p.closing)accepted=true;return close();};
 try{const value=await hosts.snapshot();if(!isActive())return;initial=value;for(const[key,select]of fields){select.value=value[key];select.disabled=false;}}
 catch(error){if(isActive())p.error.textContent=String(error.message??error);}
}
