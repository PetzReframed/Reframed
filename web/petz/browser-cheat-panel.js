import {createBrowserI18n} from '../shared/browser-i18n.js';
import {browserCheatControlKey,browserCheatWords} from './browser-cheat-options.js';
// Tools > Pet Manager and Tools > Toy Case share the same action service.
// Each builds its own controls and selection from the latest game snapshot.
export const buildBrowserPetManagerPanel=(p,tools)=>buildPanel(p,tools,true);
export const buildBrowserCheatPanel=(p,tools)=>buildPanel(p,tools,false);
const NEEDS=['energy','fullness','fatness','sickness','catnip','fleas','breeding','neglect'];
async function buildPanel(p,{node,button,input,run,enabled,footer,isActive,cheats:service,i18n=service.i18n??createBrowserI18n()},manager){
 const {t}=i18n;
 // What the game says (browser-cheat-options.js) is said in this window's words: a result or a reason by its record,
 // and a refusal, which arrives as an error, before the error line shows it; a sentence without a record as it is.
 const words=(object,field)=>browserCheatWords(object,field,i18n);
 const ask=name=>async(...args)=>{try{return await service[name](...args);}catch(error){throw error?.said?.message?Error(words(error,'message'),{cause:error}):error;}};
 const cheats={...service,snapshot:ask('snapshot'),apply:ask('apply')};
 const control=action=>cheats.control?.(browserCheatControlKey(action))??{hidden:false,allowed:true};
 const add=(parent,element)=>{parent.appendChild(element);return element;};
 const act=(parent,label,action,handler,allowed)=>{const gate=control(action),b=button(p,label,handler,()=>gate.allowed&&allowed());if(gate.hidden){b.hidden=true;return b;}return add(parent,b);};
 const line=parent=>{const e=node('div');Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return add(parent,e);};
 const combo=(parent,label,allowed)=>{const wrap=node('label',label+' '),e=node('select');e.setAttribute('aria-label',label);e.className='nd-combo';e.style.maxWidth='100%';wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('change',()=>{refill();enabled(p);});return e;};
 const options=(select,rows)=>{const previous=select.value;for(const child of [...select.children])child.remove();for(const [value,text]of rows){const o=node('option',text);o.value=String(value);select.appendChild(o);}select.value=rows.some(([value])=>String(value)===previous)?previous:String(rows[0]?.[0]??'');};
 const summary=node('p');summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');p.body.appendChild(summary);
 const section=label=>{const e=node('fieldset');e.style.margin='8px 0';e.appendChild(node('legend',label));p.body.appendChild(e);return e;};
 function show(state){
  if(!isActive())return;
  p.status=state;
  summary.textContent=words(state,'message')||(state.ready?t(manager?'petManager.summary':'cheats.summary'):words(state,'reason')||t('cheats.unavailable'));
  refill(true);
 }
 function petControls(){
  // Leave room for the pet's details and populated lists before the first selection.
  p.dialog.style.width='560px';
  const number=(parent,label,max,allowed,min=0)=>{const e=input(p,label,'number',parent);e.min=String(min);e.max=String(max);e.step='1';e.style.width='70px';p.controls.at(-1).allowed=allowed;e.addEventListener('input',()=>enabled(p));return e;};
  const valid=(e,max=100,min=0)=>e.value.trim()!==''&&Number.isInteger(Number(e.value))&&Number(e.value)>=min&&Number(e.value)<=max;
  const petSection=section(t('cheats.pet'));petSection.appendChild(node('p',t('cheats.saveNote')));
  const owned=()=>[...(p.status?.pets??[]),...(p.status?.awayPets??[])];
  const pet=combo(petSection,t('cheats.pet'),()=>Boolean(p.status?.ready&&owned().length));
  const selected=()=>owned().find(row=>String(row.id)===pet.value),canOwn=()=>Boolean(p.status?.ready&&selected());
  const details=add(petSection,node('p'));details.style.minHeight='2lh';
  const canAct=()=>canOwn()&&!selected().away,has=test=>()=>canAct()&&Boolean(test(selected()));
  const applyPet=async(action,values={})=>{const row=selected();if(!row)return;show(await cheats.apply({action,petId:row.id,...values}));};
  const basics=line(petSection);
  for(const [label,action]of [[t('cheats.satisfyNeeds'),'satisfy-needs'],[t('cheats.heal'),'heal']])act(basics,label,action,()=>applyPet(action),canAct);
  act(basics,t('cheats.resetNeglect'),'reset-neglect',()=>applyPet('reset-neglect'),canOwn);
  const ageLine=line(petSection),age=number(ageLine,t('cheats.ageInput'),100,has(row=>row.canSetAge),6);
  act(ageLine,t('cheats.setAge'),'set-age',()=>applyPet('set-age',{value:Number(age.value)}),()=>has(row=>row.canSetAge)()&&valid(age,100,6));
  const growLine=line(petSection),grow=combo(growLine,t('cheats.growTo'),has(row=>row.growUp?.length));
  act(growLine,t('cheats.grow'),'grow-up',()=>applyPet('grow-up',{value:Number(grow.value)}),has(row=>row.growUp?.some(t=>String(t.value)===grow.value)));
  const needLine=line(petSection),need=combo(needLine,t('cheats.need'),canAct),needValue=number(needLine,t('cheats.needInput'),100,canAct);options(need,NEEDS.map((name,i)=>[i,t('cheats.need.'+name)]));
  act(needLine,t('cheats.setNeed'),'set-need',()=>applyPet('set-need',{need:Number(need.value),value:Number(needValue.value)}),()=>canAct()&&valid(needValue));
  const traitLine=line(petSection),trait=combo(traitLine,t('cheats.trait'),has(row=>row.personality?.length)),traitValue=number(traitLine,t('cheats.traitInput'),100,()=>Boolean(currentTrait()&&!currentTrait().categorical&&canAct()));
  trait.style.minWidth='112px';
  const currentTrait=()=>selected()?.personality?.[Number(trait.value)];
  act(traitLine,t('cheats.setTrait'),'set-trait',()=>applyPet('set-trait',{trait:Number(trait.value),value:Number(traitValue.value)}),()=>Boolean(canAct()&&currentTrait()&&!currentTrait().categorical&&valid(traitValue)));
  // Both actions use the same ordered pair. Changing either selection starts a fresh edit.
  const affinityGate=control('set-affinity'),relationshipGate=control('set-relationship');
  function socialControls(){
   const first=line(petSection),second=line(petSection);
   const peers=()=>canAct()?(selected().affinities??[]):[];
   const other=combo(first,t('cheats.otherPet'),()=>peers().length>0);
   other.style.width='145px';
   const pair=()=>peers().find(item=>item.id===other.value);
   const apply=(action,value)=>applyPet(action,{partnerId:other.value,value,mutual:both.checked});
   let affinity,relationship;
   if(!affinityGate.hidden){
    affinity=number(first,t('cheats.affinity'),100,()=>affinityGate.allowed&&!!pair());
    act(first,t('cheats.setAffinity'),'set-affinity',()=>apply('set-affinity',Number(affinity.value)),()=>!!pair()&&valid(affinity));
   }
   if(!relationshipGate.hidden){
    relationship=combo(second,t('cheats.relationship'),()=>relationshipGate.allowed&&!!pair());
    relationship.style.width='122px';
    options(relationship,['enemy','neutral','buddy'].map((key,i)=>[i,t('cheats.'+key)]));
    act(second,t('cheats.setRelationship'),'set-relationship',()=>apply('set-relationship',Number(relationship.value)),()=>!!pair()&&['0','1','2'].includes(relationship.value));
   }
   const both=input(p,t('cheats.bothDirections'),'checkbox',second);
   both.checked=false;p.controls.at(-1).allowed=()=>!!pair()&&(affinityGate.allowed||relationshipGate.allowed);
   const note=add(petSection,node('div'));
   let primary,partner;
   function hint(){
    const reverse=both.checked&&p.status?.pets?.find(pet=>pet.id===other.value)?.affinities?.find(peer=>peer.id===primary);
    note.textContent=relationship&&(pair()?.stage>0||reverse?.stage>0)?t('cheats.courtshipNote'):'';
   }
   both.addEventListener('change',hint);
   return refresh=>{
    const row=selected();
    if(primary!==row?.id)other.value='';
    if(refresh||primary!==row?.id){
     const ids=new Set(peers().map(item=>item.id));
     const choices=(p.status.pets??[]).filter(item=>ids.has(item.id)&&item.id!==row?.id);
     options(other,[['',t(!row?'cheats.choosePetFirst':choices.length?'cheats.choosePet':'cheats.twoPets')],...choices.map(item=>[item.id,item.name])]);
    }
    if(primary!==row?.id||partner!==other.value)both.checked=false;
    if(refresh||primary!==row?.id||partner!==other.value){
     const peer=pair();
     if(affinity)affinity.value=String(peer?.value??'');
     if(relationship)relationship.value=String(peer?.relationship??'');
    }
    primary=row?.id;partner=other.value;hint();
   };
  }
  const social=affinityGate.hidden&&relationshipGate.hidden?null:socialControls();
  const flags=line(petSection);
  act(flags,t('cheats.spay'),'spay',()=>applyPet('spay'),has(row=>!row.spayed&&!row.pregnant));
  act(flags,t('cheats.unspay'),'unspay',()=>applyPet('unspay'),has(row=>row.spayed));
  act(flags,t('cheats.swapSex'),'swap-sex',()=>applyPet('swap-sex'),has(row=>row.canSwapSex));
  const certificates=line(petSection);
  act(certificates,t('cheats.awardCertificate'),'award-certificate',()=>applyPet('award-certificate'),has(row=>!row.certificate));
  act(certificates,t('cheats.revokeCertificate'),'revoke-certificate',()=>applyPet('revoke-certificate'),has(row=>row.certificate));
  // CreateHeadShot (4d3620) for pets out in the game; the new pictures are saved.
  const pictures=line(petSection);
  act(pictures,t('cheats.retakePicture'),'retake-picture',()=>applyPet('retake-picture'),canAct);
  act(pictures,t('cheats.retakePictures'),'retake-pictures',async()=>show(await cheats.apply({action:'retake-pictures'})),()=>Boolean(p.status?.ready&&p.status.pets?.length));
  const gameLine=line(petSection),game=combo(gameLine,t('cheats.miniGame'),has(row=>row.miniGames?.length)),wins=number(gameLine,t('cheats.wins'),9999,has(row=>row.miniGames?.length)),played=number(gameLine,t('cheats.gamesPlayed'),9999,has(row=>row.miniGames?.length));
  game.style.minWidth='106px';
  act(gameLine,t('cheats.setResults'),'set-mini-game',()=>applyPet('set-mini-game',{game:Number(game.value),wins:Number(wins.value),played:Number(played.value)}),()=>has(row=>row.miniGames?.length)()&&valid(wins,9999)&&valid(played,9999)&&Number(wins.value)<=Number(played.value));
  return refresh=>{
   if(refresh){
    const rows=owned();
    options(pet,[['',rows.length?t('cheats.choosePet'):t('cheats.noPets')],...rows.map(row=>[row.id,row.away?t('cheats.petInCase',{name:row.name}):row.name])]);
   }
   const row=selected();
   social?.(refresh);
   age.value=Number.isFinite(row?.age)?String(row.age):'';
   options(grow,row?.growUp?.length?row.growUp.map(choice=>[choice.value,t(row.dependent&&choice.value>=12?'cheats.growthIndependent':'cheats.growth',{stage:choice.stage,value:choice.value})]):[['',t(!row?'cheats.choosePetFirst':row.away?'cheats.inCase':'cheats.alreadyAdult')]]);
   needValue.value=row?String(row.needs?.[Number(need.value)]??''):'';
   options(trait,(row?.personality??[]).map((choice,i)=>[i,choice.categorical?t('cheats.traitCategory',{trait:choice.name}):choice.name]));traitValue.value=currentTrait()&&!currentTrait().categorical?String(currentTrait().value):'';
   options(game,(row?.miniGames??[]).map((g,i)=>[i,g.name]));const score=row?.miniGames?.[Number(game.value)];wins.value=score?String(score.wins):'';played.value=score?String(score.played):'';
   details.textContent=row?[row.name,[row.species,row.female?t('cheats.female'):row.female===false?t('cheats.male'):null].filter(Boolean).join(' '),Number.isFinite(row.age)?t(row.stage?'cheats.ageWithStage':'cheats.age',{age:row.age,stage:row.stage}):null,row.away?t('cheats.inCase'):null,row.dependent?t('cheats.dependent'):null,row.spayed?(row.female?t('cheats.spayed'):t('cheats.neutered')):null,row.certificate?t('cheats.certificate'):null,row.reason].filter(Boolean).join(t('cheats.detailSeparator')):t('cheats.choosePetNote');
   if(row?.away)details.textContent+=t('cheats.detailSeparator')+t('cheats.caseActions');
   if(row?.needs)details.textContent=t('cheats.detailsWithNeeds',{details:details.textContent,needs:NEEDS.map((name,i)=>t('cheats.needValue',{need:t('cheats.need.'+name),value:row.needs[i]})).join(t('list.separator'))});
  };
 }
 function cheatControls(){
  const toys=section(t('cheats.toyCase')),inventorySummary=add(toys,node('p'));
  const ready=()=>Boolean(p.status?.ready&&p.status.inventory?.ready!==false);
  const managed=()=>ready()&&!p.status.inventory?.unlockAll;
  const allSetting=control('set-unlock-all');
  let select,toggle,defaults,unlockAll;
  if(!allSetting.hidden){
   unlockAll=input(p,t('cheats.unlockAllToys'),'checkbox',toys);
   p.controls.at(-1).allowed=()=>ready()&&allSetting.allowed;
   unlockAll.addEventListener('change',()=>{
    if(unlockAll.disabled)return;
    const enabled=unlockAll.checked;
    void run(p,async()=>{
     try{show(await cheats.apply({action:'set-unlock-all',enabled}));}
     finally{unlockAll.checked=!!p.status?.inventory?.unlockAll;}
    });
   });
  }
  const gate=control('set-toy-lock');
  const selected=()=>p.status?.inventory?.items?.find(item=>item.id===select.value);
  if(!gate.hidden){
   const row=line(toys);
   select=combo(row,t('cheats.toy'),()=>managed()&&gate.allowed&&!!p.status.inventory?.items?.length);
   Object.assign(select.parentElement.style,{display:'flex',gap:'6px',alignItems:'center',flex:'1 1 185px',minWidth:'0'});
   Object.assign(select.style,{flex:'1',minWidth:'0'});
   toggle=act(row,t('cheats.unlockToy'),'set-toy-lock',async()=>{
    const item=selected();
    show(await cheats.apply({action:'set-toy-lock',toyId:item.id,locked:item.unlocked}));
   },()=>managed()&&!!selected()&&!selected().off&&!(p.status.inventory.keepDefaults&&selected().starter));
  }
  const bulk=line(toys);
  act(bulk,t('cheats.unlockToys'),'unlock-toys',async()=>show(await cheats.apply({action:'unlock-toys'})),managed);
  act(bulk,t('cheats.lockToys'),'lock-toys',async()=>show(await cheats.apply({action:'lock-toys'})),managed);
  const setting=control('set-default-toys');
  if(!setting.hidden){
   defaults=input(p,t('cheats.keepDefaults'),'checkbox',toys);
   p.controls.at(-1).allowed=()=>managed()&&setting.allowed;
   defaults.addEventListener('change',()=>{
    if(defaults.disabled)return;
    const enabled=defaults.checked;
    void run(p,async()=>{
     try{show(await cheats.apply({action:'set-default-toys',enabled}));}
     finally{defaults.checked=!!p.status?.inventory?.keepDefaults;}
    });
   });
  }
  return reload=>{
   const {inventory}=p.status,toys=inventory?.toys;
   if(unlockAll)unlockAll.checked=!!inventory?.unlockAll;
   if(defaults)defaults.checked=!!inventory?.keepDefaults;
   if(select){
    if(reload)options(select,[['',t('cheats.chooseToy')],...(inventory?.items??[]).map(item=>[
     item.id,t(item.off?'cheats.offToy':item.unlocked?'cheats.unlockedToy':'cheats.lockedToy',{name:item.name}),
    ])]);
    toggle.textContent=t(selected()?.unlocked?'cheats.lockToy':'cheats.unlockToy');
   }
   inventorySummary.textContent=Number.isInteger(toys?.available)&&Number.isInteger(toys?.total)?t('cheats.inventoryCount',{label:t('cheats.toys'),available:toys.available,total:toys.total}):'';
   if(inventory?.ready===false&&inventory.reason)inventorySummary.textContent=words(inventory,'reason');
  };
 }
 const refill=manager?petControls():cheatControls();
 const refresh=async()=>show(await cheats.snapshot());
 const last=node('div');Object.assign(last.style,{display:'flex',gap:'6px'});last.appendChild(button(p,t('cheats.refresh'),refresh));
 if(manager)footer(p,{help:'pet-manager',row:last});
 else footer(p,{help:'cheat-options',row:last});
 await run(p,refresh);
}
