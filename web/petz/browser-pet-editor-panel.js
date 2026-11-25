import {BROWSER_PET_EDITOR_AGES,BROWSER_PET_EDITOR_SEXES} from './browser-pet-editor-options.js';
// Tools > Editor (port addition): the chooser, a window of the classic port panel made by browser-options-panels.js
// (its helpers are passed in), as Tools > Breed's is. The player opens either a new pet from a template (kind, breed,
// sex and age; the game makes it) or one of the game's petz, out or put away. Open in the editor asks the page
// (browser-pet-editor-session.js), which pauses and saves the game and swaps to the editor; the line under the button
// says why the editor did not open. Opening the window does not pause the game.
// One line says what the window does; the rest is in its Help page (web/content/help/pet-editor.md), which the Help
// button opens. The caption's X and Escape close the window.
// editor: {snapshot(), open(request)}; snapshot() is browser-pet-editor-options.js's, open answers {opened} or
// {refused: {code, args}}.
export const BROWSER_PET_EDITOR_KINDS=Object.freeze(['cat','dog','pig','bunny']);
export async function buildBrowserPetEditorPanel(p,{node,button,run,enabled,footer,isActive,editor,i18n}){
 const {t}=i18n,[LOW,HIGH]=BROWSER_PET_EDITOR_AGES;
 const add=(parent,element)=>{parent.appendChild(element);return element;};
 const section=label=>{const e=node('fieldset');e.style.margin='8px 0';e.appendChild(node('legend',label));return add(p.body,e);};
 const line=parent=>{const e=node('div');Object.assign(e.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});return add(parent,e);};
 const ready=()=>Boolean(p.status?.ready);
 const changed=()=>{refill();enabled(p);};
 const combo=(parent,label,name,allowed)=>{const wrap=node('label',label+' '),e=node('select');e.setAttribute('aria-label',label);e.className='nd-combo';e.style.maxWidth='100%';e.dataset.petEditor=name;wrap.appendChild(e);parent.appendChild(wrap);p.controls.push({element:e,allowed});e.addEventListener('change',changed);return e;};
 const options=(select,rows)=>{const previous=select.value;for(const child of [...select.children])child.remove();for(const [value,text]of rows){const o=node('option',text);o.value=String(value);select.appendChild(o);}select.value=rows.some(([value])=>String(value)===previous)?previous:String(rows[0]?.[0]??'');};
 const whole=e=>/^[0-9]+$/.test(e.value.trim())&&Number(e.value)>=LOW&&Number(e.value)<=HIGH;
 const breeds=()=>p.status?.breeds??[],pets=()=>p.status?.pets??[];
 add(p.body,node('p',t('petEditor.choose.note'))).style.margin='2px 0 8px';
 const source=combo(line(p.body),t('petEditor.choose.source'),'source',ready);
 options(source,[['template',t('petEditor.choose.template')],['pet',t('petEditor.choose.pet')]]);
 const template=section(t('petEditor.choose.templateTitle'));
 const kind=combo(line(template),t('petEditor.choose.kind'),'kind',()=>ready()&&source.value==='template'&&breeds().length>0);
 const breed=combo(line(template),t('petEditor.choose.breed'),'breed',()=>ready()&&source.value==='template'&&Boolean(breedRow()));
 const sex=combo(line(template),t('petEditor.choose.sex'),'sex',()=>ready()&&source.value==='template');
 options(sex,BROWSER_PET_EDITOR_SEXES.map(value=>[value,t('petEditor.sex.'+value)]));
 const ageLine=line(template),ageLabel=node('label',t('petEditor.choose.age',{low:LOW,high:HIGH})+' '),age=node('input');
 age.type='number';age.className='nd-edit nd-sunken';Object.assign(age.style,{font:'inherit',height:'21px',width:'60px'});age.min=String(LOW);age.max=String(HIGH);age.step='1';age.value=String(LOW);
 age.setAttribute('aria-label',t('petEditor.choose.age',{low:LOW,high:HIGH}));age.dataset.petEditor='age';ageLabel.appendChild(age);ageLine.appendChild(ageLabel);
 p.controls.push({element:age,allowed:()=>ready()&&source.value==='template'});age.addEventListener('input',changed);
 const owned=section(t('petEditor.choose.petTitle'));
 const pet=combo(line(owned),t('petEditor.choose.petRow'),'pet',()=>ready()&&source.value==='pet'&&pets().length>0);
 const breedRow=()=>breeds().find(row=>String(row.index)===breed.value&&row.kind===kind.value),petRow=()=>pets().find(row=>row.file===pet.value);
 function refill(){
  const kinds=BROWSER_PET_EDITOR_KINDS.filter(value=>breeds().some(row=>row.kind===value));
  options(kind,kinds.length?kinds.map(value=>[value,t('petEditor.kind.'+value)]):[['',t('petEditor.choose.noBreeds')]]);
  const ofKind=breeds().filter(row=>row.kind===kind.value);
  options(breed,ofKind.map(row=>[row.index,row.name]));
  options(pet,pets().length?pets().map(row=>[row.file,t(row.place==='case'?'petEditor.choose.petAway':'petEditor.choose.petOut',{name:row.name,breed:row.breed,kind:t('petEditor.kind.'+row.kind)})]):[['',t('petEditor.choose.noPets')]]);
  template.hidden=source.value!=='template';owned.hidden=source.value!=='pet';
 }
 const request=()=>source.value==='template'?{source:'template',breed:breedRow().index,sex:sex.value,age:Number(age.value)}:{source:'pet',file:petRow().file};
 const complete=()=>ready()&&(source.value==='template'?Boolean(breedRow())&&BROWSER_PET_EDITOR_SEXES.includes(sex.value)&&whole(age):Boolean(petRow()));
 const status=node('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.dataset.petEditor='status';
 const say=text=>{if(isActive())status.textContent=text;};
 // The panel's run (button) keeps the window busy while the page pauses, saves and swaps.
 const opener=add(p.body,button(p,t('petEditor.choose.open'),async()=>{
  say(t('petEditor.choose.opening'));
  const answer=await editor.open(request());
  if(answer?.refused)say(t('petEditor.refused.'+answer.refused.code,answer.refused.args??{}));
 },complete));opener.dataset.petEditor='open';
 add(p.body,status);
 const show=state=>{if(!isActive())return;p.status=state;refill();status.textContent=t(state.busy?'petEditor.choose.busy':state.ready?'petEditor.choose.ready':'petEditor.refused.start');};
 const refresh=async()=>show(await editor.snapshot());
 // Refresh is on the window's last row of buttons, and Help at that row's right end (footer's row).
 refill();const last=node('div');Object.assign(last.style,{display:'flex',gap:'6px'});last.appendChild(button(p,t('petEditor.choose.refresh'),refresh));footer(p,{help:'pet-editor',row:last});await run(p,refresh);
}
