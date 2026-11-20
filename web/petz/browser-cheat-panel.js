import {createBrowserI18n} from '../shared/browser-i18n.js';
import {BROWSER_PET_LIMIT_CONTROL,BROWSER_PET_LIMIT_DEFAULT_CAP} from '../shared/browser-pet-limit-setting.js';
import {browserCheatControlKey} from './browser-cheat-options.js';
import {browserCheatConfirm} from './browser-cheat-confirm.js';
import {buildBrowserCheatHostSection} from './browser-cheat-hosts-panel.js';
import {buildBrowserCheatRoomItemSection} from './browser-cheat-room-items-panel.js';
// Options > Cheat Options: the controls of the classic port panel made by
// browser-options-panels.js (its helpers are passed in). Every action has its
// own control key (browserCheatControlKey); a hidden action is left out and a
// disabled one stays disabled. Tabs separate pet, toy and room actions.
const NEEDS=['energy','fullness','fatness','sickness','catnip','fleas','breeding','neglect'];
const STEPS=[[3600,'hour1'],[21600,'hour6'],[43200,'hour12'],[86400,'day1']];
export async function buildBrowserCheatPanel(p,{node,button,input,run,enabled,footer,isActive,cheats,i18n=cheats.i18n??createBrowserI18n()}){
 const {t}=i18n;
 const control=action=>cheats.control?.(browserCheatControlKey(action))??{hidden:false,allowed:true};
 const add=(parent,element)=>{parent.appendChild(element);return element;};
 const act=(parent,label,action,handler,allowed)=>{const gate=control(action),b=button(p,label,handler,()=>gate.allowed&&allowed());if(gate.hidden){b.hidden=true;return b;}return add(parent,b);};
 const line=parent=>{const e=node('div');Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return add(parent,e);};
 const combo=(parent,label,allowed)=>{const wrap=node('label',label+' '),e=node('select');e.setAttribute('aria-label',label);e.className='nd-combo';e.style.maxWidth='100%';wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('change',()=>{refill();enabled(p);});return e;};
 const options=(select,rows,keep=true)=>{const previous=select.value;for(const child of [...select.children])child.remove();for(const [value,text]of rows){const o=node('option',text);o.value=String(value);select.appendChild(o);}select.value=keep&&rows.some(([value])=>String(value)===previous)?previous:String(rows[0]?.[0]??'');};
 const number=(parent,label,max,allowed)=>{const e=input(p,label,'number',parent);e.min='0';e.max=String(max);e.step='1';e.style.width='70px';p.controls.at(-1).allowed=allowed;e.addEventListener('input',()=>enabled(p));return e;};
 const valid=(e,max=100)=>e.value.trim()!==''&&Number.isInteger(Number(e.value))&&Number(e.value)>=0&&Number(e.value)<=max;
 const summary=node('p');summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');p.body.appendChild(summary);
 const tabs=node('div'),panels={},tabButtons={};tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',t('cheats.categories'));Object.assign(tabs.style,{display:'flex',gap:'3px',margin:'8px 0'});p.body.appendChild(tabs);
 const selectTab=key=>{for(const name of Object.keys(panels)){const active=name===key;panels[name].hidden=!active;panels[name].style.display=active?'block':'none';tabButtons[name].setAttribute('aria-selected',String(active));tabButtons[name].tabIndex=active?0:-1;tabButtons[name].style.fontWeight=active?'bold':'normal';}};
 for(const key of ['pets','toys','rooms']){const label=t('cheats.tab.'+key);
  const tab=node('button',label),panel=node('div');tab.type='button';tab.className='nd-push';tab.id='cheat-tab-'+key;tab.dataset.cheatTab=key;tab.setAttribute('role','tab');tab.setAttribute('aria-controls','cheat-panel-'+key);Object.assign(tab.style,{minWidth:'75px',height:'23px'});
  panel.id='cheat-panel-'+key;panel.dataset.cheatPanel=key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);tabs.appendChild(tab);p.body.appendChild(panel);panels[key]=panel;tabButtons[key]=tab;
  tab.addEventListener('click',()=>selectTab(key));tab.addEventListener('keydown',event=>{const keys=Object.keys(panels),index=keys.indexOf(key),next=event.key==='ArrowRight'?keys[(index+1)%keys.length]:event.key==='ArrowLeft'?keys[(index+keys.length-1)%keys.length]:event.key==='Home'?keys[0]:event.key==='End'?keys.at(-1):null;if(next){event.preventDefault();selectTab(next);tabButtons[next].focus();}});
 }
 selectTab('pets');
 const section=(label,parent=panels.pets)=>{const e=node('fieldset');e.style.margin='8px 0';e.appendChild(node('legend',label));parent.appendChild(e);return e;};
 let showLimit=()=>{};
 if(cheats.petLimit){
  const gate=cheats.control?.(BROWSER_PET_LIMIT_CONTROL)??{hidden:false,allowed:true};
  if(!gate.hidden){
   // 2 up to the deployment's cap (PETZ_MAX_PETS_CAP, browser-pet-limit-setting.js).
   const cap=cheats.petLimit.cap??BROWSER_PET_LIMIT_DEFAULT_CAP,group=section(t('petLimit.group')),allowed=()=>gate.allowed&&Boolean(p.status?.ready),limit=combo(group,t('petLimit.label',{max:cap}),allowed),status=add(group,node('p'));
   status.setAttribute('role','status');status.setAttribute('aria-live','polite');options(limit,Array.from({length:cap-1},(_,i)=>[i+2,String(i+2)]),false);
   const validLimit=()=>/^[1-9][0-9]*$/.test(limit.value)&&Number(limit.value)>=2&&Number(limit.value)<=cap;
   showLimit=()=>{const value=cheats.petLimit.snapshot();limit.value=String(value.next);status.textContent=t('petLimit.current',value)+' '+t(value.pending?'petLimit.pending':'petLimit.note');};
   group.appendChild(button(p,t('petLimit.save'),async()=>{await cheats.petLimit.set(Number(limit.value));showLimit();},()=>allowed()&&validLimit()));showLimit();
  }
 }
 const toys=section(t('cheats.toyCase'),panels.toys),inventorySummary=add(toys,node('p'));
 act(toys,t('cheats.unlockToys'),'unlock-toys',async()=>show(await cheats.apply({action:'unlock-toys'})),()=>Boolean(p.status?.ready&&p.status.inventory?.ready!==false));
 const roomSummary=add(panels.rooms,node('p')),roomAccess=section(t('cheats.roomAccess'),panels.rooms),roomAccessSummary=add(roomAccess,node('p'));
 act(roomAccess,t('cheats.unlockRooms'),'unlock-rooms',async()=>show(await cheats.apply({action:'unlock-rooms'})),()=>Boolean(p.status?.ready&&p.status.inventory?.ready!==false&&p.status.inventory?.rooms?.available!==p.status.inventory?.rooms?.total));
 const roomFields={};
 for(const [kind,action]of [['weather','set-room-weather'],['time','set-room-time']]){const label=t('cheats.room.'+kind);
  const gate=control(action);if(gate.hidden)continue;
  const group=section(label,panels.rooms),wrap=node('label',label+' '),select=node('select'),note=add(group,node('p'));
  select.className='nd-combo';select.setAttribute('aria-label',label);wrap.appendChild(select);group.appendChild(wrap);roomFields[kind]={select,note};
  p.controls.push({element:select,allowed:()=>Boolean(gate.allowed&&p.status?.ready&&p.status.room?.[kind]?.supported)});
  select.addEventListener('change',()=>{if(select.disabled||!isActive())return;const roomId=p.status?.room?.id,mode=select.value;if(!roomId||![...select.children].some(option=>option.value===mode&&!option.disabled)){showRoom();return;}void run(p,async()=>{try{show(await cheats.apply({action,roomId,mode}));}catch(error){showRoom();throw error;}});});
 }
 add(panels.rooms,node('p',t('cheats.room.note')));
 const hostSection=buildBrowserCheatHostSection(p,{node,button,run,enabled,isActive,visible:()=>!panels.rooms.hidden,cheats,t,control,section:label=>section(label,panels.rooms),summary,show:state=>show(state),refresh:()=>refresh()});
 const itemSection=buildBrowserCheatRoomItemSection(p,{node,button,enabled,isActive,cheats,t,control,section:label=>section(label,panels.rooms),summary,show:state=>show(state)});
 function showRoom(){const room=p.status?.room;roomSummary.textContent=room?.name?t('cheats.room.current',{room:room.name}):t('cheats.room.unavailable');
  for(const [kind,{select,note}]of Object.entries(roomFields)){const value=room?.[kind];options(select,(value?.choices??[]).map(choice=>[choice.value,t('cheats.'+kind+'.'+choice.value)]),false);select.value=value?.mode??'';for(const option of select.children)option.disabled=value?.enabled===false&&option.value!=='natural';note.textContent=value?.reason??(kind==='weather'&&value?.active?t('cheats.weather.current',{weather:t('cheats.weather.'+value.active)}):'');}
  hostSection.show();itemSection.show();
 }
 const petSection=section(t('cheats.pet'));petSection.appendChild(node('p',t('cheats.saveNote')));
 // Pets in the Case (awayPets) are listed too, for the neglect cheats only.
 const owned=()=>[...(p.status?.pets??[]),...(p.status?.awayPets??[])];
 const pet=combo(petSection,t('cheats.pet'),()=>Boolean(p.status?.ready&&owned().length)),details=add(petSection,node('p'));
 const selected=()=>owned().find(row=>String(row.id)===pet.value),canOwn=()=>Boolean(p.status?.ready&&selected()),canAct=()=>canOwn()&&!selected().away,has=test=>()=>canAct()&&Boolean(test(selected()));
 const applyPet=async(action,values={})=>{const row=selected();if(!row)return;show(await cheats.apply({action,petId:row.id,...values}));};
 const basics=line(petSection);
 for(const [label,action]of [[t('cheats.satisfyNeeds'),'satisfy-needs'],[t('cheats.heal'),'heal']])act(basics,label,action,()=>applyPet(action),canAct);
 act(basics,t('cheats.resetNeglect'),'reset-neglect',()=>applyPet('reset-neglect'),canOwn);
 const ageLine=line(petSection),age=number(ageLine,t('cheats.ageInput'),100,has(row=>row.canSetAge));
 act(ageLine,t('cheats.setAge'),'set-age',()=>applyPet('set-age',{value:Number(age.value)}),()=>has(row=>row.canSetAge)()&&valid(age));
 const growLine=line(petSection),grow=combo(growLine,t('cheats.growTo'),has(row=>row.growUp?.length));
 act(growLine,t('cheats.grow'),'grow-up',()=>applyPet('grow-up',{value:Number(grow.value)}),has(row=>row.growUp?.some(t=>String(t.value)===grow.value)));
 const needLine=line(petSection),need=combo(needLine,t('cheats.need'),canAct),needValue=number(needLine,t('cheats.needInput'),100,canAct);options(need,NEEDS.map((name,i)=>[i,t('cheats.need.'+name)]));
 act(needLine,t('cheats.setNeed'),'set-need',()=>applyPet('set-need',{need:Number(need.value),value:Number(needValue.value)}),()=>canAct()&&valid(needValue));
 const traitLine=line(petSection),trait=combo(traitLine,t('cheats.trait'),has(row=>row.personality?.length)),traitValue=number(traitLine,t('cheats.traitInput'),100,()=>Boolean(currentTrait()&&!currentTrait().categorical&&canAct()));
 const currentTrait=()=>selected()?.personality?.[Number(trait.value)];
 act(traitLine,t('cheats.setTrait'),'set-trait',()=>applyPet('set-trait',{trait:Number(trait.value),value:Number(traitValue.value)}),()=>Boolean(canAct()&&currentTrait()&&!currentTrait().categorical&&valid(traitValue)));
 const flags=line(petSection);
 act(flags,t('cheats.spay'),'spay',()=>applyPet('spay'),has(row=>!row.spayed&&!row.pregnant));
 act(flags,t('cheats.unspay'),'unspay',()=>applyPet('unspay'),has(row=>row.spayed));
 act(flags,t('cheats.swapSex'),'swap-sex',()=>applyPet('swap-sex'),has(row=>row.canSwapSex));
 act(flags,t('cheats.awardCertificate'),'award-certificate',()=>applyPet('award-certificate'),has(row=>!row.certificate));
 act(flags,t('cheats.revokeCertificate'),'revoke-certificate',()=>applyPet('revoke-certificate'),has(row=>row.certificate));
 // CreateHeadShot (4d3620) for pets out in the game; the new pictures are saved.
 const pictures=line(petSection);
 act(pictures,t('cheats.retakePicture'),'retake-picture',()=>applyPet('retake-picture'),canAct);
 act(pictures,t('cheats.retakePictures'),'retake-pictures',async()=>show(await cheats.apply({action:'retake-pictures'})),()=>Boolean(p.status?.ready&&p.status.pets?.length));
 const gameLine=line(petSection),game=combo(gameLine,t('cheats.miniGame'),has(row=>row.miniGames?.length)),wins=number(gameLine,t('cheats.wins'),9999,has(row=>row.miniGames?.length)),played=number(gameLine,t('cheats.gamesPlayed'),9999,has(row=>row.miniGames?.length));
 act(gameLine,t('cheats.setResults'),'set-mini-game',()=>applyPet('set-mini-game',{game:Number(game.value),wins:Number(wins.value),played:Number(played.value)}),()=>has(row=>row.miniGames?.length)()&&valid(wins,9999)&&valid(played,9999)&&Number(wins.value)<=Number(played.value));
 // Neglect cannot be undone: it asks first (browser-cheat-confirm.js).
 // The panel steps aside while Neglect runs, for the game's Runaway Petz dialog.
 const leaving=[['neglect','neglect-pet',row=>row.canNeglect]].filter(([,action])=>!control(action).hidden);
 if(leaving.length){const danger=section(t('cheats.danger'));danger.children[0].style.color='#a00000';danger.appendChild(node('p',t('cheats.dangerNote')));const dangerLine=line(danger);
  for(const [kind,action,allowed]of leaving)act(dangerLine,t('cheats.'+kind+'Pet'),action,async()=>{const row=selected();if(!row||!await browserCheatConfirm(p.overlay,{title:t('cheats.confirm.'+kind+'Title',{name:row.name}),message:t('cheats.confirm.'+kind,{name:row.name}),yes:t('cheats.confirm.yes'),no:t('cheats.confirm.no'),closeLabel:t('dialog.closeWindow')}))return;
   if(kind==='neglect')p.overlay.style.visibility='hidden';try{show(await cheats.apply({action,petId:row.id}));}finally{p.overlay.style.visibility='';}},()=>canOwn()&&Boolean(allowed(selected())));
 }
 let gone=null;
 if(!control('restore-pet').hidden){const leftPets=section(t('cheats.leftPets')),leftLine=line(leftPets),any=()=>Boolean(p.status?.ready&&p.status.leftPets?.length);gone=combo(leftLine,t('cheats.leftPet'),()=>control('restore-pet').allowed&&any());
  act(leftLine,t('cheats.restore'),'restore-pet',async()=>show(await cheats.apply({action:'restore-pet',petId:gone.value})),()=>any()&&Boolean(gone.value));leftPets.appendChild(node('p',t('cheats.leftNote')));}
 const pregnancy=section(t('cheats.pregnancy')),pregnancyDetails=add(pregnancy,node('p')),pregnancyLine=line(pregnancy);
 act(pregnancyLine,t('cheats.finishPregnancy'),'finish-pregnancy',()=>applyPet('finish-pregnancy'),has(row=>row.canFinishPregnancy));
 act(pregnancyLine,t('cheats.stopPregnancy'),'stop-pregnancy',()=>applyPet('stop-pregnancy'),has(row=>row.canStopPregnancy));
 pregnancy.appendChild(node('p',t('cheats.stopPregnancyNote')));
 const step=combo(pregnancyLine,t('cheats.advanceBy'),has(row=>row.canFinishPregnancy));options(step,STEPS.map(([value,id])=>[value,t('cheats.step.'+id)]));
 act(pregnancyLine,t('cheats.speedPregnancy'),'speed-up-pregnancy',()=>applyPet('speed-up-pregnancy',{seconds:Number(step.value)}),()=>has(row=>row.canFinishPregnancy&&row.pregnancy&&row.pregnancy.elapsedSeconds+Number(step.value)<row.pregnancy.dueSeconds)());
 const pair=section(t('cheats.pair'));pair.appendChild(node('p',t('cheats.pairNote')));
 const partner=combo(pair,t('cheats.partner'),canAct),partnerRow=()=>p.status?.pets?.find(row=>String(row.id)===partner.value),pairLine=line(pair);
 const couple=()=>{const a=selected(),b=partnerRow();return Boolean(canAct()&&a&&b&&a.adult&&b.adult&&!a.spayed&&!b.spayed);};
 const mother=()=>[selected(),partnerRow()].find(row=>row?.female);
 act(pairLine,t('cheats.love'),'love',()=>applyPet('love',{partnerId:partnerRow().id}),couple);
 const pregnancyGate=control('make-pregnant'),canConceive=()=>couple()&&!mother().pregnant&&!mother().raisingLitter;
 let litter=null;
 if(!pregnancyGate.hidden){litter=combo(pair,t('litterSize.label'),()=>pregnancyGate.allowed&&canConceive());options(litter,[['',t('litterSize.natural')],...[1,2,3,4].map(n=>[n,String(n)])],false);pair.appendChild(node('p',t('litterSize.note')));}
 act(pairLine,t('cheats.makePregnant'),'make-pregnant',()=>applyPet('make-pregnant',{partnerId:partnerRow().id,...(litter?.value?{litterSize:Number(litter.value)}:{})}),()=>canConceive()&&Boolean(litter&&['','1','2','3','4'].includes(litter.value)));

 function refill(){
  const row=selected();
  age.value=Number.isFinite(row?.age)?String(row.age):'';
  options(grow,row?.growUp?.length?row.growUp.map(choice=>[choice.value,t(row.dependent&&choice.value>=12?'cheats.growthIndependent':'cheats.growth',{stage:choice.stage,value:choice.value})]):[['',!row?t('cheats.choosePetFirst'):t('cheats.alreadyAdult')]]);
  needValue.value=row?String(row.needs?.[Number(need.value)]??''):'';
  options(trait,(row?.personality??[]).map((choice,i)=>[i,choice.categorical?t('cheats.traitCategory',{trait:choice.name}):choice.name]));traitValue.value=currentTrait()&&!currentTrait().categorical?String(currentTrait().value):'';
  options(game,(row?.miniGames??[]).map((g,i)=>[i,g.name]));const score=row?.miniGames?.[Number(game.value)];wins.value=score?String(score.wins):'';played.value=score?String(score.played):'';
  options(partner,[['',row?t('cheats.choosePartner'):t('cheats.choosePetFirst')],...(p.status?.pets??[]).filter(other=>row&&other.id!==row.id&&other.species===row.species&&other.female!==row.female).map(other=>[other.id,other.name])]);
  details.textContent=row?[row.name,[row.species,row.female?t('cheats.female'):row.female===false?t('cheats.male'):null].filter(Boolean).join(' '),Number.isFinite(row.age)?t(row.stage?'cheats.ageWithStage':'cheats.age',{age:row.age,stage:row.stage}):null,row.away?t('cheats.inCase'):null,row.dependent?t('cheats.dependent'):null,row.spayed?(row.female?t('cheats.spayed'):t('cheats.neutered')):null,row.certificate?t('cheats.certificate'):null,row.reason].filter(Boolean).join(t('cheats.detailSeparator')):t('cheats.choosePetNote');
  if(row?.needs)details.textContent=t('cheats.detailsWithNeeds',{details:details.textContent,needs:NEEDS.map((name,i)=>t('cheats.needValue',{need:t('cheats.need.'+name),value:row.needs[i]})).join(t('list.separator'))});
  const time=row?.pregnancy;pregnancyDetails.textContent=!row?'':typeof row.pregnant==='boolean'&&!row.pregnant?t('cheats.notPregnant'):time?t('cheats.pregnancyProgress',{elapsed:Math.floor(time.elapsedSeconds/3600),due:time.dueSeconds/3600}):row.pregnant?t('cheats.incompletePregnancy'):'';
 }
 const show=state=>{if(!isActive())return;const previous=pet.value;p.status=state;showLimit();showRoom();const counts=(label,value)=>Number.isInteger(value?.available)&&Number.isInteger(value?.total)?t('cheats.inventoryCount',{label,available:value.available,total:value.total}):'';inventorySummary.textContent=counts(t('cheats.tab.toys'),state.inventory?.toys);roomAccessSummary.textContent=counts(t('cheats.travelRooms'),state.inventory?.rooms);if(state.inventory?.rooms&&state.inventory.rooms.available===state.inventory.rooms.total)roomAccessSummary.textContent+=t('cheats.allRooms');if(state.inventory?.ready===false&&state.inventory.reason)inventorySummary.textContent=state.inventory.reason;summary.textContent=state.message||(state.ready?t('cheats.summary'):state.reason||t('cheats.unavailable'));
  const rows=[...(state.pets??[]),...(state.awayPets??[])];options(pet,[['',rows.length?t('cheats.choosePet'):t('cheats.noPets')],...rows.map(row=>[row.id,row.away?t('cheats.petInCase',{name:row.name}):row.name])],false);pet.value=rows.some(row=>String(row.id)===previous)?previous:'';
  if(gone)options(gone,state.leftPets?.length?state.leftPets.map(row=>[row.id,t(row.kind==='returned'?'cheats.leftReturned':'cheats.leftRunaway',{name:row.name})]):[['',t('cheats.noLeftPets')]]);refill();
 };
 const refresh=async()=>show(await cheats.snapshot());
 p.body.appendChild(button(p,t('cheats.refresh'),refresh));footer(p,{keepLabel:t('cheats.close')});await run(p,refresh);
}
