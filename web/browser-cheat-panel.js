import {createBrowserI18n} from './browser-i18n.js';
import {BROWSER_PET_LIMIT_CONTROL} from './browser-pet-limit-setting.js';
import {browserCheatControlKey} from './browser-cheat-options.js';
// Options > Cheat Options: the controls of the classic port panel made by
// browser-options-panels.js (its helpers are passed in). Every action has its
// own control key (browserCheatControlKey); a hidden action is left out and a
// disabled one stays disabled. Groups: Toys, Pet, Pregnancy and Pair.
const NEEDS=['Energy','Fullness','Fatness','Sickness','Catnip effect','Fleas','Breeding drive','Neglect'];
const STEPS=[[3600,'1 hour'],[21600,'6 hours'],[43200,'12 hours'],[86400,'1 day']];
export async function buildBrowserCheatPanel(p,{node,button,input,run,enabled,footer,isActive,cheats}){
 const {t}=cheats.i18n??createBrowserI18n();
 const control=action=>cheats.control?.(browserCheatControlKey(action))??{hidden:false,allowed:true};
 const add=(parent,element)=>{parent.appendChild(element);return element;};
 const act=(parent,label,action,handler,allowed)=>{const gate=control(action),b=button(p,label,handler,()=>gate.allowed&&allowed());if(gate.hidden){b.hidden=true;return b;}return add(parent,b);};
 const line=parent=>{const e=node('div');Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return add(parent,e);};
 const combo=(parent,label,allowed)=>{const wrap=node('label',label+' '),e=node('select');e.setAttribute('aria-label',label);e.className='nd-combo';e.style.maxWidth='100%';wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('change',()=>{refill();enabled(p);});return e;};
 const options=(select,rows,keep=true)=>{const previous=select.value;for(const child of [...select.children])child.remove();for(const [value,text]of rows){const o=node('option',text);o.value=String(value);select.appendChild(o);}select.value=keep&&rows.some(([value])=>String(value)===previous)?previous:String(rows[0]?.[0]??'');};
 const number=(parent,label,max,allowed)=>{const e=input(p,label,'number',parent);e.min='0';e.max=String(max);e.step='1';e.style.width='70px';p.controls.at(-1).allowed=allowed;e.addEventListener('input',()=>enabled(p));return e;};
 const valid=(e,max=100)=>e.value.trim()!==''&&Number.isInteger(Number(e.value))&&Number(e.value)>=0&&Number(e.value)<=max;
 const summary=node('p');summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');p.body.appendChild(summary);
 const section=label=>{const e=node('fieldset');e.style.margin='8px 0';e.appendChild(node('legend',label));p.body.appendChild(e);return e;};
 let showLimit=()=>{};
 if(cheats.petLimit){
  const gate=cheats.control?.(BROWSER_PET_LIMIT_CONTROL)??{hidden:false,allowed:true};
  if(!gate.hidden){
   const group=section(t('petLimit.group')),allowed=()=>gate.allowed&&Boolean(p.status?.ready),limit=combo(group,t('petLimit.label'),allowed),status=add(group,node('p'));
   status.setAttribute('role','status');status.setAttribute('aria-live','polite');options(limit,Array.from({length:9},(_,i)=>[i+2,String(i+2)]),false);
   const validLimit=()=>/^(?:[2-9]|10)$/.test(limit.value);
   showLimit=()=>{const value=cheats.petLimit.snapshot();limit.value=String(value.next);status.textContent=t('petLimit.current',value)+' '+t(value.pending?'petLimit.pending':'petLimit.note');};
   group.appendChild(button(p,t('petLimit.save'),async()=>{await cheats.petLimit.set(Number(limit.value));showLimit();},()=>allowed()&&validLimit()));showLimit();
  }
 }
 const toys=section('Toys'),inventorySummary=add(toys,node('p'));
 for(const [label,action]of [['Unlock supported toys','unlock-toys'],['Unlock travel rooms','unlock-rooms']])act(toys,label,action,async()=>show(await cheats.apply({action})),()=>Boolean(p.status?.ready&&p.status.inventory?.ready!==false&&(action!=='unlock-rooms'||p.status.inventory?.rooms?.available!==p.status.inventory?.rooms?.total)));
 const petSection=section('Pet');petSection.appendChild(node('p','Use Save pets to keep pet changes.'));
 const pet=combo(petSection,'Pet',()=>Boolean(p.status?.ready&&p.status.pets?.length)),details=add(petSection,node('p'));
 const selected=()=>p.status?.pets?.find(row=>String(row.id)===pet.value),canAct=()=>Boolean(p.status?.ready&&selected()),has=test=>()=>canAct()&&Boolean(test(selected()));
 const applyPet=async(action,values={})=>{const row=selected();if(!row)return;show(await cheats.apply({action,petId:row.id,...values}));};
 const basics=line(petSection);
 for(const [label,action]of [['Satisfy needs','satisfy-needs'],['Heal pet','heal']])act(basics,label,action,()=>applyPet(action),canAct);
 const ageLine=line(petSection),age=number(ageLine,'Age / growth (0–100)',100,has(row=>row.canSetAge));
 act(ageLine,'Set age','set-age',()=>applyPet('set-age',{value:Number(age.value)}),()=>has(row=>row.canSetAge)()&&valid(age));
 const growLine=line(petSection),grow=combo(growLine,'Grow up to',has(row=>row.growUp?.length));
 act(growLine,'Grow up','grow-up',()=>applyPet('grow-up',{value:Number(grow.value)}),has(row=>row.growUp?.some(t=>String(t.value)===grow.value)));
 const needLine=line(petSection),need=combo(needLine,'Need',canAct),needValue=number(needLine,'Need value (0–100)',100,canAct);options(need,NEEDS.map((name,i)=>[i,name]));
 act(needLine,'Set need','set-need',()=>applyPet('set-need',{need:Number(need.value),value:Number(needValue.value)}),()=>canAct()&&valid(needValue));
 const traitLine=line(petSection),trait=combo(traitLine,'Personality trait',has(row=>row.personality?.length)),traitValue=number(traitLine,'Trait value (0–100)',100,()=>Boolean(currentTrait()&&!currentTrait().categorical&&canAct()));
 const currentTrait=()=>selected()?.personality?.[Number(trait.value)];
 act(traitLine,'Set trait','set-trait',()=>applyPet('set-trait',{trait:Number(trait.value),value:Number(traitValue.value)}),()=>Boolean(canAct()&&currentTrait()&&!currentTrait().categorical&&valid(traitValue)));
 const flags=line(petSection);
 act(flags,'Spay / neuter','spay',()=>applyPet('spay'),has(row=>!row.spayed&&!row.pregnant));
 act(flags,'Reverse spay / neuter (cheat)','unspay',()=>applyPet('unspay'),has(row=>row.spayed));
 act(flags,'Swap sex','swap-sex',()=>applyPet('swap-sex'),has(row=>row.canSwapSex));
 act(flags,'Award certificate','award-certificate',()=>applyPet('award-certificate'),has(row=>!row.certificate));
 act(flags,'Remove certificate','revoke-certificate',()=>applyPet('revoke-certificate'),has(row=>row.certificate));
 // CreateHeadShot (4d3620) for pets out in the game; the new pictures are saved.
 const pictures=line(petSection);
 act(pictures,'Retake picture','retake-picture',()=>applyPet('retake-picture'),canAct);
 act(pictures,'Retake all pictures','retake-pictures',async()=>show(await cheats.apply({action:'retake-pictures'})),()=>Boolean(p.status?.ready&&p.status.pets?.length));
 const gameLine=line(petSection),game=combo(gameLine,'Mini-game',has(row=>row.miniGames?.length)),wins=number(gameLine,'Wins',9999,has(row=>row.miniGames?.length)),played=number(gameLine,'Games played',9999,has(row=>row.miniGames?.length));
 act(gameLine,'Set results','set-mini-game',()=>applyPet('set-mini-game',{game:Number(game.value),wins:Number(wins.value),played:Number(played.value)}),()=>has(row=>row.miniGames?.length)()&&valid(wins,9999)&&valid(played,9999)&&Number(wins.value)<=Number(played.value));
 const pregnancy=section('Pregnancy'),pregnancyDetails=add(pregnancy,node('p')),pregnancyLine=line(pregnancy);
 act(pregnancyLine,'Finish current pregnancy','finish-pregnancy',()=>applyPet('finish-pregnancy'),has(row=>row.canFinishPregnancy));
 act(pregnancyLine,'Stop pregnancy','stop-pregnancy',()=>applyPet('stop-pregnancy'),has(row=>row.canStopPregnancy));
 pregnancy.appendChild(node('p','Stop pregnancy removes the unborn litter. Swapping a pregnant pet to male also stops the pregnancy.'));
 const step=combo(pregnancyLine,'Advance by',has(row=>row.canFinishPregnancy));options(step,STEPS);
 act(pregnancyLine,'Speed up pregnancy','speed-up-pregnancy',()=>applyPet('speed-up-pregnancy',{seconds:Number(step.value)}),()=>has(row=>row.canFinishPregnancy&&row.pregnancy&&row.pregnancy.elapsedSeconds+Number(step.value)<row.pregnancy.dueSeconds)());
 const pair=section('Pair (Love / Pregnant)');pair.appendChild(node('p','Two adult pets of the same species, a female and a male. Make pregnant runs the game’s own conception and saves the mother.'));
 const partner=combo(pair,'Partner',canAct),partnerRow=()=>p.status?.pets?.find(row=>String(row.id)===partner.value),pairLine=line(pair);
 const couple=()=>{const a=selected(),b=partnerRow();return Boolean(canAct()&&a&&b&&a.adult&&b.adult&&!a.spayed&&!b.spayed);};
 const mother=()=>[selected(),partnerRow()].find(row=>row?.female);
 act(pairLine,'Love','love',()=>applyPet('love',{partnerId:partnerRow().id}),couple);
 const pregnancyGate=control('make-pregnant'),canConceive=()=>couple()&&!mother().pregnant&&!mother().raisingLitter;
 let litter=null;
 if(!pregnancyGate.hidden){litter=combo(pair,t('litterSize.label'),()=>pregnancyGate.allowed&&canConceive());options(litter,[['',t('litterSize.natural')],...[1,2,3,4].map(n=>[n,String(n)])],false);pair.appendChild(node('p',t('litterSize.note')));}
 act(pairLine,'Make pregnant','make-pregnant',()=>applyPet('make-pregnant',{partnerId:partnerRow().id,...(litter?.value?{litterSize:Number(litter.value)}:{})}),()=>canConceive()&&Boolean(litter&&['','1','2','3','4'].includes(litter.value)));

 function refill(){
  const row=selected();
  age.value=Number.isFinite(row?.age)?String(row.age):'';
  options(grow,row?.growUp?.length?row.growUp.map(t=>[t.value,`${t.stage} (growth ${t.value}${row.dependent&&t.value>=12?', independent':''})`]):[['',!row?'Choose a pet first':'Already an adult']]);
  needValue.value=row?String(row.needs?.[Number(need.value)]??''):'';
  options(trait,(row?.personality??[]).map((t,i)=>[i,t.categorical?`${t.name} (category)`:t.name]));traitValue.value=currentTrait()&&!currentTrait().categorical?String(currentTrait().value):'';
  options(game,(row?.miniGames??[]).map((g,i)=>[i,g.name]));const score=row?.miniGames?.[Number(game.value)];wins.value=score?String(score.wins):'';played.value=score?String(score.played):'';
  options(partner,[['',row?'Choose the other pet':'Choose a pet first'],...(p.status?.pets??[]).filter(other=>row&&other.id!==row.id&&other.species===row.species&&other.female!==row.female).map(other=>[other.id,other.name])]);
  details.textContent=row?[row.name,[row.species,row.female?'female':row.female===false?'male':null].filter(Boolean).join(' '),Number.isFinite(row.age)?`Age / growth: ${row.age} of 100${row.stage?` (${row.stage})`:''}`:null,row.dependent?'Dependent youngster (use Grow up: Set age cannot run the game’s growing up)':null,row.spayed?(row.female?'Spayed':'Neutered'):null,row.certificate?'Happy Pet Certificate':null,row.reason].filter(Boolean).join(' · '):'Choose a pet to change its needs, health, age, personality or pregnancy.';
  if(row?.needs)details.textContent+=' — '+NEEDS.map((name,i)=>`${name} ${row.needs[i]}`).join(', ');
  const time=row?.pregnancy;pregnancyDetails.textContent=!row?'':typeof row.pregnant==='boolean'&&!row.pregnant?'Not pregnant.':time?`Pregnant: ${Math.floor(time.elapsedSeconds/3600)} of ${time.dueSeconds/3600} hours. Speed up never makes it due; Finish does.`:row.pregnant?'Pregnant; the litter is being delivered or is incomplete.':'';
 }
 const show=state=>{if(!isActive())return;const previous=pet.value;p.status=state;showLimit();inventorySummary.textContent=[['Toys',state.inventory?.toys],['Travel rooms',state.inventory?.rooms]].filter(([,value])=>Number.isInteger(value?.available)&&Number.isInteger(value?.total)).map(([label,value])=>`${label}: ${value.available} of ${value.total} available`).join(' · ');if(state.inventory?.rooms&&state.inventory.rooms.available===state.inventory.rooms.total)inventorySummary.textContent+=' — All supported travel rooms are already available.';if(state.inventory?.ready===false&&state.inventory.reason)inventorySummary.textContent=state.inventory.reason;summary.textContent=state.message||(state.ready?t('cheats.summary'):state.reason||'Cheats are not available right now.');
  options(pet,[['',state.pets?.length?'Choose a pet':'No pets available'],...(state.pets??[]).map(row=>[row.id,row.name])],false);pet.value=(state.pets??[]).some(row=>String(row.id)===previous)?previous:'';refill();
 };
 const refresh=async()=>show(await cheats.snapshot());
 p.body.appendChild(button(p,'Refresh',refresh));footer(p);await run(p,refresh);
}
