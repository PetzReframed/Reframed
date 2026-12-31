import {browserCheatControlKey,browserCheatWords} from './browser-cheat-options.js';

// Hosts Options uses the same action permissions and native host service as the room commands.
// Read just the current visitors while the window is open. A full cheat snapshot pauses the game.
const REASONS=new Set(['changing','noHosts','policy','allOff','localFiles','present','full','miniGame','pets','none','arriving','leaving','held']);
export function buildBrowserCheatHostSection(p,{node,button,enabled,isActive,cheats,i18n,flush}){
 if(!cheats?.hostStatus)return;
 const {t}=i18n,gate=key=>cheats.control?.(key)??{hidden:false,allowed:true};
 if(!gate('menu.options.cheat_options').allowed||!gate('command.61202').allowed)return;
 const callGate=gate(browserCheatControlKey('call-host')),sendGate=gate(browserCheatControlKey('send-host'));
 if(callGate.hidden&&sendGate.hidden)return;
 const group=node('fieldset');group.style.margin='8px 0';group.appendChild(node('legend',t('cheats.hosts.group')));p.body.appendChild(group);
 const header=node('div'),roomName=node('strong'),line=node('p'),summary=node('div');
 Object.assign(header.style,{display:'flex',flexWrap:'wrap',gap:'4px 12px'});
 roomName.dataset.hostRoomName='true';header.appendChild(roomName);header.appendChild(summary);group.appendChild(header);
 line.setAttribute('role','status');line.setAttribute('aria-live','polite');group.appendChild(line);
 summary.dataset.hostAction='true';summary.setAttribute('aria-live','polite');
 const name=id=>id?t('cheats.hosts.name.'+id):t('cheats.hosts.unknown');
 let live=null,select=null,target=null;const shown={choices:'',hosts:''};
 const ready=()=>live!==null,hosts=()=>live?.hosts??null,here=()=>hosts()?.hosts??[],visits=()=>live?.visits??null;
 const set=(element,text)=>{if(element&&element.textContent!==text)element.textContent=text;};
 // Every control sits on a line of its own, its label beside it.
 const row=e=>{Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return e;};
 // A list is rebuilt only when it changes, so an open drop-down is not disturbed by the live line.
 const fill=(element,rows,key)=>{const text=JSON.stringify(rows);if(shown[key]===text)return;shown[key]=text;const previous=element.value;for(const child of [...element.children])child.remove();for(const [value,label]of rows){const option=node('option',label);option.value=String(value);element.appendChild(option);}element.value=rows.some(([value])=>String(value)===previous)?previous:String(rows[0][0]);};
 const chosen=()=>here().find(host=>host.id===target?.value)??here()[0]??null;
 // A refusal from the game is its reason code (or changed / noArrival); other errors keep their own words.
 const word=error=>{const code=String(error?.message??error);return REASONS.has(code)?t('cheats.hosts.reason.'+code,{host:name(chosen()?.id)}):code==='changed'||code==='noArrival'?t('cheats.hosts.error.'+code):code;};
 async function act(request,done){
  revision++;set(summary,'');
  await flush();
  if(!active())return;
  let state;
  try{state=await cheats.apply(request);}catch(error){throw Error(error?.said?.message?browserCheatWords(error,'message',i18n):word(error));}
  if(!active())return;
  const room=state.room;
  update({room,hosts:room?.hosts,visits:room?.hosts?.visits});
  set(summary,done);
 }
 // Each button has the reason it is disabled beside it (aria-describedby).
 function action(gate,id,label,handler,allowed){
  if(gate.hidden)return null;const e=row(node('div')),why=node('span');why.id=id;
  const b=button(p,label,handler,()=>gate.allowed&&allowed());b.setAttribute('aria-describedby',id);e.appendChild(b);e.appendChild(why);group.appendChild(e);return why;
 }
 if(!callGate.hidden){
  const pick=node('label',t('cheats.hosts.host')+' ');select=node('select');select.className='nd-combo';select.style.maxWidth='100%';select.setAttribute('aria-label',t('cheats.hosts.host'));pick.appendChild(select);group.appendChild(row(pick));
  p.controls.push({element:select,allowed:()=>callGate.allowed&&Boolean(hosts()?.choices?.length)});select.addEventListener('change',()=>enabled(p));
 }
 const callWhy=action(callGate,'cheat-host-call-reason',t('cheats.hosts.call'),()=>{const id=select.value;return act({action:'call-host',roomId:live?.room?.id,hostId:id},t('cheats.hosts.called',{host:name(id)}));},
  ()=>Boolean(hosts()?.call?.allowed&&hosts().choices.some(choice=>choice.id===select.value)));
 // The host to send back, shown when several may be here.
 let visitor=null;
 if(!sendGate.hidden){visitor=node('label',t('cheats.hosts.visiting')+' ');target=node('select');target.className='nd-combo';target.style.maxWidth='100%';target.setAttribute('aria-label',t('cheats.hosts.visiting'));visitor.appendChild(target);group.appendChild(row(visitor));
  p.controls.push({element:target,allowed:()=>sendGate.allowed&&here().length>1});target.addEventListener('change',()=>{render();enabled(p);});}
 const sendWhy=action(sendGate,'cheat-host-send-reason',t('cheats.hosts.send'),()=>{const host=chosen(),several=here().length>1;return act({action:'send-host',roomId:live?.room?.id,...(several&&host?.id?{hostId:host.id}:{})},t('cheats.hosts.sent',{host:name(host?.id)}));},
  ()=>Boolean(chosen()?.send?.allowed));
 function render(){
  const h=hosts(),room=live?.room??null,list=here(),v=visits();
  set(roomName,room?.name?t('cheats.room.current',{room:room.name}):'');
  set(line,!ready()?'':!room?t('cheats.hosts.reason.room'):!list.length?t('cheats.hosts.none'):list.map(host=>t('cheats.hosts.'+host.state,{host:name(host.id)})).join(' '));
  if(select)fill(select,h?.choices?.length?h.choices.map(choice=>[choice.id,name(choice.id)]):[['',t(h?.unticked?'cheats.hosts.offChoice':list.length?'cheats.hosts.allHere':'cheats.hosts.noChoice')]],'choices');
  if(target){fill(target,list.length?list.map(host=>[host.id??'',name(host.id)]):[['',t('cheats.hosts.noneVisiting')]],'hosts');visitor.hidden=!(v?.mostAtOnce>1||list.length>1);visitor.style.display=visitor.hidden?'none':'flex';}
  const why=(gate,part,host)=>!gate.allowed?t('cheats.hosts.reason.disabled'):!ready()?'':!room?t('cheats.hosts.reason.room'):part&&!part.allowed?t('cheats.hosts.reason.'+part.reason,{host:name(host?.id)}):'';
  const one=chosen();set(callWhy,why(callGate,h?.call,one));set(sendWhy,why(sendGate,one?.send??h?.send,one));
 }
 const active=()=>isActive()&&!p.closing;
 let revision=0;
 function update(value){
  const before=line.textContent,room=live?.room?.id;
  live=value;render();enabled(p);
  if(room!==live.room?.id||before!==line.textContent)set(summary,'');
 }
 // A late worker reply must not undo a newer setting change or host action.
 async function refresh(){
  if(!active()||p.busy)return;
  const current=++revision;
  try{
   const value=await cheats.hostStatus();
   if(active()&&!p.busy&&current===revision&&value)update(value);
  }catch(error){if(active()&&current===revision)p.error.textContent=word(error);}
 }
 async function poll(){
  await refresh();
  if(active())setTimeout(poll,500);
 }
 render();enabled(p);p.dialog.setAttribute('aria-busy','true');
 return {async start(){await poll();if(active())enabled(p);},refresh};
}
