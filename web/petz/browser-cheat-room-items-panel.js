import {browserCheatControlKey,browserCheatWords} from './browser-cheat-options.js';
// Scene > Room Items (browser-cheat-room-items.js does the work in the game) lists the toys
// the current room itself brings in and Bring, which makes the chosen one come now. The game answers when Bring is
// pressed; its refusal is worded beside the button (and in the panel's error line) until the choice or the room's
// state changes. A host's gift says so in the list; its reasons are Call's (cheats.hosts.reason.*).
const REASONS=new Set(['changing','miniGame','present','full']);
const CALL=new Set(['changing','noHosts','policy','allOff','present','full','localFiles','miniGame','pets']);
export async function buildBrowserRoomItemsPanel(p,{node,button,run,enabled,footer,isActive,cheats,i18n}){
 const {t}=i18n,gate=cheats.control?.(browserCheatControlKey('bring-room-item'))??{hidden:false,allowed:true};
 const summary=node('p');summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');p.body.appendChild(summary);
 const group=node('fieldset'),pick=node('label',t('cheats.items.item')+' '),select=node('select'),line=node('div'),why=node('span');
 group.appendChild(node('legend',t('cheats.items.group')));if(!gate.hidden)p.body.appendChild(group);
 // Each control sits on a line of its own, as in the Hosts group.
 for(const e of [pick,line])Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});
 select.className='nd-combo';select.style.maxWidth='100%';select.setAttribute('aria-label',t('cheats.items.item'));pick.appendChild(select);group.appendChild(pick);
 const room=()=>p.status?.ready?p.status.room??null:null,items=()=>room()?.items?.items??[],chosen=()=>items().find(item=>item.id===select.value)??null;
 const label=item=>item.gift?t('cheats.items.gift',{item:item.name}):item.name;
 // A refusal is its reason code (a gift's is host.<Call's reason>), or changed / unavailable; other errors keep their words.
 function word(code,item){
  if(code.startsWith('host.')){const call=code.slice(5);return t('cheats.items.reason.host',{why:CALL.has(call)?t('cheats.hosts.reason.'+call):call==='changed'||call==='noArrival'?t('cheats.hosts.error.'+call):call});}
  return REASONS.has(code)?t('cheats.items.reason.'+code,{item:item?.name??''}):code==='changed'||code==='unavailable'?t('cheats.items.error.'+code):code;
 }
 let refused=null;
 p.controls.push({element:select,allowed:()=>gate.allowed&&items().length>0});select.addEventListener('change',()=>{refused=null;render();enabled(p);});
 const bring=button(p,t('cheats.items.bring'),async()=>{
  const item=chosen();let state;
  try{state=await cheats.apply({action:'bring-room-item',roomId:room().id,itemId:item.id});}catch(error){refused={id:item.id,text:word(String(browserCheatWords(error,'message',i18n)??error),item)};render();throw Error(refused.text);}
  show(state);if(isActive())summary.textContent=t(item.gift?'cheats.items.coming':'cheats.items.brought',{item:item.name});
 },()=>gate.allowed&&Boolean(chosen()?.allowed));
 why.id='cheat-room-item-reason';bring.setAttribute('aria-describedby',why.id);line.appendChild(bring);line.appendChild(why);group.appendChild(line);
 let shown='';
 // The list is rebuilt only when it changes, so the choice is kept across refreshes.
 function render(){
  const list=items(),rows=list.length?list.map(item=>[item.id,label(item)]):[['',t('cheats.items.noChoice')]],text=JSON.stringify(rows);
  if(text!==shown){shown=text;const previous=select.value;for(const child of [...select.children])child.remove();for(const [value,name]of rows){const option=node('option',name);option.value=value;select.appendChild(option);}select.value=rows.some(([value])=>value===previous)?previous:rows[0][0];}
  const item=chosen(),reason=!gate.allowed?t('cheats.items.reason.disabled'):!p.status?.ready?'':!room()?t('cheats.items.reason.room'):!list.length?t('cheats.items.reason.none'):item&&!item.allowed?word(item.reason,item):refused&&refused.id===item?.id?refused.text:'';
  if(why.textContent!==reason)why.textContent=reason;
 }
 function show(state){
  if(!isActive())return;
  p.status=state;refused=null;render();
  summary.textContent=room()?.name?t('cheats.room.current',{room:room().name}):browserCheatWords(state,'reason',i18n)||t('cheats.room.unavailable');
 }
 const refresh=async()=>show(await cheats.snapshot());
 const last=node('div');last.appendChild(button(p,t('cheats.refresh'),refresh));
 footer(p,{help:'room-items',row:last});await run(p,refresh);
}
