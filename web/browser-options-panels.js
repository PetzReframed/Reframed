// Browser-owned settings panels; native General Options remains a separate dialog.
import {BROWSER_SOUND_CHANNELS} from './browser-sound-options.js';
export function createBrowserOptionsPanels({container,debug,sound,cheats,reset,frameRate,onError}={}){
 if(!container?.ownerDocument)throw TypeError('Options panels require a DOM container.');
 const doc=container.ownerDocument;let active=null,disposed=false;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return;active=null;p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 function enabled(p){for(const {element,allowed}of p.controls)element.disabled=p.busy||!allowed();p.dialog.setAttribute('aria-busy',String(p.busy));}
 async function run(p,action){if(active!==p||p.busy)return;p.busy=true;p.error.textContent='';enabled(p);try{await action();}catch(error){if(active===p){p.error.textContent=String(error?.message??error);try{onError?.(error);}catch{}}}finally{if(active===p){p.busy=false;enabled(p);}}}
 function button(p,label,action,allowed=()=>true){const b=node('button',label);b.type='button';Object.assign(b.style,{font:'inherit',padding:'4px 12px',minHeight:'28px'});p.controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled)void run(p,action);});return b;}
 function input(p,label,type,parent=p.body){const line=node('label'),e=node('input');e.type=type;e.style.font='inherit';e.setAttribute('aria-label',label);Object.assign(line.style,{display:'flex',alignItems:'center',gap:'8px',margin:'8px 0'});if(type==='checkbox'){line.appendChild(e);line.appendChild(node('span',label));}else{line.appendChild(node('span',label));line.appendChild(e);}p.controls.push({element:e,allowed:()=>true});parent.appendChild(line);return e;}
 function make(kind){
  const previous=doc.activeElement,overlay=node('div'),dialog=node('section');overlay.dataset.browserOptions=kind;
  Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'#0003'});
  Object.assign(dialog.style,{boxSizing:'border-box',width:'480px',maxWidth:'100%',maxHeight:'100%',overflow:'auto',border:'2px outset ButtonFace',background:'#d4d0c8',color:'#000',boxShadow:'3px 3px 0 #0005',font:'13px Tahoma, sans-serif'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',kind==='debug'?'Debug Options':kind==='cheat'?'Cheat Options':'Sound Options');dialog.tabIndex=-1;
  const title=node('div',kind==='debug'?'Debug Options':kind==='cheat'?'Cheat Options':'Sound Options');Object.assign(title.style,{background:'#000080',color:'#fff',fontWeight:'bold',padding:'5px 8px'});dialog.appendChild(title);
  const body=node('div');body.style.padding='12px';dialog.appendChild(body);
  const error=node('p');error.setAttribute('role','alert');Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap'});
  const p={kind,overlay,dialog,body,error,previous,controls:[],busy:false,status:null};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();return;}if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&x.tabIndex!==-1);if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  overlay.appendChild(dialog);container.appendChild(overlay);active=p;dialog.focus();return p;
 }
 function footer(p,{cancel=false}={}){p.body.appendChild(p.error);const row=node('div');Object.assign(row.style,{display:'flex',justifyContent:'flex-end',gap:'8px',marginTop:'12px'});if(cancel){const b=node('button','Cancel');b.type='button';b.style.font='inherit';b.addEventListener('click',close);row.appendChild(b);}const b=node('button','Close');b.type='button';b.style.font='inherit';b.addEventListener('click',close);row.appendChild(b);p.body.appendChild(row);}
 async function open(kind){
  if(disposed)return;if(kind!=='debug'&&kind!=='sound'&&kind!=='cheat')throw TypeError('Unknown browser options panel.');close();const p=make(kind);
  if(kind==='sound'){
   const levels=node('fieldset');Object.assign(levels.style,{minWidth:'0',margin:'0',padding:'4px 8px'});levels.appendChild(node('legend','Volume levels'));p.body.appendChild(levels);const sliders={};
   for(const {key,label}of [{key:'volume',label:'Master volume'},...BROWSER_SOUND_CHANNELS]){
    const control=input(p,label,'range',levels),level=node('output');control.min='0';control.max='100';control.step='1';control.style.width='100%';
    Object.assign(control.parentElement.style,{display:'grid',gridTemplateColumns:'minmax(0, 1.2fr) minmax(0, 1fr) 40px'});Object.assign(level.style,{textAlign:'right',fontVariantNumeric:'tabular-nums'});
    control.parentElement.appendChild(level);control.addEventListener('input',()=>{level.textContent=`${control.value}%`;});sliders[key]={control,level};
   }
   const fields={muted:input(p,'Mute','checkbox'),soundEffects:input(p,'Sound effects','checkbox'),areaSounds:input(p,'Area sounds','checkbox'),onlyWhenActive:input(p,'Only sound when active','checkbox')};
   const show=value=>{if(active!==p)return;p.loaded=true;for(const[key,{control,level}]of Object.entries(sliders)){control.value=String(value[key]);level.textContent=`${value[key]}%`;}for(const [key,e]of Object.entries(fields))e.checked=Boolean(value[key]);};
   p.body.appendChild(button(p,'Apply',async()=>{const value=Object.fromEntries(Object.entries(sliders).map(([key,{control}])=>[key,Number(control.value)]));for(const [key,e]of Object.entries(fields))value[key]=e.checked;const result=await sound.apply(value);if(active===p)show(result??await sound.snapshot());},()=>Boolean(p.loaded)));footer(p,{cancel:true});
   await run(p,async()=>show(await sound.snapshot()));
  }else if(kind==='cheat'){
   const summary=node('p');summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');p.body.appendChild(summary);
   const section=label=>{const e=node('fieldset');Object.assign(e.style,{minWidth:'0',margin:'8px 0',padding:'8px'});e.appendChild(node('legend',label));p.body.appendChild(e);return e;};
   const inventory=section('Toys and rooms'),inventorySummary=node('p'),petSection=section('Pet controls'),petLabel=node('label','Pet '),pet=node('select'),details=node('p');
   inventory.appendChild(inventorySummary);
   for(const [label,action]of [['Unlock supported toys','unlock-toys'],['Unlock travel rooms','unlock-rooms']])inventory.appendChild(button(p,label,async()=>show(await cheats.apply({action})),()=>Boolean(p.status?.ready&&p.status.inventory?.ready!==false&&(action!=='unlock-rooms'||p.status.inventory?.rooms?.available!==p.status.inventory?.rooms?.total))));
   petSection.appendChild(node('p','Use Save pets to keep pet changes.'));
   pet.setAttribute('aria-label','Pet');Object.assign(pet.style,{maxWidth:'100%',font:'inherit'});petLabel.appendChild(pet);petSection.appendChild(petLabel);petSection.appendChild(details);
   const selected=()=>p.status?.pets?.find(row=>String(row.id)===pet.value),canAct=()=>Boolean(p.status?.ready&&selected());
   const applyPet=async(action,value)=>{const row=selected();if(!row)return;const request={action,petId:row.id};if(value!==undefined)request.value=value;show(await cheats.apply(request));};
   const petActions=node('div');Object.assign(petActions.style,{display:'flex',flexWrap:'wrap',gap:'6px'});petSection.appendChild(petActions);
   for(const [label,action]of [['Satisfy needs','satisfy-needs'],['Heal pet','heal']])petActions.appendChild(button(p,label,()=>applyPet(action),canAct));
   const age=input(p,'Age / growth (0\u2013100)','number',petSection);age.min='0';age.max='100';age.step='1';age.style.width='90px';p.controls.at(-1).allowed=()=>canAct()&&Boolean(selected().canSetAge);
   const validAge=()=>age.value.trim()!==''&&Number.isInteger(Number(age.value))&&Number(age.value)>=0&&Number(age.value)<=100;
   age.addEventListener('input',()=>enabled(p));petSection.appendChild(button(p,'Set age',()=>applyPet('set-age',Number(age.value)),()=>canAct()&&Boolean(selected().canSetAge)&&validAge()));
   petSection.appendChild(button(p,'Finish current pregnancy',()=>applyPet('finish-pregnancy'),()=>canAct()&&Boolean(selected().canFinishPregnancy)));
   const showPet=()=>{const row=selected();age.value=Number.isFinite(row?.age)?String(row.age):'';details.textContent=row?[row.name,Number.isFinite(row.age)?`Age / growth: ${row.age} of 100`:null,row.dependent?'Dependent youngster':null,typeof row.pregnant==='boolean'?(row.pregnant?'Pregnant':'Not pregnant'):null,row.reason].filter(Boolean).join(' \u00b7 '):'Choose a pet to change its needs, health, age or pregnancy.';};
   p.controls.push({element:pet,allowed:()=>Boolean(p.status?.ready&&p.status.pets?.length)});pet.addEventListener('change',()=>{showPet();enabled(p);});
   const show=state=>{if(active!==p)return;const previous=pet.value;p.status=state;inventorySummary.textContent=[['Toys',state.inventory?.toys],['Travel rooms',state.inventory?.rooms]].filter(([,value])=>Number.isInteger(value?.available)&&Number.isInteger(value?.total)).map(([label,value])=>`${label}: ${value.available} of ${value.total} available`).join(' \u00b7 ');if(state.inventory?.rooms&&state.inventory.rooms.available===state.inventory.rooms.total)inventorySummary.textContent+=' \u2014 All supported travel rooms are already available.';if(state.inventory?.ready===false&&state.inventory.reason)inventorySummary.textContent=state.inventory.reason;summary.textContent=state.message||(state.ready?'Changes apply immediately.':state.reason||'Cheats are not available right now.');for(const child of [...pet.children])child.remove();
    const empty=node('option',state.pets?.length?'Choose a pet':'No pets available');empty.value='';pet.appendChild(empty);
    for(const row of state.pets??[]){const option=node('option',row.name);option.value=String(row.id);pet.appendChild(option);}pet.value=(state.pets??[]).some(row=>String(row.id)===previous)?previous:'';showPet();
   };
   const refresh=async()=>show(await cheats.snapshot());
   p.body.appendChild(button(p,'Refresh',refresh));footer(p);await run(p,refresh);
  }else{
   const summary=node('p'),actions=node('div'),diagnostics=node('textarea');Object.assign(actions.style,{display:'flex',flexWrap:'wrap',gap:'6px'});diagnostics.readOnly=true;diagnostics.setAttribute('aria-label','Diagnostics');Object.assign(diagnostics.style,{boxSizing:'border-box',width:'100%',height:'170px',marginTop:'10px',font:'12px monospace'});p.body.appendChild(summary);p.body.appendChild(actions);
   const refresh=async()=>{const state=await debug.status(),text=await debug.diagnosticsText();if(active!==p)return;p.status=state;summary.textContent=state.ready?(state.running?'Running':'Paused'):'Not ready';if(state.runtime?.tick!==undefined)summary.textContent+=` — tick ${state.runtime.tick}`;diagnostics.value=String(text);};
   for(const [label,method,gate]of [['Pause','pause','canPause'],['Resume','resume','canResume'],['Step one tick','step','canStep']])actions.appendChild(button(p,label,async()=>{await debug[method]();if(active===p)await refresh();},()=>Boolean(p.status?.[gate])));
   actions.appendChild(button(p,'Refresh diagnostics',refresh));
   actions.appendChild(button(p,'Copy diagnostics',async()=>{const text=String(await debug.diagnosticsText());if(active!==p)return;diagnostics.value=text;try{const clipboard=doc.defaultView?.navigator?.clipboard;if(!clipboard?.writeText)throw Error('Clipboard unavailable');await clipboard.writeText(text);if(active===p)summary.textContent='Diagnostics copied.';}catch{if(active!==p)return;diagnostics.focus();diagnostics.select();summary.textContent='Diagnostics selected. Press Ctrl+C to copy.';}}));
   if(frameRate){
    const allowed=n=>frameRate.allowed===undefined||Boolean(frameRate.allowed(n)),label=node('label','Presentation FPS '),fps=node('select');fps.style.font='inherit';fps.setAttribute('aria-label','Presentation FPS');
    for(const n of[20,40,60]){if(frameRate.hidden?.(n))continue;const option=node('option',String(n));option.value=String(n);option.disabled=!allowed(n);fps.appendChild(option);}fps.value=String(frameRate.fps);label.appendChild(fps);p.body.appendChild(label);
    p.controls.push({element:fps,allowed:()=>{for(const option of fps.children)option.disabled=!allowed(Number(option.value));return allowed();}});
    fps.addEventListener('change',()=>{const n=Number(fps.value);if(fps.disabled||frameRate.hidden?.(n)||!allowed()||!allowed(n)){fps.value=String(frameRate.fps);return;}void run(p,async()=>{await frameRate.set(n);if(active===p)fps.value=String(frameRate.fps);});});
   }
   p.body.appendChild(diagnostics);
   const resetLabel=node('label','Reset game '),scope=node('select');scope.setAttribute('aria-label','Reset scope');scope.style.maxWidth='100%';scope.style.font='inherit';
   for(const [value,text]of [['','Choose what to reset'],['rooms','Reset rooms and settings; keep adopted pets'],['all','Reset rooms and settings; delete all saved and imported pets']]){const option=node('option',text);option.value=value;scope.appendChild(option);}scope.value='';resetLabel.appendChild(scope);p.body.appendChild(resetLabel);p.controls.push({element:scope,allowed:()=>true});scope.addEventListener('change',()=>enabled(p));
   p.body.appendChild(button(p,'Reset game',async()=>{await reset(scope.value);if(active===p)await refresh();},()=>['rooms','all'].includes(scope.value)));footer(p);await run(p,refresh);
  }
 }
 return{open,close,dispose(){close();disposed=true;}};
}
