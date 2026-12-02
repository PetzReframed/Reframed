import {NATIVE_ROOM_HOSTS,isPetz5OnlyRoom} from './native-room-hosts.js';
// Per-room host policy, shared by page controls and the native worker.
export const BROWSER_HOST_OPTIONS_KEY='petz-port.host-options';
export const BROWSER_HOST_MODES=Object.freeze([['none','No hosts'],['original','Original hosts only'],['modded','Modded hosts only'],['all','All hosts']].map(Object.freeze));
export const BROWSER_HOST_ROOMS=Object.freeze(NATIVE_ROOM_HOSTS.filter(({key})=>!['adoptionCenter','familyRoom','nursery','kitchen','salon'].includes(key)).map(({key,label,original,modded})=>Object.freeze({key,label,hasHosts:original.length+modded.length>0})));
const restoredHostRooms=Object.freeze(BROWSER_HOST_ROOMS.filter(room=>!isPetz5OnlyRoom(room.label)));
export const browserHostRooms=restored=>restored?restoredHostRooms:BROWSER_HOST_ROOMS;
// Most hosts at once and Hosts visit even with many pets out (port additions, below the room choices): the rooms read
// them as world.nativeHostLimit (native-room-host-list.js) and CreateHostCharacter as world.nativeHostsWithManyPets.
// 1 is the original's one host at a time; the most is 2, a room's dog and cat host together (NATIVE_ROOM_HOST_MOST,
// which this page module does not import). Until the player chooses (chosen null) each follows the deployment's
// default (defaultVisits: PETZ_MAX_HOSTS, PETZ_HOSTS_WITH_MANY_PETS). A request's value is a choice only when it
// changes what applies with the chosen state the request carries (a snapshot's, else the current one): the default is
// never written, and the window, whose requests carry its opening snapshot's, gives back "not chosen" for a value set
// back to the one it opened with. A stored record
// without them takes the choice made in Cheat Options before they moved here (BROWSER_HOST_VISITS_KEY).
export const BROWSER_HOST_MOST=2,BROWSER_HOST_VISITS_KEY='petz-port.host-visits';
export const BROWSER_HOST_MOST_CONTROL='menu.options.hosts_options.most_hosts',BROWSER_HOST_MANY_PETS_CONTROL='menu.options.hosts_options.many_pets';
const VISITS=Object.freeze({mostAtOnce:value=>Number.isInteger(value)&&value>=1&&value<=BROWSER_HOST_MOST,withManyPets:value=>typeof value==='boolean'});
const pickVisits=value=>Object.fromEntries(Object.entries(VISITS).map(([key,ok])=>[key,ok(value?.[key])?value[key]:null]));
export function createBrowserHostSettings({storage=null,defaultVisits={}}={}){
 const emptyRooms=new Set(BROWSER_HOST_ROOMS.filter(r=>!r.hasHosts).map(r=>r.key)),normalize=(key,mode)=>emptyRooms.has(key)?'none':mode;
 const keys=NATIVE_ROOM_HOSTS.map(r=>r.key),valid=value=>BROWSER_HOST_MODES.some(([mode])=>mode===value)&&value!=='modded',listeners=new Set();let memory=null,disableAll=false;
 const defaults=mode=>Object.fromEntries(keys.map(key=>[key,normalize(key,mode)]));
 const fallback={mostAtOnce:VISITS.mostAtOnce(defaultVisits?.mostAtOnce)?defaultVisits.mostAtOnce:1,withManyPets:defaultVisits?.withManyPets===true};let chosen=pickVisits(null),olderVisits=true;
 function stored(){let text;try{text=storage?.getItem(BROWSER_HOST_OPTIONS_KEY)??memory;}catch{text=memory;}if(!text)return null;try{const value=JSON.parse(text);if(value?.version!==1||!value.rooms||Array.isArray(value.rooms))return null;disableAll=value.disableAll===true;if('mostAtOnce'in value||'withManyPets'in value){chosen=pickVisits(value);olderVisits=false;}return Object.fromEntries(keys.map(key=>[key,normalize(key,valid(value.rooms[key])?value.rooms[key]:'original')]));}catch{return null;}}
 let cached=stored();
 if(olderVisits)try{const older=JSON.parse(storage?.getItem(BROWSER_HOST_VISITS_KEY)??'null');if(older?.version===1&&Object.entries(VISITS).every(([key,ok])=>ok(older[key])))chosen=pickVisits(older);}catch{}
 const visits=state=>Object.fromEntries(Object.keys(VISITS).map(key=>[key,state[key]??fallback[key]]));
 function snapshot(){return {...(cached??defaults('original')),disableAll,...visits(chosen),chosen:{...chosen}};}
 function apply(value){const next={};for(const key of keys){if(!valid(value?.[key]))throw TypeError('Invalid host mode for '+key);next[key]=normalize(key,value[key]);}const nextDisabled=value.disableAll??disableAll;if(typeof nextDisabled!=='boolean')throw TypeError('Invalid global host override');
  const base=pickVisits(value.chosen&&typeof value.chosen==='object'?value.chosen:chosen),shown=visits(base),nextChosen={};
  for(const [key,ok]of Object.entries(VISITS)){const asked=value[key];if(asked!==undefined&&!ok(asked))throw TypeError('Invalid host visit setting '+key);nextChosen[key]=asked===undefined||asked===shown[key]?base[key]:asked;}
  const before=snapshot();if(keys.every(key=>before[key]===next[key])&&cached&&nextDisabled===disableAll&&Object.keys(VISITS).every(key=>nextChosen[key]===chosen[key]))return;const text=JSON.stringify({version:1,rooms:next,disableAll:nextDisabled,...nextChosen});storage?.setItem(BROWSER_HOST_OPTIONS_KEY,text);memory=text;cached=next;disableAll=nextDisabled;chosen=nextChosen;for(const listener of listeners)listener(snapshot());}
 return Object.freeze({rooms:BROWSER_HOST_ROOMS,snapshot,apply,
  get(key){if(!keys.includes(key))throw TypeError('Unknown host room '+key);return disableAll?'none':cached?.[key]??normalize(key,'original');},
  set(key,mode){if(!keys.includes(key)||!valid(mode))throw TypeError('Invalid host choice');apply({...snapshot(),[key]:mode});},
  migrateLegacy(disabled){if(cached)return false;const next=defaults(disabled?'none':'original');try{apply(next);}catch{cached=next;memory=JSON.stringify({version:1,rooms:next});}return true;},
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}

// Options > Hosts Options: each change applies at once (hosts.apply: one write at a time, the newest waiting), and the
// rooms read it at their next update (native-room-host-reconciliation.js sends a host away from a room now closed to
// hosts). The window has no OK; its Close, the caption's X and Escape close it and put nothing back. The error line
// shows a write that failed until a later one succeeds.
export async function buildBrowserHostPanel(p,{node,hosts,isActive,i18n}){
 const t=(key,fallback)=>i18n?.t(key)??fallback;let initial=null;
 const fields=new Map();let disable=null,most=null,many=null;const values=()=>({...initial,...Object.fromEntries([...fields].map(([key,select])=>[key,select.value])),disableAll:disable.checked,...(most?{mostAtOnce:Number(most.value)}:{}),...(many?{withManyPets:many.checked}:{})});
 const changed=element=>{if(!isActive()||element.disabled||p.closing)return;void hosts.apply(values()).then(()=>{if(isActive())p.error.textContent='';},error=>{if(isActive())p.error.textContent=String(error.message??error);});};
 const note=node('p',t('hosts.description','Choose which hosts may visit each room.'));p.body.appendChild(note);
 const rows=node('div');rows.className='nd-scroll';rows.dataset.windowGrow='true';Object.assign(rows.style,{display:'grid',gridTemplateColumns:'minmax(130px,1fr) minmax(160px,1fr)',gap:'6px 12px',maxHeight:'420px',overflowY:'auto'});p.body.appendChild(rows); //a taller window gives the rooms their room (browser-window-resize.js)
 for(const {key,label,hasHosts}of hosts.rooms){
  const title=node('label'),caption=node('span',t('hosts.room.'+key,label)),select=node('select');title.appendChild(caption);
  select.className='nd-combo';select.setAttribute('aria-label',t('hosts.room.'+key,label));select.dataset.hostRoom=key;
  for(const [value,text]of BROWSER_HOST_MODES){const option=node('option',t('hosts.mode.'+value,text));option.value=value;option.disabled=value==='modded'||(!hasHosts&&value!=='none');select.appendChild(option);}
  select.disabled=true;fields.set(key,select);title.appendChild(select);title.style.display='contents';rows.appendChild(title);p.controls.push({element:select,allowed:()=>initial!==null});
  select.addEventListener('change',()=>changed(select));
 }
 const line=node('label');disable=node('input');disable.type='checkbox';disable.style.font='inherit';disable.disabled=true;disable.setAttribute('aria-label',t('hosts.disableAll','Disable all hosts'));Object.assign(line.style,{display:'flex',alignItems:'center',gap:'4px',margin:'6px 0'});line.appendChild(disable);line.appendChild(node('span',t('hosts.disableAll','Disable all hosts')));p.body.appendChild(line);p.controls.push({element:disable,allowed:()=>initial!==null});
 disable.addEventListener('change',()=>changed(disable));
 const restoredHostRooms=Object.freeze(BROWSER_HOST_ROOMS.filter(room=>!isPetz5OnlyRoom(room.label)));
export const browserHostRooms=restored=>restored?restoredHostRooms:BROWSER_HOST_ROOMS;
// Most hosts at once and Hosts visit even with many pets out, each on a line of its own below Disable all hosts with
 // its label beside it, applied like the rooms; a deployment hides or disables each by its key (hosts.control).
 const gate=key=>hosts.control?.(key)??{hidden:false,allowed:true},mostGate=gate(BROWSER_HOST_MOST_CONTROL),manyGate=gate(BROWSER_HOST_MANY_PETS_CONTROL);
 function visitLine(element,label,allowed){const row=node('label'),text=node('span',label);Object.assign(row.style,{display:'flex',alignItems:'center',gap:'4px',margin:'6px 0'});element.disabled=true;element.setAttribute('aria-label',label);
  if(element.type==='checkbox'){row.appendChild(element);row.appendChild(text);}else{row.appendChild(text);row.appendChild(element);}p.body.appendChild(row);p.controls.push({element,allowed:()=>initial!==null&&allowed});
  element.addEventListener('change',()=>changed(element));}
 if(!mostGate.hidden){most=node('select');most.className='nd-combo';for(let n=1;n<=BROWSER_HOST_MOST;n++){const option=node('option',String(n));option.value=String(n);most.appendChild(option);}visitLine(most,t('hosts.mostAtOnce','Most hosts at once'),mostGate.allowed);}
 if(!manyGate.hidden){many=node('input');many.type='checkbox';many.style.font='inherit';visitLine(many,t('hosts.manyPets','Hosts visit even with many pets out'),manyGate.allowed);}
 const visitsOn=on=>{for(const [element,allowed]of [[most,mostGate.allowed],[many,manyGate.allowed]])if(element)element.disabled=!on||!allowed;};
 // Closing (Close, X, Escape, another window opened) waits for the writes under way with the controls disabled, so
 // the last change is kept when the window is gone; it never fails.
 p.beforeClose=()=>{disable.disabled=true;for(const select of fields.values())select.disabled=true;visitsOn(false);return hosts.flush();};
 try{const value=await hosts.snapshot();if(!isActive())return;initial=value;disable.checked=value.disableAll===true;disable.disabled=false;for(const[key,select]of fields){select.value=value[key];select.disabled=false;}if(most)most.value=String(value.mostAtOnce);if(many)many.checked=value.withManyPets===true;visitsOn(true);}
 catch(error){if(isActive())p.error.textContent=String(error.message??error);}
}
