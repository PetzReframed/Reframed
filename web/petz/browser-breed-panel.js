import {BROWSER_BREED_LIMITS,BROWSER_BREED_SEXES,browserBreedMother} from './browser-breed-options.js';
// Tools > Breed (port addition): the controls of the classic port panel made by browser-options-panels.js (its
// helpers are passed in). Two parents from the player's pets, out in the room or put away (a put-away one is marked
// in the list; the second list holds the first one's kind), the amount of kids, and three options that are off until
// their box is ticked: an age for every kid, one sex for all (or half and half) and a trimmed family tree. Then where the kids go, and Breed. The line under the button says
// what was made and where it went, or why nothing was (browser-breed-tool.js makes the kids; a refusal arrives as
// a code, so its sentence is this language's). The window does not pause the game.
// One line says what the window does; what each choice does is in its Help page (web/content/help/breed-tool.md),
// which the Help button opens. The caption's X and Escape close the window.
// breed: {snapshot(), apply(request)} (browser-breed-options.js).
export async function buildBrowserBreedPanel(p,{node,button,input,run,enabled,footer,isActive,breed,i18n}){
 const {t}=i18n,{count:COUNT,age:AGE,generations:GENERATIONS}=BROWSER_BREED_LIMITS;
 const add=(parent,element)=>{parent.appendChild(element);return element;};
 const section=label=>{const e=node('fieldset');e.style.margin='8px 0';e.appendChild(node('legend',label));return add(p.body,e);};
 const line=parent=>{const e=node('div');Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return add(parent,e);};
 const note=(parent,text)=>{const e=node('p',text);e.style.margin='2px 0 8px';return add(parent,e);};
 const ready=()=>Boolean(p.status?.ready);
 const changed=()=>{refill();enabled(p);};
 const combo=(parent,label,name,allowed,shown=true)=>{const wrap=node('label',shown?label+' ':''),e=node('select');e.setAttribute('aria-label',label);e.className='nd-combo';e.style.maxWidth='100%';e.dataset.breed=name;wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('change',changed);return e;};
 const options=(select,rows)=>{const previous=select.value;for(const child of [...select.children])child.remove();for(const [value,text]of rows){const o=node('option',text);o.value=String(value);select.appendChild(o);}select.value=rows.some(([value])=>String(value)===previous)?previous:String(rows[0]?.[0]??'');};
 const number=(parent,label,name,[low,high],value,allowed,shown=true)=>{const wrap=node('label',shown?label+' ':''),e=node('input');e.type='number';e.className='nd-edit nd-sunken';Object.assign(e.style,{font:'inherit',height:'21px',width:'60px'});e.min=String(low);e.max=String(high);e.step='1';e.value=String(value);e.setAttribute('aria-label',label);e.dataset.breed=name;wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('input',changed);return e;};
 const whole=(e,[low,high])=>/^[0-9]+$/.test(e.value.trim())&&Number(e.value)>=low&&Number(e.value)<=high;
 const box=(parent,label,name)=>{const e=input(p,label,'checkbox',parent);e.dataset.breed=name;p.controls.at(-1).allowed=ready;e.addEventListener('change',changed);return e;};
 note(p.body,t('breed.note'));
 const parents=section(t('breed.parents')),pets=()=>(p.status?.pets??[]).filter(row=>row.species);
 const first=combo(line(parents),t('breed.first'),'first',()=>ready()&&pets().length>0),second=combo(line(parents),t('breed.second'),'second',()=>ready()&&Boolean(firstRow()));
 const firstRow=()=>pets().find(row=>String(row.id)===first.value),secondRow=()=>pets().find(row=>String(row.id)===second.value&&row.id!==firstRow()?.id&&row.species===firstRow()?.species);
 const mother=add(parents,node('p'));mother.dataset.breed='mother';
 const kids=section(t('breed.kids')),amount=number(line(kids),t('breed.count',{low:COUNT[0],high:COUNT[1]}),'count',COUNT,1,ready);
 const ageLine=line(kids),ageBox=box(ageLine,t('breed.age'),'age-on'),age=number(ageLine,t('breed.ageValue',{low:AGE[0],high:AGE[1]}),'age',AGE,AGE[0],()=>ready()&&ageBox.checked,false);
 const sexLine=line(kids),sexBox=box(sexLine,t('breed.sex'),'sex-on'),sex=combo(sexLine,t('breed.sexChoice'),'sex',()=>ready()&&sexBox.checked,false);options(sex,BROWSER_BREED_SEXES.map(value=>[value,t('breed.sex.'+value)]));
 const treeLine=line(kids),treeBox=box(treeLine,t('breed.tree'),'tree-on'),tree=combo(treeLine,t('breed.treeChoice'),'tree',()=>ready()&&treeBox.checked,false),generations=number(treeLine,t('breed.generations',{low:GENERATIONS[0],high:GENERATIONS[1]}),'generations',GENERATIONS,1,()=>ready()&&treeBox.checked&&tree.value==='keep',false);
 options(tree,[['keep',t('breed.tree.keep')],['none',t('breed.tree.none')]]);
 const destination=combo(line(kids),t('breed.destination'),'destination',ready),room=add(kids,node('p'));options(destination,[['case',t('breed.destination.case')],['room',t('breed.destination.room')]]);room.dataset.breed='room';
 const request=()=>({firstId:firstRow().id,secondId:secondRow().id,count:Number(amount.value),age:ageBox.checked?Number(age.value):null,sex:sexBox.checked?sex.value:null,tree:!treeBox.checked?null:tree.value==='none'?'none':Number(generations.value),destination:destination.value});
 const complete=()=>ready()&&Boolean(firstRow()&&secondRow())&&whole(amount,COUNT)&&(!ageBox.checked||whole(age,AGE))&&(!treeBox.checked||tree.value==='none'||whole(generations,GENERATIONS));
 const label=row=>t(row.away?'breed.petRowAway':'breed.petRow',{name:row.name,kind:t('breed.kind.'+row.species),sex:t(row.female?'breed.female':'breed.male'),age:row.age});
 function refill(){
  const rows=pets();options(first,[['',t(rows.length?'breed.choosePet':'breed.noPets')],...rows.map(row=>[row.id,label(row)])]);
  const a=firstRow(),others=a?rows.filter(row=>row.id!==a.id&&row.species===a.species):[];
  options(second,[['',t(!a?'breed.chooseFirst':others.length?'breed.choosePet':'breed.noPartner')],...others.map(row=>[row.id,label(row)])]);
  const b=secondRow();mother.textContent=a&&b?t('breed.mother',{name:browserBreedMother(a,b).name}):t('breed.motherNone');
  const space=p.status?.room;room.textContent=destination.value!=='room'||!space?'':t(space.free>0?'breed.room':'breed.roomNone',{free:space.free,most:space.most});
 }
 const made=add(p.body,button(p,t('breed.make'),async()=>{const asked=request();show(await breed.apply(asked),asked);},complete));made.dataset.breed='make';
 const status=add(p.body,node('p'));status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.dataset.breed='status';
 function report(state,asked){
  if(state.busy)return t('breed.busy');
  if(state.refused)return t('breed.error.'+state.refused.code,state.refused.args??{});
  if(!state.result)return t(state.ready?'breed.ready':'breed.error.start');
  const {made:rows,mother:dam,father:sire,stopped}=state.result,out=rows.filter(kid=>kid.out).length,parts=[];
  if(rows.length)parts.push(t('breed.done',{count:rows.length,mother:dam,father:sire,names:i18n.list(rows.map(kid=>kid.name))}),asked.destination==='room'?t('breed.doneRoom',{out,away:rows.length-out}):t('breed.doneAway',{count:rows.length}));
  if(stopped)parts.push(t('breed.stopped.'+stopped));
  return parts.join(' ');
 }
 const show=(state,asked=null)=>{if(!isActive())return;p.status=state;refill();status.textContent=report(state,asked);};
 const refresh=async()=>show(await breed.snapshot());
 // Refresh is on the window's last row of buttons, and Help at that row's right end (footer's row).
 const last=node('div');Object.assign(last.style,{display:'flex',gap:'6px'});last.appendChild(button(p,t('breed.refresh'),refresh));footer(p,{help:'breed-tool',row:last});await run(p,refresh);
}
