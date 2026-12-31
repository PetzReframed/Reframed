import {BROWSER_BREED_LIMITS,BROWSER_BREED_SEXES,BROWSER_BREED_KINDS,browserBreedMother} from './browser-breed-options.js';
import {classicTabs} from '../shared/browser-classic-dialog-style.js';
import {browserCheatControlKey,browserCheatWords} from './browser-cheat-options.js';
const STEPS=[[3600,'hour1'],[21600,'hour6'],[43200,'hour12'],[86400,'day1']];
const lastBreedKey='petz-port.last-breed';
const sessionChoices=new WeakMap();
function lastBreed(doc){
 if(sessionChoices.has(doc))return sessionChoices.get(doc);
 try{return JSON.parse(doc.defaultView.localStorage.getItem(lastBreedKey));}
 catch{return null;}
}
function keepBreed(doc,choices){
 try{doc.defaultView.localStorage.setItem(lastBreedKey,JSON.stringify(choices));sessionChoices.delete(doc);}
 catch{sessionChoices.set(doc,choices);}
}
function parentIdentity(row){return {guid:row.guid??null,name:row.name,species:row.species};}
function rememberedParent(rows,identity){
 if(!identity)return '';
 const matches=rows.filter(row=>identity.guid?row.guid===identity.guid:!row.guid&&row.species===identity.species&&row.name===identity.name);
 if(matches.length===1)return matches[0].id;
 const named=matches.filter(row=>row.name===identity.name);
 return named.length===1?named[0].id:'';
}
// Tools > Breed (port addition): the controls of the classic port panel made by browser-options-panels.js (its
// helpers are passed in). Two parents from the player's pets, out in the room or put away (a put-away one is marked
// in the list; the second list holds every other pet, the first one's kind first, and greys the ones the tool would
// refuse with it: the line under the lists then says which Behavior Options box to tick, or that the two can't have
// kids together), the amount of kids, and three options that are off until
// their box is ticked: an age for every kid, one sex for all (or half and half) and a trimmed family tree. Then where the kids go, and Breed. The line under the button says
// what was made and where it went, or why nothing was (browser-breed-tool.js makes the kids and decides which pairs
// may be parents; a refusal arrives as a code, so its sentence is this language's). The window does not pause the game.
// One line says what the window does; what each choice does is in its Help page (web/content/help/breed-tool.md),
// which the Help button opens. The caption's X and Escape close the window.
// breed: {snapshot(), apply(request)} (browser-breed-options.js).
export async function buildBrowserBreedPanel(p,{node,button,input,run,enabled,footer,isActive,breed,cheats,i18n}){
 const {t}=i18n,{count:COUNT,age:AGE,generations:GENERATIONS}=BROWSER_BREED_LIMITS;
 const doc=p.body.ownerDocument;let previous=lastBreed(doc);
 // An existing pregnancy belongs to one live pet. Never take its target from the remembered pair.
 const gate=key=>cheats?.control?.(key)??{hidden:false,allowed:true};
 const [finish,stop,speed]=['finish-pregnancy','stop-pregnancy','speed-up-pregnancy'].map(action=>gate(browserCheatControlKey(action)));
 const pregnancy=cheats&&gate('menu.options.cheat_options').allowed&&gate('command.61202').allowed&&!(finish.hidden&&stop.hidden&&speed.hidden);
 const pages=pregnancy?classicTabs(node,p.body,{name:'breed',label:t('breed.title'),keys:['breed','pregnancy'],text:key=>t(key==='breed'?'breed.title':'cheats.pregnancy')}):null;
 const body=pages?.panels.breed??p.body;
 const add=(parent,element)=>{parent.appendChild(element);return element;};
 const section=(label,parent=body)=>{const e=node('fieldset');e.style.margin='8px 0';e.appendChild(node('legend',label));return add(parent,e);};
 const line=parent=>{const e=node('div');Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return add(parent,e);};
 const note=(parent,text)=>{const e=node('p',text);e.style.margin='2px 0 8px';return add(parent,e);};
 const ready=()=>Boolean(p.status?.ready);
 const changed=()=>{refill();enabled(p);};
 const combo=(parent,label,name,allowed,shown=true,change=changed)=>{const wrap=node('label',shown?label+' ':''),e=node('select');e.setAttribute('aria-label',label);e.className='nd-combo';e.style.maxWidth='100%';e.dataset.breed=name;wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('change',change);return e;};
 // A row [value, text, greyed]: a greyed one can still be chosen, so the line under the lists can say why it may not.
 const options=(select,rows,previous=select.value)=>{for(const child of [...select.children])child.remove();for(const [value,text,greyed=false]of rows){const o=node('option',text);o.value=String(value);if(greyed){o.className='nd-disabled';o.dataset.breedBlocked='true';}select.appendChild(o);}select.value=rows.some(([value])=>String(value)===previous)?previous:String(rows[0]?.[0]??'');};
 const number=(parent,label,name,[low,high],value,allowed,shown=true)=>{const wrap=node('label',shown?label+' ':''),e=node('input');e.type='number';e.className='nd-edit nd-sunken';Object.assign(e.style,{font:'inherit',height:'21px',width:'60px'});e.min=String(low);e.max=String(high);e.step='1';e.value=String(value);e.setAttribute('aria-label',label);e.dataset.breed=name;wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('input',changed);return e;};
 const whole=(e,[low,high])=>/^[0-9]+$/.test(e.value.trim())&&Number(e.value)>=low&&Number(e.value)<=high;
 const box=(parent,label,name)=>{const e=input(p,label,'checkbox',parent);e.dataset.breed=name;p.controls.at(-1).allowed=ready;e.addEventListener('change',changed);return e;};
 note(body,t('breed.note'));
 const parents=section(t('breed.parents')),pets=()=>(p.status?.pets??[]).filter(row=>row.species);
 const firstLine=line(parents),first=combo(firstLine,t('breed.first'),'first',()=>ready()&&(multiBox.checked?femalePets():pets()).length>0);
 const secondLine=line(parents),second=combo(secondLine,t('breed.second'),'second',()=>ready()&&!multiBox.checked&&Boolean(firstRow()));
 const multiLine=line(parents),multiBox=input(p,t('breed.multiFathers'),'checkbox',multiLine);multiBox.dataset.breed='multi-on';p.controls.at(-1).allowed=ready;
 const fathersWrap=node('div');fathersWrap.hidden=true;fathersWrap.style.display='none';fathersWrap.style.margin='4px 0';
 const fathersHeading=add(fathersWrap,node('div',t('breed.fathers')));fathersHeading.style.marginBottom='2px';
 const fathersList=add(fathersWrap,node('div'));fathersList.className='nd-sunken nd-scroll';fathersList.dataset.breed='fathers';
 Object.assign(fathersList.style,{maxHeight:'110px',overflowY:'auto',padding:'2px 4px',background:'#fff'});
 add(parents,fathersWrap);
 let checkedFatherIds=new Set();
 const femalePets=()=>pets().filter(row=>row.female);
 const firstRow=()=>(multiBox.checked?femalePets():pets()).find(row=>String(row.id)===first.value);
 const secondRow=()=>pets().find(row=>String(row.id)===second.value&&row.id!==firstRow()?.id);
 // Why the tool would refuse the pair (its snapshot's blocked), or null; and the second list's pets, the first
 // parent's kind first, then the other kinds in the window's order.
 const blocked=(a,b)=>p.status?.blocked?.[a.id]?.[b.id]??null,KINDS=Object.keys(BROWSER_BREED_KINDS);
 const partners=a=>pets().filter(row=>row.id!==a.id).sort((x,y)=>(x.species===a.species?-1:KINDS.indexOf(x.species))-(y.species===a.species?-1:KINDS.indexOf(y.species)));
 const malePartners=a=>partners(a).filter(row=>!row.female);
 const selectedFathers=()=>{const a=firstRow();return a?malePartners(a).filter(row=>checkedFatherIds.has(String(row.id))):[];};
 const mother=add(parents,node('p'));mother.dataset.breed='mother';
 const kids=section(t('breed.kids')),amount=number(line(kids),t('breed.count',{low:COUNT[0],high:COUNT[1]}),'count',COUNT,1,ready);
 multiBox.addEventListener('change',()=>{
  if(multiBox.checked){
   const curA=pets().find(row=>String(row.id)===first.value),curB=pets().find(row=>String(row.id)===second.value&&row.id!==curA?.id);
   if(curA&&!curA.female&&curB?.female){first.value=String(curB.id);checkedFatherIds.add(String(curA.id));}
   else{
    if(curA&&!curA.female)first.value='';
    if(curB&&!curB.female)checkedFatherIds.add(String(curB.id));
   }
  }
  refill();
  if(multiBox.checked){const n=selectedFathers().length;if(n>=2&&(!whole(amount,COUNT)||Number(amount.value)<n)){amount.value=String(Math.min(COUNT[1],n));refill();}}
  enabled(p);
 });
 const ageLine=line(kids),ageBox=box(ageLine,t('breed.age'),'age-on'),age=number(ageLine,t('breed.ageValue',{low:AGE[0],high:AGE[1]}),'age',AGE,AGE[0],()=>ready()&&ageBox.checked,false);
 const sexLine=line(kids),sexBox=box(sexLine,t('breed.sex'),'sex-on'),sex=combo(sexLine,t('breed.sexChoice'),'sex',()=>ready()&&sexBox.checked,false);options(sex,BROWSER_BREED_SEXES.map(value=>[value,t('breed.sex.'+value)]));
 const treeLine=line(kids),treeBox=box(treeLine,t('breed.tree'),'tree-on'),tree=combo(treeLine,t('breed.treeChoice'),'tree',()=>ready()&&treeBox.checked,false),generations=number(treeLine,t('breed.generations',{low:GENERATIONS[0],high:GENERATIONS[1]}),'generations',GENERATIONS,1,()=>ready()&&treeBox.checked&&tree.value==='keep',false);
 options(tree,[['keep',t('breed.tree.keep')],['none',t('breed.tree.none')]]);
 const destination=combo(line(kids),t('breed.destination'),'destination',ready),room=add(kids,node('p'));options(destination,[['case',t('breed.destination.case')],['room',t('breed.destination.room')]]);room.dataset.breed='room';
 const request=()=>multiBox.checked
  ?{firstId:firstRow().id,fatherIds:selectedFathers().map(row=>row.id),count:Number(amount.value),age:ageBox.checked?Number(age.value):null,sex:sexBox.checked?sex.value:null,tree:!treeBox.checked?null:tree.value==='none'?'none':Number(generations.value),destination:destination.value}
  :{firstId:firstRow().id,secondId:secondRow().id,count:Number(amount.value),age:ageBox.checked?Number(age.value):null,sex:sexBox.checked?sex.value:null,tree:!treeBox.checked?null:tree.value==='none'?'none':Number(generations.value),destination:destination.value};
 const complete=()=>{
  if(!ready()||!whole(amount,COUNT)||ageBox.checked&&!whole(age,AGE)||treeBox.checked&&tree.value!=='none'&&!whole(generations,GENERATIONS))return false;
  if(multiBox.checked){
   const a=firstRow(),chosen=selectedFathers();
   return Boolean(a&&a.female)&&chosen.length>=2&&chosen.length<=COUNT[1]&&chosen.every(b=>!blocked(a,b))&&Number(amount.value)>=chosen.length;
  }
  return Boolean(firstRow()&&secondRow())&&!blocked(firstRow(),secondRow());
 };
 const label=row=>t(row.away?'breed.petRowAway':'breed.petRow',{name:row.name,kind:t('breed.kind.'+row.species),sex:t(row.female?'breed.female':'breed.male'),age:row.age});
 // A refusal in this language. needs: the Behavior Options boxes not yet in effect, by their labels and their tabs.
 const boxes=names=>i18n.list(names.map(name=>t('behavior.affinity.rule.'+name))),tabs=kinds=>i18n.list(kinds.map(kind=>t('behavior.tab.'+kind)));
 function reason({code,args={}}){
  if(code!=='needs')return t('breed.error.'+code,args);
  const {pair=[],sex=[],tabs:kinds=[]}=args;
  if(!sex.length)return t('breed.error.needs',{boxes:boxes(pair)});
  return pair.length?t('breed.error.needsBoth',{count:kinds.length,boxes:boxes(pair),more:boxes(sex),tabs:tabs(kinds)}):t('breed.error.needsTab',{count:kinds.length,boxes:boxes(sex),tabs:tabs(kinds)});
 }
 // The mother, and for two kinds the kind of their kids: hers, with her family's looks or, with Mixed looks in effect
 // (the snapshot's mixedLooks), looks from both parents, and for a dog and a pig with part mixing (partMixing) parts too.
 const motherLine=(a,b)=>{const dam=browserBreedMother(a,b),other=dam===a?b:a,parts=p.status?.partMixing&&[dam.species,other.species].sort().join()==='dog,pig';return dam.species===other.species?t('breed.mother',{name:dam.name}):t(parts?'breed.motherParts':p.status?.mixedLooks?'breed.motherMixed':'breed.motherKinds',{name:dam.name,young:t('behavior.young.'+BROWSER_BREED_KINDS[dam.species])});};
 const multiMotherLine=(a,chosen)=>{
  const names=i18n.list(chosen.map(row=>row.name)),cross=chosen.some(row=>row.species!==a.species);
  if(!cross)return t('breed.motherMulti',{name:a.name,fathers:names});
  const parts=p.status?.partMixing&&chosen.every(row=>row.species===a.species||[a.species,row.species].sort().join()==='dog,pig')&&chosen.some(row=>[a.species,row.species].sort().join()==='dog,pig');
  return t(parts?'breed.motherMultiParts':p.status?.mixedLooks?'breed.motherMultiMixed':'breed.motherMultiKinds',{name:a.name,fathers:names,young:t('behavior.young.'+BROWSER_BREED_KINDS[a.species])});
 };
 function refillFathers(a,savedFathers){
  for(let i=p.controls.length-1;i>=0;i--)if(p.controls[i].fatherDynamic)p.controls.splice(i,1);
  for(const child of [...fathersList.children])child.remove();
  if(!a){add(fathersList,node('div',t('breed.chooseFemaleFirst')));return;}
  const males=malePartners(a);
  if(Array.isArray(savedFathers))checkedFatherIds=new Set(savedFathers.map(identity=>rememberedParent(males,identity)).filter(Boolean));
  else checkedFatherIds=new Set([...checkedFatherIds].filter(id=>males.some(row=>String(row.id)===id)));
  if(!males.length){add(fathersList,node('div',t('breed.noMalePartners')));return;}
  for(const row of males){
   const wrap=node('label'),cb=node('input'),caption=label(row),span=node('span',caption),why=blocked(a,row);
   Object.assign(wrap.style,{display:'flex',alignItems:'center',gap:'4px',margin:'2px 0'});
   cb.type='checkbox';cb.style.font='inherit';cb.dataset.breedFather=String(row.id);cb.setAttribute('aria-label',caption);
   cb.checked=checkedFatherIds.has(String(row.id));
   if(why){span.className='nd-disabled';wrap.dataset.breedBlocked='true';}
   cb.addEventListener('change',()=>{
    if(cb.checked)checkedFatherIds.add(String(row.id));else checkedFatherIds.delete(String(row.id));
    const n=selectedFathers().length;
    if(cb.checked&&n>=2&&(!whole(amount,COUNT)||Number(amount.value)<n))amount.value=String(Math.min(COUNT[1],n));
    refill();enabled(p);
   });
   wrap.appendChild(cb);wrap.appendChild(span);fathersList.appendChild(wrap);
   p.controls.push({element:cb,allowed:()=>ready()&&multiBox.checked&&Boolean(firstRow()),fatherDynamic:true});
  }
 }
 function refill(saved){
  const multi=multiBox.checked;
  secondLine.hidden=multi;secondLine.style.display=multi?'none':'flex';
  fathersWrap.hidden=!multi;fathersWrap.style.display=multi?'block':'none';
  if(multi){
   const females=femalePets();
   options(first,[['',t(females.length?'breed.chooseFemale':'breed.noFemales')],...females.map(row=>[row.id,label(row)])],saved?rememberedParent(females,saved.first):first.value);
   const a=firstRow();
   refillFathers(a,saved?.fathers);
   const chosen=selectedFathers(),why=a?chosen.map(b=>blocked(a,b)).find(Boolean)??null:null;
   mother.textContent=!a?t('breed.motherMultiNone'):chosen.length<2?t('breed.motherMultiNeedMales',{name:a.name}):why?reason(why):chosen.length>COUNT[1]?t('breed.motherMultiTooMany',{high:COUNT[1]}):whole(amount,COUNT)&&Number(amount.value)<chosen.length?t('breed.motherMultiNeedKids',{count:chosen.length}):multiMotherLine(a,chosen);
  }else{
   const rows=pets();options(first,[['',t(rows.length?'breed.choosePet':'breed.noPets')],...rows.map(row=>[row.id,label(row)])],saved?rememberedParent(rows,saved.first):first.value);
   const a=firstRow(),others=a?partners(a):[];
   options(second,[['',t(!a?'breed.chooseFirst':others.length?'breed.choosePet':'breed.noPartner')],...others.map(row=>[row.id,label(row),blocked(a,row)!==null])],saved?rememberedParent(others,saved.second):second.value);
   const b=secondRow(),why=a&&b?blocked(a,b):null;mother.textContent=!a||!b?t('breed.motherNone'):why?reason(why):motherLine(a,b);
  }
  const space=p.status?.room;room.textContent=destination.value!=='room'||!space?'':t(space.free>0?'breed.room':'breed.roomNone',{free:space.free,most:space.most});
 }
 function restoreKids(saved){
  const inRange=(value,[low,high])=>Number.isInteger(value)&&value>=low&&value<=high;
  if(saved.multi===true&&Array.isArray(saved.fathers))multiBox.checked=true;
  if(inRange(saved.count,COUNT))amount.value=String(saved.count);
  if(inRange(saved.age,AGE)){ageBox.checked=true;age.value=String(saved.age);}
  if(BROWSER_BREED_SEXES.includes(saved.sex)){sexBox.checked=true;sex.value=saved.sex;}
  if(saved.tree==='none'||inRange(saved.tree,GENERATIONS)){
   treeBox.checked=true;tree.value=saved.tree==='none'?'none':'keep';
   if(saved.tree!=='none')generations.value=String(saved.tree);
  }
  if(saved.destination==='room')destination.value='room';
 }
 const made=add(body,button(p,t('breed.make'),async()=>{
  const asked=request(),{count,age,sex,tree,destination}=asked;
  const choices=asked.fatherIds?{multi:true,first:parentIdentity(firstRow()),fathers:selectedFathers().map(parentIdentity),count,age,sex,tree,destination}:{first:parentIdentity(firstRow()),second:parentIdentity(secondRow()),count,age,sex,tree,destination};
  const state=await breed.apply(asked);
  if(state.result?.made?.length)keepBreed(doc,choices);
  show(state,asked);
 },complete));made.dataset.breed='make';
 const status=add(body,node('p'));status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.dataset.breed='status';
 function report(state,asked){
  if(state.busy)return t('breed.busy');
  if(state.refused)return reason(state.refused);
  if(!state.result)return t(state.ready?'breed.ready':'breed.error.start');
  const {made:rows,mother:dam,father:sire,fathers:sires,stopped}=state.result,out=rows.filter(kid=>kid.out).length,parts=[];
  if(rows.length){
   const summary=Array.isArray(sires)
    ?t('breed.doneMulti',{count:rows.length,mother:dam,fathers:i18n.list(sires),names:i18n.list(rows.map(kid=>kid.father?t('breed.kidFather',{name:kid.name,father:kid.father}):kid.name))})
    :t('breed.done',{count:rows.length,mother:dam,father:sire,names:i18n.list(rows.map(kid=>kid.name))});
   parts.push(summary,asked.destination==='room'?t('breed.doneRoom',{out,away:rows.length-out}):t('breed.doneAway',{count:rows.length}));
  }
  if(stopped)parts.push(t('breed.stopped.'+stopped));
  return parts.join(' ');
 }
 const show=(state,asked=null)=>{if(!isActive())return;p.status=state;
  if(state.ready&&previous){restoreKids(previous);refill(previous);previous=null;}else refill();
  status.textContent=report(state,asked);};
 let active='breed';
 const refresh={breed:async()=>show(await breed.snapshot())};
 if(pages){
  const panel=pages.panels.pregnancy;
  // Keep the tabs and footer in place when switching to the shorter page.
  Object.assign(p.body.style,{display:'flex',flexDirection:'column'});
  body.style.flex=panel.style.flex='1 0 auto';pages.tabs.style.flex='none';
  note(panel,t('breed.pregnancyNote'));
  const group=section(t('cheats.pregnancy'),panel);
  let rows=[];
  const pet=combo(line(group),t('cheats.pet'),'pet',()=>rows.length>0,true,changedPet);
  const selected=()=>rows.find(row=>String(row.id)===pet.value);
  const pregnancyDetails=add(group,node('p')),actions=line(group);
  const canFinish=()=>Boolean(selected()?.canFinishPregnancy);
  if(!finish.hidden)add(actions,button(p,t('cheats.finishPregnancy'),()=>apply('finish-pregnancy'),()=>finish.allowed&&canFinish()));
  if(!stop.hidden)add(actions,button(p,t('cheats.stopPregnancy'),()=>apply('stop-pregnancy'),()=>stop.allowed&&Boolean(selected()?.canStopPregnancy)));
  if(!speed.hidden){
   const advance=line(group),step=combo(advance,t('cheats.advanceBy'),'step',()=>speed.allowed&&canFinish(),true,()=>enabled(p));
   options(step,STEPS.map(([value,id])=>[value,t('cheats.step.'+id)]));
   add(advance,button(p,t('cheats.speedPregnancy'),()=>apply('speed-up-pregnancy',{seconds:Number(step.value)}),()=>{
    const time=selected()?.pregnancy;
    return speed.allowed&&canFinish()&&time?.elapsedSeconds>=0&&time.elapsedSeconds+Number(step.value)<time.dueSeconds;
   }));
  }
  const result=add(panel,node('p'));result.setAttribute('role','status');result.setAttribute('aria-live','polite');
  note(panel,t('cheats.saveNote'));
  function changedPet(){
   const row=selected(),time=row?.pregnancy;
   pregnancyDetails.textContent=time?t('cheats.pregnancyProgress',{elapsed:Math.floor(time.elapsedSeconds/3600),due:time.dueSeconds/3600}):
    row?t(row.pregnant?'cheats.incompletePregnancy':'cheats.notPregnant'):'';
   result.textContent='';enabled(p);
  }
  async function update(request){
   let state;
   try{state=await (request?cheats.apply(request):cheats.snapshot());}
   catch(error){
    if(isActive()&&!request){rows=[];options(pet,[]);changedPet();}
    throw error?.said?.message?Error(browserCheatWords(error,'message',i18n),{cause:error}):error;
   }
   if(!isActive())return;
   rows=state.ready?state.pets.filter(row=>!row.away):[];
   options(pet,[['',t(rows.length?'cheats.choosePet':'cheats.noPets')],...rows.map(row=>[row.id,row.name])]);
   changedPet();
   result.textContent=browserCheatWords(state,'message',i18n)||browserCheatWords(state,'reason',i18n)||'';
  }
  function apply(action,values={}){
   const row=selected();if(row)return update({action,petId:row.id,...values});
  }
  refresh.pregnancy=()=>update();
  pages.select(active);
  function switchTab(){
   const next=panel.hidden?'breed':'pregnancy';
   if(next===active)return;
   if(p.busy){pages.select(active);return;}
   active=next;void run(p,refresh[active]);
  }
  for(const tab of Object.values(pages.buttons))for(const type of ['click','keydown'])tab.addEventListener(type,switchTab);
 }
 // Refresh is on the window's last row of buttons, and Help at that row's right end (footer's row).
 const last=node('div');Object.assign(last.style,{display:'flex',gap:'6px'});last.appendChild(button(p,t('breed.refresh'),()=>refresh[active]()));footer(p,{help:'breed-tool',row:last});await run(p,refresh[active]);
 if(pages&&isActive()&&p.dialog.offsetHeight)p.dialog.style.height=p.dialog.offsetHeight+'px';
}
