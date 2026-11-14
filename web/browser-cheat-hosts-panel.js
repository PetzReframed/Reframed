// Cheat Options > Rooms > Hosts (browser-cheat-hosts.js does the work in the game): who is visiting the current
// room and whether each is arriving or leaving, a drop-down of the hosts that can come, Call and Send back (with the
// host to send when several may be here), each with the short reason it cannot work. Most hosts at once and Hosts
// visit even with many pets out are in Hosts Options (browser-host-options.js). While the Rooms tab shows, the line
// follows the game: the host state is read twice a second through cheats.hostStatus, which is read only and never
// stops the game (a full snapshot would).
const REASONS=new Set(['changing','noHosts','policy','allOff','present','full','miniGame','pets','none','arriving','leaving','held']);
export function buildBrowserCheatHostSection(p,{node,button,run,enabled,isActive,visible,cheats,t,control,section,summary,show,refresh}){
 const callGate=control('call-host'),sendGate=control('send-host');
 if(callGate.hidden&&sendGate.hidden)return Object.freeze({show(){}});
 const group=section(t('cheats.hosts.group')),line=node('p');line.setAttribute('role','status');line.setAttribute('aria-live','polite');group.appendChild(line);
 const name=id=>id?t('cheats.hosts.name.'+id):t('cheats.hosts.unknown');
 let live=null,select=null,target=null;const shown={choices:'',hosts:''};
 const ready=()=>Boolean(p.status?.ready),hosts=()=>ready()?live?.hosts??null:null,here=()=>hosts()?.hosts??[],visits=()=>live?.visits??null;
 const set=(element,text)=>{if(element&&element.textContent!==text)element.textContent=text;};
 // Every control sits on a line of its own, its label beside it.
 const row=e=>{Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return e;};
 // A list is rebuilt only when it changes, so an open drop-down is not disturbed by the live line.
 const fill=(element,rows,key)=>{const text=JSON.stringify(rows);if(shown[key]===text)return;shown[key]=text;const previous=element.value;for(const child of [...element.children])child.remove();for(const [value,label]of rows){const option=node('option',label);option.value=String(value);element.appendChild(option);}element.value=rows.some(([value])=>String(value)===previous)?previous:String(rows[0][0]);};
 const chosen=()=>here().find(host=>host.id===target?.value)??here()[0]??null;
 // A refusal from the game is its reason code (or changed / noArrival); other errors keep their own words.
 const word=error=>{const code=String(error?.message??error);return REASONS.has(code)?t('cheats.hosts.reason.'+code,{host:name(chosen()?.id)}):code==='changed'||code==='noArrival'?t('cheats.hosts.error.'+code):code;};
 async function act(request,done){let state;try{state=await cheats.apply(request);}catch(error){throw Error(word(error));}show(state);if(isActive()&&done)summary.textContent=done;}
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
 group.appendChild(node('p',t('cheats.hosts.note')));
 function render(){
  const h=hosts(),room=live?.room??null,list=here(),v=visits();
  set(line,!ready()?'':!room?t('cheats.hosts.reason.room'):!list.length?t('cheats.hosts.none'):list.map(host=>t('cheats.hosts.'+host.state,{host:name(host.id)})).join(' '));
  if(select)fill(select,h?.choices?.length?h.choices.map(choice=>[choice.id,name(choice.id)]):[['',t(h?.unticked?'cheats.hosts.offChoice':list.length?'cheats.hosts.allHere':'cheats.hosts.noChoice')]],'choices');
  if(target){fill(target,list.length?list.map(host=>[host.id??'',name(host.id)]):[['',t('cheats.hosts.noneVisiting')]],'hosts');visitor.hidden=!(v?.mostAtOnce>1||list.length>1);visitor.style.display=visitor.hidden?'none':'flex';}
  const why=(gate,part,host)=>!gate.allowed?t('cheats.hosts.reason.disabled'):!ready()?'':!room?t('cheats.hosts.reason.room'):part&&!part.allowed?t('cheats.hosts.reason.'+part.reason,{host:name(host?.id)}):'';
  const one=chosen();set(callWhy,why(callGate,h?.call,one));set(sendWhy,why(sendGate,one?.send??h?.send,one));
 }
 // The live line: skipped while an action runs or another tab shows; a new room refreshes the whole panel.
 function poll(){
  if(!isActive())return;
  const next=()=>{if(isActive())setTimeout(poll,500);};
  if(p.busy||!visible()||!ready()){next();return;}
  Promise.resolve().then(()=>cheats.hostStatus()).then(value=>{
   if(!isActive()||p.busy||!value)return;
   if((value.room?.id??null)!==(p.status?.room?.id??null))return run(p,refresh);
   live=value;render();enabled(p);
  },()=>{}).finally(next);
 }
 if(typeof cheats.hostStatus==='function')setTimeout(poll,500);
 return Object.freeze({show(){const room=p.status?.room;live={room:room?{id:room.id,name:room.name}:null,hosts:room?.hosts??null,visits:room?.hosts?.visits??live?.visits??null};render();}});
}
