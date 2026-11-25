import {classicTabs} from '../shared/browser-classic-dialog-style.js';
import {NATIVE_BEHAVIOR_SPECIES,nativeBehaviorGoals} from './native-behavior-options.js';
import {BROWSER_CATS_EAT_MICE_CONTROL,BROWSER_NEGLECT_PUT_AWAY_CONTROL,BROWSER_NEGLECT_OFFLINE_CONTROL,BROWSER_GROW_WHILE_AWAY_CONTROL} from './browser-general-options-extension.js';
// Options > Behavior Options (port addition): the controls of the classic port panel made by
// browser-options-panels.js (its helpers are passed in). One tab for each kind of pet, with the tab row Cheat
// Options has (classicTabs). A tab lists the Goals a search can choose for that kind (native-behavior-options.js):
// a cleared box means that kind of pet no longer starts the goal by itself; a locked goal is ticked and greyed.
// Below them in the same list, each under a heading: Toyz and Rooms (the goals toys and rooms bring, listed whether
// or not they are loaded) and Started by the game (reactions the game starts; a cleared one is refused).
// Enable all and Disable all above a tab's list tick or untick that tab's unlocked goals in one change.
// A goal's Plans are information. The port's own pet rules: Goals Reframed on a tab (Cats hunt and eat mice on the
// Catz tab) with its own Enable all and Disable all, and Extra Options, the ones for every kind, once below the
// tabs; a deployment hides or disables each by its key (behavior.control).
// A change applies at once (behavior.apply); Cancel puts back what the window opened with; OK, X and Escape keep.
// The window keeps one line on what unticking a goal does; the rest is in its Help page
// (web/content/help/behavior-options.md), which the Help button opens.
// behavior: {snapshot(), apply(value), flush(), control(key)}; a value is {off:{dogz:[ids],...}, switches:{name:
// boolean, or null for a switch this game does not have}}.
const SWITCHES=Object.freeze([['catsEatMice',BROWSER_CATS_EAT_MICE_CONTROL,'general.catsEatMice','catz'],['neglectPutAway',BROWSER_NEGLECT_PUT_AWAY_CONTROL,'general.neglectPutAway',null],['neglectOffline',BROWSER_NEGLECT_OFFLINE_CONTROL,'general.neglectOffline',null],['growWhileAway',BROWSER_GROW_WHILE_AWAY_CONTROL,'general.growWhileAway',null]].map(Object.freeze));
export async function buildBrowserBehaviorPanel(p,{node,behavior,close,isActive,i18n}){
 const {t}=i18n;let initial=null,accepted=false;
 const goals={},switches={},locked=new Set();
 const values=()=>({off:Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[...goals[species]].filter(([,box])=>!box.checked).map(([id])=>id)])),switches:{...initial.switches,...Object.fromEntries(Object.entries(switches).map(([name,box])=>[name,box.checked]))}});
 const changed=box=>{if(!isActive()||box.disabled||p.closing||!initial)return;void behavior.apply(values()).catch(error=>{if(isActive())p.error.textContent=String(error.message??error);});};
 // Enable all / Disable all: the boxes of one group of one tab, sent as one change. The pair in
 // Goals sets that tab's unlocked goals; the pair in Goals Reframed sets that tab's port-added goals a deployment
 // lets the player change. Neither touches the other group, another tab or Extra Options. targets(): the boxes.
 const bulk=[];
 function setAll(parent,label,on,targets){const b=node('button',label);b.type='button';b.className='nd-push';b.disabled=true;b.dataset.behaviorAll=on?'on':'off';Object.assign(b.style,{height:'23px',minWidth:'75px',padding:'0 8px'});parent.appendChild(b);bulk.push(b);p.controls.push({element:b,allowed:()=>initial!==null});
  b.addEventListener('click',()=>{if(!isActive()||b.disabled||p.closing||!initial)return;for(const box of targets())box.checked=on;changed(b);});}
 const pair=(group,targets)=>{const all=node('div');Object.assign(all.style,{display:'flex',gap:'6px',margin:'2px 0 6px'});group.appendChild(all);setAll(all,t('behavior.enableAll'),true,targets);setAll(all,t('behavior.disableAll'),false,targets);};
 function check(parent,label){const row=node('label'),box=node('input'),text=node('span',label);box.type='checkbox';box.style.font='inherit';box.disabled=true;box.setAttribute('aria-label',label);Object.assign(row.style,{display:'flex',alignItems:'center',gap:'4px',margin:'4px 0'});row.appendChild(box);row.appendChild(text);parent.appendChild(row);box.addEventListener('change',()=>changed(box));return{row,box,text};}
 const small=(parent,text)=>{const e=node('div',text);e.className='nd-disabled';Object.assign(e.style,{margin:'0 0 4px 21px'});parent.appendChild(e);return e;};
 const section=(parent,label)=>{const e=node('fieldset');e.style.margin='8px 0';e.appendChild(node('legend',label));parent.appendChild(e);return e;};
 const gate=key=>behavior.control?.(key)??{hidden:false,allowed:true};
 p.body.appendChild(node('p',t('behavior.note')));
 const {panels,select}=classicTabs(node,p.body,{name:'behavior',label:t('behavior.kinds'),keys:NATIVE_BEHAVIOR_SPECIES,text:key=>t('behavior.tab.'+key)});
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const group=section(panels[species],t('behavior.goals')),list=node('div');pair(group,()=>[...goals[species].values()].filter(box=>!locked.has(box)));list.className='nd-scroll';list.dataset.behaviorList=species;list.dataset.windowGrow='true';Object.assign(list.style,{maxHeight:'300px',overflowY:'auto'});group.appendChild(list);goals[species]=new Map(); //a taller window gives the list its room (browser-window-resize.js)
  // The list has three parts (native-behavior-options.js): the goals a pet chooses, then under a heading of their
  // own the goals of toys and rooms, and the reactions the game starts itself (what unticking one does is in the
  // window's Help page, behavior-options.md, which its Help button opens).
  let part='goals';
  for(const goal of nativeBehaviorGoals(species)){
   if(goal.group!==part){part=goal.group;const head=node('div',t('behavior.group.'+part));head.dataset.behaviorGroup=part;Object.assign(head.style,{fontWeight:'bold',margin:'10px 0 2px'});list.appendChild(head);}
   const {row,box,text}=check(list,goal.label);box.dataset.behaviorGoal=String(goal.id);box.checked=true;goals[species].set(goal.id,box);row.title=goal.name;
   if(goal.locked){locked.add(box);row.dataset.behaviorLocked='true';text.className='nd-disabled';small(list,t('behavior.locked'));}
   if(goal.plans.length)small(list,t('behavior.plans',{list:goal.plans.join(', ')}));
   p.controls.push({element:box,allowed:()=>initial!==null&&!goal.locked});
  }
 }
 // The port's own rules. Goals Reframed: a tab's port-added goals (Cats hunt and eat mice on the Catz tab), with an
 // Enable all / Disable all pair of its own. Extra Options: the rules for every kind, once below the tabs, no
 // buttons. A switch's box is made only when the game has the switch and the deployment does not hide it; a group
 // box only when it has a box, so a tab without a port-added goal has no Goals Reframed.
 const reframed=new Map(),rows=[],below=node('div');p.body.appendChild(below); //the place below the tabs, above the buttons
 const show=value=>{
  for(const [name,key,label,species] of SWITCHES){
   if(typeof value.switches?.[name]!=='boolean')continue;const {hidden,allowed}=gate(key);if(hidden)continue;
   const parent=species?panels[species]:below;
   if(!reframed.has(parent)){const group=section(parent,t(species?'behavior.goalsReframed':'behavior.extraOptions')),own=[];group.dataset.behaviorReframed=species??'all';if(species)pair(group,()=>own.filter(([,usable])=>usable).map(([box])=>box));reframed.set(parent,{group,own});}
   const {box}=check(reframed.get(parent).group,t(label));box.dataset.behaviorSwitch=name;box.checked=value.switches[name];switches[name]=box;rows.push([box,allowed]);reframed.get(parent).own.push([box,allowed]);p.controls.push({element:box,allowed:()=>initial!==null&&allowed});
  }
 };
 const enable=on=>{for(const boxes of Object.values(goals))for(const box of boxes.values())box.disabled=!on||locked.has(box);for(const [box,allowed] of rows)box.disabled=!on||!allowed;for(const b of bulk)b.disabled=!on;};
 select(NATIVE_BEHAVIOR_SPECIES[0]);
 p.beforeClose=async()=>{enable(false);await behavior.flush();if(initial)await behavior.apply(accepted?values():initial);};
 p.closeFailed=()=>{accepted=false;enable(initial!==null);};
 p.dismiss=()=>close();p.keep=()=>{if(!p.closing)accepted=true;return close();};
 try{const value=await behavior.snapshot();if(!isActive())return;show(value);for(const species of NATIVE_BEHAVIOR_SPECIES)for(const [id,box] of goals[species])box.checked=!value.off[species].includes(id);initial=value;enable(true);}
 catch(error){if(isActive())p.error.textContent=String(error.message??error);}
}
