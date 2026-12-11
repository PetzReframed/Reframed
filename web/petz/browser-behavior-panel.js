import {MUTATION_DEFAULTS} from './native-mutation-rates.js';
import {classicTabs,classicReframedMark} from '../shared/browser-classic-dialog-style.js';
import {NATIVE_BEHAVIOR_SPECIES,nativeBehaviorGoals,nativeAffinityGoal} from './native-behavior-options.js';
import {nativeAffinityRulesOf} from './native-affinity-rules.js';
import {BROWSER_CATS_EAT_MICE_CONTROL,BROWSER_CATS_EAT_FISH_CONTROL,BROWSER_NEGLECT_PUT_AWAY_CONTROL,BROWSER_NEGLECT_OFFLINE_CONTROL,BROWSER_GROW_WHILE_AWAY_CONTROL} from './browser-general-options-extension.js';
// Options > Behavior Options (port addition): the controls of the classic port panel made by
// browser-options-panels.js (its helpers are passed in). One tab for each kind of pet, with the tab row Cheat
// Options has (classicTabs). A tab lists the Goals a search can choose for that kind (native-behavior-options.js):
// a cleared box means that kind of pet no longer starts the goal by itself; a locked goal is ticked and greyed.
// Below them in the same list, each under a heading: Toyz and Rooms (the goals toys and rooms bring, listed whether
// or not they are loaded) and Started by the game (reactions the game starts; a cleared one is refused).
// Enable all and Disable all above a tab's list tick or untick that tab's unlocked goals in one change.
// The port's own pet rules (SWITCHES): one of a kind (Cats hunt and eat mice, the Catz tab) is a line of that tab's
// Goals list, where its label falls among the goals a pet chooses (they are in alphabetical order); Enable all and
// Disable all leave it as it is, since it is off to begin with and not a goal, which their description says. The
// rules for every kind are Extra Options, once below the tabs. A deployment hides or disables each by its key
// (behavior.control).
// Every line ends in a "?" that shows, under the line, what is known of it: for a goal the kinds of pet whose tab lists
// it and the facts of its row (native-behavior-options.js ABOUT), for a rule what it does, all in the player's words.
// A line only this port has (a row whose port flag is set: the Affinity Goals goals and rules, the switches) has the
// "(Reframed)" mark just before its "?" (classicReframedMark), which its box names as its description.
// A change applies at once (behavior.apply, one write at a time). Cancel restores the opening settings. The caption's X and
// Escape keep changes. The error line shows a write that failed until a later one succeeds.
// The window keeps one line on what unticking a goal does; the rest is in its Help page
// (web/content/help/behavior-options.md), which the Help button opens.
// behavior: {snapshot(), apply(value), flush(), control(key)}; a value is {off:{dogz:[ids],...}, switches:{name:
// boolean, or null for a switch this game does not have}}, and affinity when the game has Affinity Goals.
// Affinity Goals (port addition, petz/pets/affinity.md): a group on every tab, right after Goals, in a scrolling list
// of its own. Its first line is the tab's goal for two buddies (a goal like the others:
// unticked, its class id is in that tab's list); the rules of native-affinity-rules.js follow, under their headings. A
// rule between two kinds is one setting shown on both kinds' tabs, so ticking it on one ticks the other (Mixed looks,
// a rule of every pair, is one setting shown on all four); a rule that needs another (Mixed looks: any pair's litter
// rule) is greyed, keeping its tick, while that one is not in effect. The group has no Enable all and no
// Disable all, and is drawn only when the game's value has affinity ({dogz:[names],...,pairs:[names]}).
// The window opens 690 pixels tall at the classic 13-pixel line: the 1024 by 768 game view leaves 718 below the menu row
// and the overlay's margin, and this keeps a little of it free. A smaller room caps it at that room's height (the
// panel's maxHeight 100%, classicPortPanel), so the window never goes past the game view. Its text is a column in
// which only the two lists stretch: the Affinity Goals list up to six lines, the Goals list whatever is left (and the
// room a taller window adds, browser-window-resize.js). When the window is short of height (a phone, or a "?" box of
// Extra Options opened), both lists give up height, down to four lines each, before the text
// scrolls, and the Cancel and Help row then stays at the bottom. A list's "?" boxes are in the list, so they scroll with
// it. The heights count the window's own lines: 13 pixels in the classic window, 22 on a phone
// (browser-mobile-layout.js), whose lines and rows are taller; a browser without the line unit keeps the pixel heights.
const WINDOW_HEIGHT=690,LIST_LEAST=76,AFFINITY_MOST=118;
const inLines=(style,property,pixels)=>{style[property]=pixels+'px';style[property]=`calc(${pixels}lh / 13)`;};
// The switches: [name, its deployment key, its label, the tab whose Goals list has it (null: Extra Options), whether
// only the port has it]. Every switch is the port's own.
const SWITCHES=Object.freeze([['catsEatMice',BROWSER_CATS_EAT_MICE_CONTROL,'general.catsEatMice','catz',true],['catsEatFish',BROWSER_CATS_EAT_FISH_CONTROL,'general.catsEatFish','catz',true],['neglectPutAway',BROWSER_NEGLECT_PUT_AWAY_CONTROL,'general.neglectPutAway',null,true],['neglectOffline',BROWSER_NEGLECT_OFFLINE_CONTROL,'general.neglectOffline',null,true],['growWhileAway',BROWSER_GROW_WHILE_AWAY_CONTROL,'general.growWhileAway',null,true]].map(Object.freeze));
export async function buildBrowserBehaviorPanel(p,{node,behavior,isActive,i18n,close}){
 const {t}=i18n;let initial=null,edited=false,cancel=false;
 const mutationInputs=new Map();
 const goals={},switches={},locked=new Set();
 // Affinity Goals: friends[species] {id, box}, the tab's goal; rules name -> [{species, rule, box}], one entry a tab.
 const friends={},rules=new Map();
 const affinityValue=()=>{const value={...Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[]])),pairs:[]};for(const [name,entries] of rules){if(entries[0].rule.kinds){if(entries[0].box.checked)value.pairs.push(name);}else for(const entry of entries)if(entry.box.checked)value[entry.species].push(name);}return value;};
 const mutationValues=()=>Object.fromEntries([...mutationInputs].map(([key,input])=>[key,Number(input.dataset.rate)]));
 const values=()=>({...(initial.mutations?{mutations:mutationValues()}:{}),off:Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[...[...goals[species]].filter(([,box])=>!box.checked).map(([id])=>id),...(friends[species]&&!friends[species].box.checked?[friends[species].id]:[])]])),switches:{...initial.switches,...Object.fromEntries(Object.entries(switches).map(([name,box])=>[name,box.checked]))},...(rules.size?{affinity:affinityValue()}:{})});
 // A rule's tick reaches its other tab, and the rules that need it are greyed or not, before the change is sent.
 const entryOf=(species,name)=>rules.get(name).find(entry=>entry.species===species);
 const ticked=other=>other!==undefined&&other.box.checked&&needed(other);
 const needed=entry=>{const needs=entry.rule.needs;return needs===null||(Array.isArray(needs)?needs.some(name=>ticked(rules.get(name)?.[0])):ticked(entryOf(entry.species,needs)));}; //a list: any one, on its own tabs
 const sync=box=>{const name=box.dataset?.behaviorAffinityRule;if(!name)return;const entries=rules.get(name);if(entries[0].rule.kinds)for(const entry of entries)entry.box.checked=box.checked;for(const list of rules.values())for(const entry of list)if(entry.rule.needs)entry.box.disabled=!needed(entry);};
 const changed=box=>{if(!isActive()||box.disabled||p.closing||!initial)return;edited=true;sync(box);void behavior.apply(values()).then(()=>{if(isActive())p.error.textContent='';},error=>{if(isActive())p.error.textContent=String(error.message??error);});};
 // Enable all / Disable all: the goal boxes of one tab, sent as one change: that tab's unlocked goals. They touch no
 // switch, another tab, Affinity Goals or Extra Options, and their description (the title, which assistive technology
 // reads) says so. targets(): the boxes.
 const bulk=[];
 function setAll(parent,label,on,targets){const b=node('button',label);b.type='button';b.className='nd-push';b.disabled=true;b.dataset.behaviorAll=on?'on':'off';b.title=t(on?'behavior.enableAll.about':'behavior.disableAll.about',{mark:t('dialog.reframed')});Object.assign(b.style,{height:'23px',minWidth:'75px',padding:'0 8px'});parent.appendChild(b);bulk.push(b);p.controls.push({element:b,allowed:()=>initial!==null});
  b.addEventListener('click',()=>{if(!isActive()||b.disabled||p.closing||!initial)return;for(const box of targets())box.checked=on;changed(b);});}
 const pair=(group,targets)=>{const all=node('div');Object.assign(all.style,{display:'flex',gap:'6px',margin:'2px 0 6px'});group.appendChild(all);setAll(all,t('behavior.enableAll'),true,targets);setAll(all,t('behavior.disableAll'),false,targets);};
 // A line: its box and label, and for a line only the port has (port) the "(Reframed)" mark, which the box names as its
 // description; the line's "?" (info) follows.
 let marks=0;
 function check(parent,label,port=false){const row=node('label'),box=node('input'),text=node('span',label);box.type='checkbox';box.style.font='inherit';box.disabled=true;box.setAttribute('aria-label',label);Object.assign(row.style,{display:'flex',alignItems:'center',gap:'4px',margin:'4px 0'});row.appendChild(box);row.appendChild(text);
  if(port){const mark=classicReframedMark(node,t('dialog.reframed'),'behavior-reframed-'+(++marks));row.appendChild(mark);row.dataset.reframed='true';box.setAttribute('aria-describedby',mark.id);}
  parent.appendChild(row);box.addEventListener('change',()=>changed(box));return{row,box,text};}
 // The "?" at the end of a line: a small push button that shows or hides a box of text under the line, in the
 // ToolTip colours the port's other notes have (Local Files' and Mods' banners). It is a button inside the line's
 // label, so pressing it, by mouse, touch, Enter or Space, does not change the line's box, and it works while the boxes
 // are disabled. name: the line's text.
 let notes=0;
 function info(row,parent,name,lines){
  const b=node('button','?'),box=node('div'),id='behavior-info-'+(++notes);b.type='button';b.className='nd-push';b.dataset.behaviorInfo='true';
  b.setAttribute('aria-label',t('behavior.infoButton',{name}));b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',id);Object.assign(b.style,{flex:'none',width:'17px',height:'15px',minWidth:'0',marginLeft:row.dataset.reframed==='true'?'0':'auto',padding:'0',lineHeight:'13px'}); //a mark before it takes the free space
  box.id=id;box.dataset.behaviorAbout='true';box.hidden=true;Object.assign(box.style,{display:'none',margin:'0 0 4px 21px',padding:'2px 4px',background:'#ffffe1',border:'1px solid #000'});for(const line of lines)box.appendChild(node('div',line));
  b.addEventListener('click',event=>{event.preventDefault();const open=box.hidden;box.hidden=!open;box.style.display=open?'block':'none';b.setAttribute('aria-expanded',String(open));});
  row.appendChild(b);parent.appendChild(box);return box;
 }
 // A goal's lines: the kinds of pet whose tab lists it, then each fact of its row. A text may name the pets of the tab
 // it is shown on and their young ({pets} "dogs", {young} "puppies").
 const kind=species=>({pets:t('behavior.pets.'+species),young:t('behavior.young.'+species)});
 const kinds=keys=>t('behavior.info.kinds',{list:i18n.list(keys.map(key=>t('behavior.tab.'+key)))});
 const about=(goal,species)=>[kinds(goal.species),...goal.about.map(fact=>t('behavior.info.'+fact,kind(species)))];
 // A group box, 8 pixels below the one before it (in the column margins do not fold together, so each box keeps
 // its margin below only).
 const section=(parent,label)=>{const e=node('fieldset');e.style.margin='0 0 8px';e.appendChild(node('legend',label));parent.appendChild(e);return e;};
 const gate=key=>behavior.control?.(key)??{hidden:false,allowed:true};
 const note=p.body.appendChild(node('p',t('behavior.note')));
 const {tabs,panels,buttons,select}=classicTabs(node,p.body,{name:'behavior',label:t('behavior.kinds'),keys:[...NATIVE_BEHAVIOR_SPECIES,'mutations'],text:key=>t('behavior.tab.'+key)});
 // The column (above): the window's height, its text a column of parts that keep their height, and the shown tab a
 // column whose groups give the room to the two lists. classicTabs shows a tab as a block, so the shown one is made a
 // column again after each choice. The tab row's top margin goes: the note's margin below it is the gap, as before.
 inLines(p.dialog.style,'height',WINDOW_HEIGHT);Object.assign(p.body.style,{display:'flex',flexDirection:'column'});
 tabs.style.flexWrap='wrap';
 note.style.flex='none';Object.assign(tabs.style,{flex:'none',marginTop:'0'});Object.assign(p.error.style,{flex:'none',margin:'0'});
 const column=()=>{
  note.hidden=below.hidden=!panels.mutations.hidden;
  for(const key of NATIVE_BEHAVIOR_SPECIES)if(!panels[key].hidden)panels[key].style.display='flex';
 };
 for(const key of NATIVE_BEHAVIOR_SPECIES)Object.assign(panels[key].style,{flexDirection:'column',flex:'1 1 0'});
 for(const button of Object.values(buttons))for(const type of ['click','keydown'])button.addEventListener(type,column);
 // A list that stretches, down to four lines (its "?" boxes in it).
 const stretch=(group,list)=>{Object.assign(group.style,{display:'flex',flexDirection:'column',flex:'1 1 0'});Object.assign(list.style,{flex:'1 1 0',overflowY:'auto'});inLines(list.style,'minHeight',LIST_LEAST);};
 // A switch's line (SWITCHES) where it is drawn: its box, mark and "?"; tabSwitches, the lines in a tab's Goals list,
 // which wait for the game's value (show) to be ticked, or taken out when the game has no such switch.
 const rows=[],tabSwitches=[];
 function switchLine(parent,[name,key,label,,port],allowed){
  const {row,box}=check(parent,t(label),port),about=info(row,parent,t(label),[t('behavior.info.'+name)]);box.dataset.behaviorSwitch=name;switches[name]=box;rows.push([box,allowed]);p.controls.push({element:box,allowed:()=>initial!==null&&allowed});return{name,row,box,about};
 }
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const group=section(panels[species],t('behavior.goals')),list=node('div');pair(group,()=>[...goals[species].values()].filter(box=>!locked.has(box)));list.className='nd-scroll';list.dataset.behaviorList=species;list.dataset.windowGrow='true';stretch(group,list);group.appendChild(list);goals[species]=new Map(); //a taller window gives the list its room (browser-window-resize.js)
  // The list has three parts (native-behavior-options.js): the goals a pet chooses, then under a heading of their
  // own the goals of toys and rooms, and the reactions the game starts itself (what unticking one does is in the
  // window's Help page, behavior-options.md, which its Help button opens). The tab's switches join the first part,
  // each before the first goal whose label comes after its own (the goals are in alphabetical order); one a
  // deployment hides has no line.
  const own=SWITCHES.filter(entry=>entry[3]===species&&!gate(entry[1]).hidden).map(entry=>({entry,label:t(entry[2])}));
  const flush=before=>{while(own.length&&(before===null||own[0].label.localeCompare(before,'en',{sensitivity:'base'})<0)){const {entry}=own.shift();tabSwitches.push(switchLine(list,entry,gate(entry[1]).allowed));}};
  own.sort((a,b)=>a.label.localeCompare(b.label,'en',{sensitivity:'base'}));
  let part='goals';
  for(const goal of nativeBehaviorGoals(species)){
   if(part==='goals')flush(goal.group==='goals'?goal.label:null);
   if(goal.group!==part){part=goal.group;const head=node('div',t('behavior.group.'+part));head.dataset.behaviorGroup=part;Object.assign(head.style,{fontWeight:'bold',margin:'10px 0 2px'});list.appendChild(head);}
   const {row,box,text}=check(list,goal.label,goal.port);box.dataset.behaviorGoal=String(goal.id);box.checked=true;goals[species].set(goal.id,box);row.title=goal.name;
   if(goal.locked){locked.add(box);row.dataset.behaviorLocked='true';text.className='nd-disabled';} //one line: why it is always on is in its "?"
   info(row,list,goal.label,about(goal,species));
   p.controls.push({element:box,allowed:()=>initial!==null&&!goal.locked});
  }
  flush(null);
 }
 // The port's own rules for every kind: Extra Options, once below the tabs, no buttons. A switch's box is made only
 // when the game has the switch and the deployment does not hide it, and the group only when it has a box.
 let extra=null;const below=node('div');below.style.flex='none';p.body.appendChild(below); //the place below the tabs, above the buttons
 // The game's value: Affinity Goals (after Goals on each tab), the switches of the tabs' lists ticked or taken out,
 // then Extra Options.
 const show=value=>{
  const group=section(panels.mutations,t('mutation.chances'));
  const rates=value.mutations??MUTATION_DEFAULTS;
  for(const [key,standard] of Object.entries(MUTATION_DEFAULTS)){
   const name=t('mutation.'+key),row=node('div'),label=node('label',name),input=node('input');
   Object.assign(row.style,{display:'flex',alignItems:'center',gap:'4px',margin:'4px 0'});
   input.id='mutation-rate-'+key;label.setAttribute('for',input.id);
   input.type='number';input.min='0';input.max='100';input.step='1';input.value=String(rates[key]);
   input.style.width='4em';mutationInputs.set(key,input);
   row.appendChild(label);row.appendChild(input);row.appendChild(node('span','%'));
   if(key==='heterochromia'){
    const mark=classicReframedMark(node,t('dialog.reframed'),'mutation-reframed');
    row.appendChild(mark);row.dataset.reframed='true';input.setAttribute('aria-describedby',mark.id);
   }
   group.appendChild(row);
   info(row,group,name,[t('mutation.info.'+key),t('mutation.default',{rate:standard})]);
   input.dataset.rate=input.value;
   input.addEventListener('change',()=>{
    const rate=Number(input.value);
    if(input.value===''||!Number.isInteger(rate)||rate<0||rate>100){input.value=input.dataset.rate;return;}
    input.dataset.rate=input.value;changed(input);
   });
   p.controls.push({element:input,allowed:()=>initial!==null});
  }
  const affinity=value.affinity;if(affinity&&typeof affinity==='object')for(const species of NATIVE_BEHAVIOR_SPECIES)showAffinity(species,value,affinity);
  for(const line of tabSwitches){if(typeof value.switches?.[line.name]==='boolean'){line.box.checked=value.switches[line.name];continue;}line.row.remove();line.about.remove();delete switches[line.name];}
  for(const entry of SWITCHES){
   const [name,key,,species]=entry;if(species!==null||typeof value.switches?.[name]!=='boolean')continue;const {hidden,allowed}=gate(key);if(hidden)continue;
   if(!extra){extra=section(below,t('behavior.extraOptions'));extra.dataset.behaviorReframed='all';extra.style.flex='none';}
   switchLine(extra,entry,allowed).box.checked=value.switches[name];
  }
 };
 // Affinity Goals on one tab: the group, its scrolling list, the tab's goal for two buddies, then its rules.
 // A rule of every pair (its kinds all four) says it is on every tab and needs a litter box, and says nothing of Pigz
 // and Bunnyz in particular.
 const affinityAbout=(rule,species)=>{const all=rule.kinds?.length===NATIVE_BEHAVIOR_SPECIES.length;return[t('behavior.affinity.info.'+rule.name,kind(species)),
  ...(Array.isArray(rule.needs)?[t('behavior.affinity.needsLitter')]:rule.needs?[t('behavior.affinity.needs',{name:t('behavior.affinity.rule.'+rule.needs)})]:[]),
  ...(all?[t('behavior.affinity.sharedAll')]:rule.kinds?[t('behavior.affinity.shared',{tab:t('behavior.tab.'+rule.kinds.find(kind=>kind!==species))})]:[]),
  ...(rule.name==='friendsFallOut'&&(species==='catz'||species==='bunnyz')?[t('behavior.affinity.info.friendsFallOutLimit')]:[]),
  ...(!all&&rule.kinds&&rule.kinds.some(kind=>kind==='pigz'||kind==='bunnyz')?[t('behavior.affinity.info.pigsBunniesSwitch')]:[])];};
 function showAffinity(species,value,affinity){
  const group=section(panels[species],t('behavior.affinityGoals')),list=node('div');group.dataset.behaviorAffinity=species;list.className='nd-scroll';list.dataset.behaviorAffinityList=species;stretch(group,list);group.appendChild(list);
  // Six lines at most: the list's own limit, and the group's (its legend line, 11 pixels of frame and the list).
  inLines(list.style,'maxHeight',AFFINITY_MOST);group.style.maxHeight=AFFINITY_MOST+24+'px';group.style.maxHeight=`calc(${AFFINITY_MOST+13}lh / 13 + 11px)`;
  const goal=nativeAffinityGoal(species);
  if(goal){const label=t('behavior.affinity.goal.'+goal.name),{row,box}=check(list,label,goal.port);box.dataset.behaviorAffinityGoal=String(goal.id);box.checked=!value.off[species].includes(goal.id);row.title=goal.name;
   info(row,list,label,[kinds([species]),...goal.about.map(fact=>t('behavior.affinity.info.'+fact,kind(species)))]);
   friends[species]={id:goal.id,box};p.controls.push({element:box,allowed:()=>initial!==null});}
  let part=null;
  for(const rule of nativeAffinityRulesOf(species)){
   if(rule.group!==part){part=rule.group;const head=node('div',t('behavior.affinity.group.'+part));head.dataset.behaviorAffinityGroup=part;Object.assign(head.style,{fontWeight:'bold',margin:'10px 0 2px'});list.appendChild(head);}
   const label=t('behavior.affinity.rule.'+rule.name),{row,box}=check(list,label,rule.port),entry={species,rule,box};box.dataset.behaviorAffinityRule=rule.name;box.checked=(rule.kinds?affinity.pairs:affinity[species])?.includes(rule.name)===true;row.title=rule.name;
   info(row,list,label,affinityAbout(rule,species));
   if(!rules.has(rule.name))rules.set(rule.name,[]);rules.get(rule.name).push(entry);p.controls.push({element:box,allowed:()=>initial!==null&&needed(entry)});
  }
 }
 const enable=on=>{for(const input of mutationInputs.values())input.disabled=!on;for(const boxes of Object.values(goals))for(const box of boxes.values())box.disabled=!on||locked.has(box);for(const [box,allowed] of rows)box.disabled=!on||!allowed;for(const b of bulk)b.disabled=!on;
  for(const {box} of Object.values(friends))box.disabled=!on;for(const list of rules.values())for(const entry of list)entry.box.disabled=!on||!needed(entry);};
 select(NATIVE_BEHAVIOR_SPECIES[0]);column();
 // The same queue carries previews and the rollback, including changes still crossing the worker boundary.
 p.dismiss=()=>{if(!isActive()||p.closing)return;cancel=true;return close();};
 p.beforeClose=()=>{
  enable(false);p.dialog.setAttribute('aria-busy','true');
  return cancel&&edited?behavior.apply(initial):behavior.flush();
 };
 p.closeFailed=()=>{cancel=false;enable(initial!==null);p.dialog.setAttribute('aria-busy','false');};
 try{const value=await behavior.snapshot();if(!isActive())return;
  // The Cancel and Help row (browser-options-panels.js footer, there once the window is made) keeps its height, 11
  // pixels below Extra Options as before, and stays at the window's bottom while its text scrolls, as the phone layout
  // keeps it (browser-mobile-layout.js); that changes nothing while the text fits.
  const bottom=[...p.body.children].find(e=>e.dataset?.windowFooter==='true');if(bottom)Object.assign(bottom.style,{flex:'none',marginTop:'3px',position:'sticky',bottom:'-10px',background:'#d4d0c8',zIndex:'1'});
  show(value);for(const species of NATIVE_BEHAVIOR_SPECIES)for(const [id,box] of goals[species])box.checked=!value.off[species].includes(id);initial=value;enable(true);}
 catch(error){if(isActive())p.error.textContent=String(error.message??error);}
}
