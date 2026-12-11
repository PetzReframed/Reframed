// Options > Behavior Options (port addition): the window. Four tabs with the tab row Cheat Options has, one list
// of Goals a tab, locked goals ticked and greyed, the switches that were General Options' (Cats hunt and eat mice in the
// Catz list, Extra Options below the tabs), the "(Reframed)" mark of the port's own lines, a change applied at once, no
// OK, Cancel restoring changes, X and Escape keeping them, and the "?" of every line.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {createBrowserBehaviorSettings} from '../../web/petz/browser-behavior-options.js';
import {nativeBehaviorGoals,nativeBehaviorVeto,NATIVE_BEHAVIOR_SPECIES} from '../../web/petz/native-behavior-options.js';
import {createBrowserCatsEatFishSetting,BROWSER_CATS_EAT_FISH_CONTROL,BROWSER_CATS_EAT_FISH_KEY,createBrowserCatsEatMiceSetting,createBrowserNeglectPutAwaySetting,createBrowserNeglectOfflineSetting,createBrowserGrowWhileAwaySetting,BROWSER_CATS_EAT_MICE_CONTROL,BROWSER_NEGLECT_PUT_AWAY_CONTROL,BROWSER_NEGLECT_OFFLINE_CONTROL,BROWSER_GROW_WHILE_AWAY_CONTROL,BROWSER_CATS_EAT_MICE_KEY} from '../../web/petz/browser-general-options-extension.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');return{doc,container:doc.root};
}
// The game's side as browser-native-application.js gives it: the stored choice and the four switch services.
function fixture({uiConfiguration={},without=[],help=null,fish=false}={}){
 const f=dom(),values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))},policy=createUiAvailability(uiConfiguration);
 const settings=createBrowserBehaviorSettings({storage}),services={catsEatMice:createBrowserCatsEatMiceSetting({storage}),neglectPutAway:createBrowserNeglectPutAwaySetting({storage}),neglectOffline:createBrowserNeglectOfflineSetting({storage}),growWhileAway:createBrowserGrowWhileAwaySetting({storage})};
 if(fish)services.catsEatFish=createBrowserCatsEatFishSetting({storage});
 for(const name of without)services[name]=null;
 const snapshot=()=>({...settings.snapshot(),mutations:settings.mutations(),switches:Object.fromEntries(Object.entries(services).map(([name,service])=>[name,service?service.enabled===true:null]))}),applied=[];
 const behavior={snapshot:async()=>snapshot(),apply:async value=>{applied.push(JSON.parse(JSON.stringify(value)));settings.apply(value);for(const [name,service] of Object.entries(services))if(service&&typeof value.switches?.[name]==='boolean')service.set(value.switches[name]);return snapshot();},control:key=>({hidden:policy.hidden(key),allowed:policy.allowed(key)})};
 const api=createBrowserOptionsPanels({container:f.container,behavior,help,onError:()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),dialog=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog');
 const every=()=>{const out=[];const visit=n=>{for(const c of n.children){out.push(c);visit(c);}};if(dialog())visit(dialog());return out;};
 const button=name=>every().find(e=>e.tag==='button'&&e.textContent===name),goal=(species,id)=>every().find(e=>e.dataset.behaviorList===species).children.map(row=>row.children[0]).find(box=>box?.dataset?.behaviorGoal===String(id));
 const flip=(box,checked)=>{box.checked=checked;box.fire('change');};
 return{...f,api,values,settings,services,behavior,applied,overlay,dialog,every,button,goal,flip,switchBox:name=>every().find(e=>e.dataset.behaviorSwitch===name),tab:key=>every().find(e=>e.dataset.behaviorTab===key),panel:key=>every().find(e=>e.dataset.behaviorPanel===key)};
}

test('four species tabs and Mutations with the shared tab row, Dogz first; one list of Goals a tab with a box for each goal of that kind',async()=>{
 const f=fixture();await f.api.open('behavior');
 assert.equal(f.overlay().dataset.browserOptions,'behavior');assert.equal(f.dialog().getAttribute('aria-label'),'Behavior Options');
 const tabs=f.every().filter(e=>e.getAttribute('role')==='tab');
 assert.deepEqual(tabs.map(t=>[t.textContent,t.dataset.behaviorTab,t.id,t.getAttribute('aria-controls'),t.className]),[['Dogz','dogz','behavior-tab-dogz','behavior-panel-dogz','nd-push'],['Catz','catz','behavior-tab-catz','behavior-panel-catz','nd-push'],['Pigz','pigz','behavior-tab-pigz','behavior-panel-pigz','nd-push'],['Bunnyz','bunnyz','behavior-tab-bunnyz','behavior-panel-bunnyz','nd-push'],['Mutations','mutations','behavior-tab-mutations','behavior-panel-mutations','nd-push']]);
 assert.equal(tabs[0].parentElement.getAttribute('role'),'tablist');
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(key=>[f.panel(key).hidden,f.tab(key).getAttribute('aria-selected')]),[[false,'true'],[true,'false'],[true,'false'],[true,'false']]);
 f.tab('catz').fire('click');assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(key=>f.panel(key).hidden),[true,false,true,true]);
 f.tab('catz').fire('keydown',{key:'ArrowRight'});assert.equal(f.panel('pigz').hidden,false);f.tab('pigz').fire('keydown',{key:'End'});assert.equal(f.panel('mutations').hidden,false);f.tab('mutations').fire('keydown',{key:'ArrowRight'});assert.equal(f.panel('dogz').hidden,false);
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const lists=f.every().filter(e=>e.dataset.behaviorList===species);assert.equal(lists.length,1,'one scrolling list a tab');assert.equal(lists[0].style.overflowY,'auto');
  assert.equal(lists[0].parentElement.tag,'fieldset');assert.equal(lists[0].parentElement.children[0].textContent,'Goals');
  const boxes=lists[0].children.filter(row=>row.tag==='label').map(row=>row.children[0]).filter(box=>box.dataset.behaviorGoal),rows=nativeBehaviorGoals(species); //the Catz list also has the line of a switch
  assert.deepEqual(boxes.map(box=>Number(box.dataset.behaviorGoal)),rows.map(goal=>goal.id));
  assert.deepEqual(boxes.map(box=>box.getAttribute('aria-label')),rows.map(goal=>goal.label));
  assert.ok(boxes.every(box=>box.type==='checkbox'&&box.checked===true),'everything is on to begin with');
 }
 // The readable name is shown; the class name is the row's tooltip; a goal's plans are shown nowhere, neither as boxes
 // nor as text (they are in docs/petz/pets/goals.md).
 const chase=f.goal('dogz',20015);assert.equal(chase.parentElement.children[1].textContent,'Chase Sprite');assert.equal(chase.parentElement.title,'GoalChaseSprite');
 assert.ok(!f.every().some(e=>/^Plans: /.test(e.textContent)),'no Plans line, in a list or in a "?" box');
 assert.equal(f.every().filter(e=>e.tag==='input'&&e.dataset.behaviorGoal).length,84+83+87+75);assert.equal(f.every().filter(e=>e.type==='checkbox').length,84+83+87+75+4,'the goal boxes and the four Reframed switches are the only boxes');
 f.api.dispose();
});
// The goals of toys and rooms and the reactions the game starts are listed too.
test('each list goes on, under a heading of their own, with the goals of toys and rooms and with the reactions the game starts; they are boxes like the rest',async()=>{
 const f=fixture();await f.api.open('behavior');
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const list=f.every().find(e=>e.dataset.behaviorList===species),heads=list.children.filter(e=>e.dataset.behaviorGroup),rows=nativeBehaviorGoals(species);
  assert.deepEqual(heads.map(e=>[e.dataset.behaviorGroup,e.tag,e.textContent,e.style.fontWeight]),[['toyz','div','Toyz And Rooms','bold'],['started','div','Started By The Game','bold']],species);
  // Each heading stands right before its first row; the rows before the first heading are the goals a pet chooses.
  const labels=list.children.filter(e=>e.tag==='label'),at=e=>list.children.indexOf(e),first=group=>labels.find(row=>row.children[0].dataset.behaviorGoal===String(rows.find(goal=>goal.group===group).id));
  // What unticking a reaction does is in the window's Help page (web/content/help/behavior-options.md).
  assert.equal(at(first('toyz')),at(heads[0])+1);assert.equal(at(first('started')),at(heads[1])+1);
  assert.ok(at(heads[0])>at(f.goal(species,rows.filter(goal=>goal.group==='goals').at(-1).id).parentElement));
  for(const goal of rows.filter(goal=>goal.group!=='goals')){const box=f.goal(species,goal.id);assert.equal(box.checked,true);assert.equal(box.disabled,false,goal.name);assert.equal(box.parentElement.children[1].textContent,goal.label);assert.equal(box.parentElement.title,goal.name);}
 }
 // A room's goal is there with no room loaded; the Back Yard's is on the dog-kind tabs only.
 assert.equal(f.goal('catz',20114).parentElement.children[1].textContent,'Family Room: Watch Fire');assert.equal(f.goal('catz',20114).parentElement.title,'familyRoom_watchFire');
 assert.ok(f.goal('dogz',20113)&&f.goal('pigz',20113));assert.equal(f.goal('catz',20113),undefined);assert.equal(f.goal('bunnyz',20113),undefined);
 // Cleared like any goal: applied at once, kept when the window closes, and each tab its own.
 f.flip(f.goal('catz',20114),false);f.flip(f.goal('dogz',20069),false);f.flip(f.goal('bunnyz',20047),false);await settle();
 assert.deepEqual(f.settings.snapshot().off,{dogz:[20069],catz:[20114],pigz:[],bunnyz:[20047]});assert.deepEqual([...nativeBehaviorVeto(f.settings.snapshot().off).dogz],[20069]);
 f.overlay().fire('keydown',{key:'Escape'});await settle();await f.api.open('behavior');
 assert.deepEqual([f.goal('catz',20114).checked,f.goal('dogz',20069).checked,f.goal('bunnyz',20047).checked,f.goal('dogz',20114).checked,f.goal('catz',20069).checked],[false,false,false,true,true]);f.api.dispose();
});
test('locked goals are ticked, greyed, one line each with the reason in their "?", and cannot be unticked',async()=>{
 const f=fixture();await f.api.open('behavior');
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const locked=nativeBehaviorGoals(species).filter(goal=>goal.locked);assert.equal(locked.length,8);
  for(const goal of locked){const box=f.goal(species,goal.id),row=box.parentElement,list=row.parentElement,shown=list.children[list.children.indexOf(row)+1];assert.equal(box.checked,true);assert.equal(box.disabled,true,goal.name);assert.equal(row.dataset.behaviorLocked,'true');assert.equal(row.children[1].className,'nd-disabled');
   // No second line under it: the next thing in the list is the line's own "?" box, which says why it is always on.
   assert.equal(shown.id,row.children.at(-1).getAttribute('aria-controls'),goal.name);assert.equal(shown.children.at(-1).textContent,say('behavior.info.'+goal.about.at(-1),species),goal.name);assert.match(shown.children.at(-1).textContent,/so (it|this) can't be turned off\./,goal.name);}
  assert.equal(f.every().filter(e=>e.parentElement?.dataset?.behaviorList===species&&e.tag==='div'&&!e.dataset.behaviorAbout&&!e.dataset.behaviorGroup).length,0,'only lines, headings and "?" boxes in the list');
  assert.equal(nativeBehaviorGoals(species).filter(goal=>!goal.locked).every(goal=>f.goal(species,goal.id).disabled===false),true);
 }
 // A change event forced on a locked box changes nothing.
 const idle=f.goal('catz',20045);idle.checked=false;idle.fire('change');await settle();assert.deepEqual(f.applied,[]);assert.deepEqual(f.settings.snapshot().off.catz,[]);
 f.api.dispose();
});
test('a cleared box applies at once and is the game\'s veto; Escape keeps it and the window opens with it again',async()=>{
 const f=fixture();await f.api.open('behavior');
 f.flip(f.goal('catz',20015),false);await settle();
 assert.deepEqual(f.settings.snapshot().off,{dogz:[],catz:[20015],pigz:[],bunnyz:[]},'while the window is open');assert.deepEqual([...nativeBehaviorVeto(f.settings.snapshot().off).catz],[20015]);
 assert.equal(f.goal('dogz',20015).checked,true,'the same goal on another tab is its own box');
 f.flip(f.goal('pigz',20110),false);await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);
 assert.deepEqual(f.settings.snapshot().off,{dogz:[],catz:[20015],pigz:[20110],bunnyz:[]});
 await f.api.open('behavior');assert.equal(f.goal('catz',20015).checked,false);assert.equal(f.goal('pigz',20110).checked,false);assert.equal(f.goal('catz',20081).checked,true);
 f.flip(f.goal('catz',20015),true);await settle();assert.deepEqual(f.settings.snapshot().off.catz,[],'ticked again: on again at once');f.api.dispose();
});
test('Cancel restores opening settings while the caption X, Escape and another window keep edits',async()=>{
 const f=fixture();f.settings.apply({off:{dogz:[20081]}});f.services.neglectOffline.set(true);
 await f.api.open('behavior');assert.deepEqual([f.button('OK'),f.button('Close'),f.button('Cancel')?.className],[undefined,undefined,'nd-push']);
 f.flip(f.goal('dogz',20081),true);f.flip(f.goal('dogz',20015),false);f.flip(f.switchBox('neglectOffline'),false);f.flip(f.switchBox('catsEatMice'),true);await settle();
 assert.deepEqual(f.settings.snapshot().off.dogz,[20015]);assert.equal(f.services.neglectOffline.enabled,false);assert.equal(f.services.catsEatMice.enabled,true);
 f.button('Cancel').fire('click');await settle();assert.equal(f.overlay(),undefined);
 assert.deepEqual(f.settings.snapshot().off,{dogz:[20081],catz:[],pigz:[],bunnyz:[]});assert.equal(f.services.neglectOffline.enabled,true);assert.equal(f.services.catsEatMice.enabled,false);
 await f.api.open('behavior');f.flip(f.goal('bunnyz',20013),false);await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.deepEqual(f.settings.snapshot().off.bunnyz,[20013],'Escape keeps');
 await f.api.open('behavior');f.flip(f.goal('bunnyz',20098),false);f.flip(f.switchBox('growWhileAway'),true);await settle();f.every().find(e=>e.className==='nd-close').fire('click');await settle();assert.equal(f.overlay(),undefined);
 assert.deepEqual(f.settings.snapshot().off.bunnyz,[20013,20098],'the caption X keeps');assert.equal(f.services.growWhileAway.enabled,true);
 await f.api.open('behavior');f.flip(f.goal('dogz',20015),false);await f.api.open('behavior');assert.deepEqual(f.settings.snapshot().off.dogz,[20015,20081],'another window opened over it keeps too');assert.equal(f.goal('dogz',20081).checked,false);f.api.dispose();
});
// A goal list ticked and unticked quickly, through the worker: one write at a time, and the game ends in the last state.
test('quick changes while a write is under way end in the last state, with one write more; Escape waits for them',async()=>{
 const f=fixture(),apply=f.behavior.apply,pending=[];f.behavior.apply=value=>new Promise(resolve=>pending.push(()=>resolve(apply(value))));
 await f.api.open('behavior');const chase=f.goal('catz',20015),inside=name=>{const out=[];const visit=n=>{for(const c of n.children){out.push(c);visit(c);}};visit(f.panel('catz'));return out.find(e=>e.tag==='button'&&e.textContent===name);};
 f.flip(chase,false);await settle();assert.equal(pending.length,1);
 for(let i=0;i<5;i++){inside('Disable All').fire('click');inside('Enable All').fire('click');f.flip(chase,i%2===0);}
 await settle();assert.equal(pending.length,1,'the later changes wait');pending.shift()();await settle();assert.equal(pending.length,1,'then one write');
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.ok(f.overlay(),'Escape waits for the write under way');assert.equal(chase.disabled,true);
 pending.shift()();await settle();assert.equal(f.overlay(),undefined);assert.equal(pending.length,0,'nothing is put back');
 assert.deepEqual(f.settings.snapshot().off.catz,[],'the last state: everything enabled, Chase Sprite ticked');assert.equal(f.applied.length,2);f.api.dispose();
});
test('Cancel queues the opening settings behind an in-flight preview and allows retry if restoring fails',async()=>{
 const f=fixture(),apply=f.behavior.apply,pending=[];
 f.behavior.apply=value=>new Promise((resolve,reject)=>pending.push({save:()=>resolve(apply(value)),reject}));
 await f.api.open('behavior');
 const box=f.goal('catz',20015);
 f.flip(box,false);await settle();
 f.flip(f.switchBox('growWhileAway'),true);
 f.button('Cancel').fire('click');await settle();
 assert.equal(pending.length,1);assert.equal(box.disabled,true);
 assert.equal(f.dialog().getAttribute('aria-busy'),'true');
 pending.shift().save();await settle();
 assert.deepEqual(f.settings.snapshot().off.catz,[20015]);
 pending.shift().reject(Error('Write failed'));await settle();
 assert.equal(f.every().find(e=>e.getAttribute('role')==='alert').textContent,'Write failed');
 assert.equal(box.disabled,false);assert.equal(f.dialog().getAttribute('aria-busy'),'false');
 f.button('Cancel').fire('click');await settle();pending.shift().save();await settle();
 assert.equal(f.overlay(),undefined);assert.deepEqual(f.settings.snapshot().off.catz,[]);
 assert.equal(f.services.growWhileAway.enabled,false);f.api.dispose();
});
// Enable all and Disable all, for the tab they are on.
test('Enable all and Disable all are on every tab; Disable all unticks that tab\'s unlocked goals in one change and leaves locked rows, other tabs and Reframed alone; Enable all restores; closing keeps',async()=>{
 const f=fixture();f.settings.apply({off:{dogz:[20081]}});f.services.neglectOffline.set(true);await f.api.open('behavior');
 const inside=(key,name)=>{const out=[];const visit=n=>{for(const c of n.children){out.push(c);visit(c);}};visit(f.panel(key));return out.find(e=>e.tag==='button'&&e.textContent===name);};
 const boxes=key=>nativeBehaviorGoals(key).map(goal=>[goal,f.goal(key,goal.id)]),clearable=key=>nativeBehaviorGoals(key).filter(goal=>!goal.locked).map(goal=>goal.id).sort((a,b)=>a-b);
 for(const key of NATIVE_BEHAVIOR_SPECIES){
  const on=inside(key,'Enable All'),off=inside(key,'Disable All');assert.ok(on&&off,key);assert.deepEqual([on.className,off.className,on.disabled,off.disabled,on.dataset.behaviorAll,off.dataset.behaviorAll],['nd-push','nd-push',false,false,'on','off']);
  // In the Goals box, in a row of their own above the list: no group box of their own.
  const row=on.parentElement,group=row.parentElement;assert.equal(off.parentElement,row);assert.equal(row.tag,'div');assert.equal(group.tag,'fieldset');assert.equal(group.children[0].textContent,'Goals');
  assert.ok(group.children.indexOf(row)<group.children.indexOf(group.children.find(c=>c.dataset.behaviorList===key)));
 }
 assert.equal(f.every().filter(e=>e.tag==='fieldset').length,6,'four Goals boxes, Mutation Chances and Extra Options');
 const before=f.applied.length;inside('catz','Disable All').fire('click');await settle();
 assert.equal(f.applied.length,before+1,'one change, not one a box');
 assert.deepEqual(f.settings.snapshot().off,{dogz:[20081],catz:clearable('catz'),pigz:[],bunnyz:[]});assert.equal(clearable('catz').length,75,'the toy, room and game-started rows are in the list, so the pair sets them too');
 for(const [goal,box] of boxes('catz'))assert.equal(box.checked,goal.locked,goal.name);
 for(const [goal,box] of boxes('catz'))if(goal.locked)assert.equal(box.disabled,true);
 for(const key of ['pigz','bunnyz'])assert.ok(boxes(key).every(([,box])=>box.checked===true),key);assert.equal(f.goal('dogz',20081).checked,false);assert.equal(f.goal('dogz',20015).checked,true);
 assert.equal(f.services.neglectOffline.enabled,true);assert.equal(f.services.catsEatMice.enabled,false);assert.equal(f.switchBox('neglectOffline').checked,true);assert.equal(f.switchBox('catsEatMice').checked,false);
 assert.deepEqual(f.applied.at(-1).switches,{catsEatMice:false,neglectPutAway:false,neglectOffline:true,growWhileAway:false});
 // A single box still works after it, and Enable all restores the tab in one change.
 f.flip(f.goal('catz',20015),true);await settle();assert.equal(f.settings.snapshot().off.catz.includes(20015),false);
 const mid=f.applied.length;inside('catz','Enable All').fire('click');await settle();assert.equal(f.applied.length,mid+1);
 assert.deepEqual(f.settings.snapshot().off,{dogz:[20081],catz:[],pigz:[],bunnyz:[]});assert.ok(boxes('catz').every(([,box])=>box.checked===true));
 // Enable all on a tab with a cleared goal ticks it; the other tabs stay.
 inside('pigz','Disable All').fire('click');inside('dogz','Enable All').fire('click');await settle();
 assert.deepEqual(f.settings.snapshot().off,{dogz:[],catz:[],pigz:clearable('pigz'),bunnyz:[]});assert.equal(clearable('pigz').length,79);
 // X and Escape keep: nothing is put back.
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.deepEqual(f.settings.snapshot().off,{dogz:[],catz:[],pigz:clearable('pigz'),bunnyz:[]});assert.equal(f.services.neglectOffline.enabled,true);
 await f.api.open('behavior');inside('bunnyz','Disable All').fire('click');await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.deepEqual(f.settings.snapshot().off.bunnyz,clearable('bunnyz'));
 await f.api.open('behavior');assert.ok(boxes('bunnyz').every(([goal,box])=>box.checked===goal.locked));inside('bunnyz','Enable All').fire('click');await settle();f.every().find(e=>e.className==='nd-close').fire('click');await settle();assert.deepEqual(f.settings.snapshot().off.bunnyz,[]);
 // Before the choices have arrived the buttons do nothing.
 const g=dom(),pending=createBrowserOptionsPanels({container:g.container,behavior:{snapshot:()=>new Promise(()=>{}),apply:async()=>assert.fail('no write before the read'),control:()=>({hidden:false,allowed:true})},onError:()=>{}});
 void pending.open('behavior');await settle();const all=[];const visit=n=>{for(const c of n.children){all.push(c);visit(c);}};visit(g.container);
 const early=all.filter(e=>e.dataset.behaviorAll);assert.equal(early.length,8);assert.ok(early.every(b=>b.disabled===true));early[1].fire('click');await settle();assert.ok(all.filter(e=>e.dataset.behaviorGoal).every(box=>box.checked===true));
});
// The port's own rule for one kind, Cats hunt and eat mice, is a line of the Catz tab's Goals list, where its label
// falls among the goals a pet chooses; the group below the tabs is "Extra Options" and has no buttons.
test('Cats hunt and eat mice is a line of the Catz Goals list, in alphabetical order, marked (Reframed); Enable all and Disable all leave it as it is and say so; Extra Options has no buttons',async()=>{
 const f=fixture();f.services.neglectPutAway.set(true);await f.api.open('behavior');
 const under=node=>{const out=[];const visit=n=>{for(const c of n.children){out.push(c);visit(c);}};visit(node);return out;},buttons=node=>under(node).filter(e=>e.tag==='button'&&!e.dataset.behaviorInfo).map(e=>e.textContent); //the buttons but each line's "?"
 const goalsBox=key=>f.every().find(e=>e.dataset.behaviorList===key).parentElement,press=(node,name)=>under(node).find(e=>e.tag==='button'&&e.textContent===name).fire('click');
 // One Goals box on every tab (a tab's switch is a line of its list), Extra Options below the tabs.
 assert.deepEqual(f.every().filter(e=>e.dataset.behaviorReframed).map(g=>[g.dataset.behaviorReframed,g.children[0].textContent]),[['all','Extra Options']]);
 for(const key of NATIVE_BEHAVIOR_SPECIES){assert.equal(under(f.panel(key)).filter(e=>e.tag==='fieldset').length,1,key+': the Goals box only');assert.deepEqual(buttons(f.panel(key)),['Enable All','Disable All'],key);}
 assert.deepEqual(buttons(f.every().find(e=>e.dataset.behaviorReframed==='all')),[],'Extra Options has no buttons');
 // In the Catz list, among the goals a pet chooses: after the last goal whose label comes before its own, before the first after it.
 const list=f.every().find(e=>e.dataset.behaviorList==='catz'),cats=f.switchBox('catsEatMice'),row=cats.parentElement,lines=list.children.filter(e=>e.tag==='label');
 assert.equal(row.parentElement,list);assert.equal(row.children[1].textContent,'Cats Hunt And Eat Mice');
 const at=lines.indexOf(row),label=e=>e.children[1].textContent,cmp=(a,b)=>a.localeCompare(b,'en',{sensitivity:'base'});
 assert.ok(cmp(label(lines[at-1]),'Cats Hunt And Eat Mice')<0&&cmp(label(lines[at+1]),'Cats Hunt And Eat Mice')>0,[label(lines[at-1]),label(lines[at+1])].join(' / '));
 assert.ok(list.children.indexOf(row)<list.children.indexOf(list.children.find(e=>e.dataset.behaviorGroup==='toyz')),'before the goals of toys and rooms');
 assert.equal(list.children[list.children.indexOf(row)+1].id,row.children.at(-1).getAttribute('aria-controls'),'its "?" box follows it in the list');
 for(const key of ['dogz','pigz','bunnyz'])assert.equal(under(f.panel(key)).some(e=>e.dataset?.behaviorSwitch),false,key+': no switch line');
 // The pair says what it leaves alone, in its description.
 const enable=under(goalsBox('catz')).find(e=>e.dataset.behaviorAll==='on'),disable=under(goalsBox('catz')).find(e=>e.dataset.behaviorAll==='off');
 assert.deepEqual([enable.title,disable.title],['Ticks every goal on this tab that can be turned off. Lines marked (Reframed) keep their tick.','Unticks every goal on this tab that can be turned off. Lines marked (Reframed) keep their tick.']);
 // Enable all and Disable all set the goals only, both ways, in one change each; the line keeps its tick.
 let before=f.applied.length;press(goalsBox('catz'),'Disable All');await settle();assert.equal(f.applied.length,before+1);assert.equal(f.settings.snapshot().off.catz.length,75);assert.equal(f.services.catsEatMice.enabled,false);assert.equal(cats.checked,false);
 f.flip(cats,true);await settle();assert.equal(f.services.catsEatMice.enabled,true);assert.equal(f.settings.snapshot().off.catz.length,75,'the cleared goals stay cleared');
 press(goalsBox('catz'),'Disable All');await settle();assert.equal(f.services.catsEatMice.enabled,true,'Disable all leaves it ticked');assert.equal(cats.checked,true);
 before=f.applied.length;press(goalsBox('catz'),'Enable All');await settle();assert.equal(f.applied.length,before+1);assert.deepEqual(f.settings.snapshot().off.catz,[]);assert.equal(f.services.catsEatMice.enabled,true);
 f.flip(cats,false);await settle();press(goalsBox('catz'),'Enable All');await settle();assert.equal(f.services.catsEatMice.enabled,false,'Enable all does not tick it');assert.equal(cats.checked,false);
 assert.deepEqual([f.services.neglectPutAway.enabled,f.services.neglectOffline.enabled,f.services.growWhileAway.enabled],[true,false,false],'Extra Options is not touched');
 // Escape keeps the switch, and the window opens with it again.
 f.flip(cats,true);press(goalsBox('catz'),'Disable All');await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);
 assert.equal(f.services.catsEatMice.enabled,true);assert.equal(f.settings.snapshot().off.catz.length,75);assert.equal(f.services.neglectPutAway.enabled,true);
 await f.api.open('behavior');assert.equal(f.switchBox('catsEatMice').checked,true);f.flip(f.switchBox('catsEatMice'),false);await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.services.catsEatMice.enabled,false,'Escape keeps');f.api.dispose();
 // A deployment that disables the switch: the line is greyed and the pair still leaves it. One that hides it: no line.
 const locked=fixture({uiConfiguration:{disabled:[BROWSER_CATS_EAT_MICE_CONTROL]}});await locked.api.open('behavior');
 assert.equal(locked.switchBox('catsEatMice').disabled,true);under(locked.every().find(e=>e.dataset.behaviorList==='catz').parentElement).find(e=>e.tag==='button'&&e.textContent==='Enable All').fire('click');await settle();
 assert.equal(locked.services.catsEatMice.enabled,false);assert.equal(locked.switchBox('catsEatMice').checked,false);locked.api.dispose();
 const hidden=fixture({uiConfiguration:{hidden:[BROWSER_CATS_EAT_MICE_CONTROL]}});await hidden.api.open('behavior');
 assert.equal(hidden.switchBox('catsEatMice'),undefined);assert.deepEqual(hidden.every().filter(e=>e.dataset.behaviorAll).length,8,'the four Goals pairs only');
 assert.equal(hidden.every().find(e=>e.dataset.behaviorReframed==='all').children[0].textContent,'Extra Options');hidden.api.dispose();
});
// The "(Reframed)" mark (dialog.reframed, classicReframedMark): on every line only this port has, decided by the rows'
// port flag (native-behavior-options.js, native-affinity-rules.js, the switches), and on no line of the game's own.
test('every line only the port has is marked (Reframed) just before its "?", small grey text the box names as its description; no goal of the game\'s own is marked',async()=>{
 const f=fixture();await f.api.open('behavior');
 const marks=f.every().filter(e=>e.dataset.reframed==='true'&&e.tag==='span'&&e.parentElement.tag==='label');
 assert.deepEqual(marks.map(mark=>mark.parentElement.children[0].dataset.behaviorSwitch).sort(),['catsEatMice','growWhileAway','neglectOffline','neglectPutAway'],'the four switch labels carry the mark');
 for(const mark of marks){
  const row=mark.parentElement,box=row.children[0],help=row.children.at(-1);
  // Text in a span, not a button: nothing to focus or press.
  assert.deepEqual([mark.textContent,mark.tag,mark.style.color,mark.style.fontSize,mark.style.lineHeight,mark.style.marginLeft,mark.getAttribute('role'),mark.listeners.size],['(Reframed)','span','#808080','10px','inherit','auto',undefined,0]);
  assert.equal(row.children.indexOf(mark),row.children.length-2,'just before the "?"');assert.equal(help.dataset.behaviorInfo,'true');assert.equal(help.style.marginLeft,'0');
  assert.equal(box.getAttribute('aria-describedby'),mark.id);assert.ok(mark.id);assert.equal(box.getAttribute('aria-label'),row.children[1].textContent,'the name stays the label');
 }
 assert.equal(new Set(marks.map(mark=>mark.id)).size,marks.length);
 for(const species of NATIVE_BEHAVIOR_SPECIES)for(const goal of nativeBehaviorGoals(species)){const row=f.goal(species,goal.id).parentElement;assert.equal(row.dataset.reframed,undefined,goal.name);assert.equal(row.children.some(e=>e.dataset?.reframed),false,goal.name);assert.equal(row.children.at(-1).style.marginLeft,'auto');}
 assert.ok(nativeBehaviorGoals('catz').every(goal=>goal.port===false),'the rows say so');
 const catalog=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));assert.equal(catalog['dialog.reframed'],'(Reframed)');
 assert.match(source('petz/browser-behavior-panel.js'),/classicReframedMark\(node,t\('dialog\.reframed'\)/);assert.doesNotMatch(source('petz/browser-behavior-panel.js'),/\(Reframed\)'/,'the mark comes from the catalog');f.api.dispose();
});
test('Reframed: Cats hunt and eat mice in the Catz list, the three rules for every kind once below the tabs; each works from its place',async()=>{
 const f=fixture();await f.api.open('behavior');
 const groups=f.every().filter(e=>e.dataset.behaviorReframed);assert.deepEqual(groups.map(g=>[g.dataset.behaviorReframed,g.tag,g.children[0].textContent]),[['all','fieldset','Extra Options']]);
 const [all]=groups,labels=group=>group.children.filter(c=>c.tag==='label').map(row=>[row.children[0].dataset.behaviorSwitch,row.children[1].textContent]);
 assert.equal(f.switchBox('catsEatMice').parentElement.parentElement,f.every().find(e=>e.dataset.behaviorList==='catz'));
 assert.deepEqual(labels(all),[['neglectPutAway','Prevent Neglect While Put Away'],['neglectOffline','Prevent Neglect While Game Is Closed'],['growWhileAway','Petz Grow Up While Game Is Closed']]);
 // Below the tabs: not inside a tab's panel, after the last one and before the buttons.
 const body=all.parentElement.parentElement;assert.ok(NATIVE_BEHAVIOR_SPECIES.every(key=>f.panel(key).parentElement===body));assert.ok(body.children.indexOf(all.parentElement)>body.children.indexOf(f.panel('bunnyz')));assert.ok(body.children.indexOf(all.parentElement)<body.children.indexOf(f.button('Cancel').parentElement));
 assert.ok(f.every().filter(e=>e.dataset.behaviorSwitch).every(box=>box.checked===false&&box.disabled===false),'off by default');
 for(const name of ['catsEatMice','neglectPutAway','neglectOffline','growWhileAway']){f.flip(f.switchBox(name),true);await settle();assert.equal(f.services[name].enabled,true,name);}
 assert.equal(f.values.get(BROWSER_CATS_EAT_MICE_KEY),'true','the stored key is the one it always had');
 f.flip(f.switchBox('catsEatMice'),false);await settle();assert.equal(f.services.catsEatMice.enabled,false);assert.equal(f.services.neglectPutAway.enabled,true);
 assert.deepEqual(f.settings.snapshot().off,{dogz:[],catz:[],pigz:[],bunnyz:[]},'a switch does not touch the goals');f.api.dispose();
});
test('fish eating is a separate Catz goal with help, immediate persistence, Cancel restoration and no bulk toggle',async()=>{
 const f=fixture({fish:true});await f.api.open('behavior');
 const box=f.switchBox('catsEatFish'),row=box.parentElement,list=row.parentElement;
 assert.equal(list.dataset.behaviorList,'catz');assert.equal(row.children[1].textContent,'Cats Eat Fish From Bowls');
 assert.equal(box.checked,false);assert.equal(box.disabled,false);assert.ok(row.children.some(e=>e.dataset.reframed==='true'));
 const about=list.children[list.children.indexOf(row)+1];assert.equal(about.id,row.children.at(-1).getAttribute('aria-controls'));
 assert.equal(about.children.at(-1).textContent,'When this is ticked, a hungry cat that is very lively may eat the fish in a Goldfish Bowl. The fish returns after a while.');
 f.flip(box,true);await settle();assert.equal(f.services.catsEatFish.enabled,true);assert.equal(f.values.get(BROWSER_CATS_EAT_FISH_KEY),'true');assert.equal(f.services.catsEatMice.enabled,false);
 const under=node=>node.children.flatMap(child=>[child,...under(child)]);
 for(const action of ['off','on']){under(f.panel('catz')).find(e=>e.dataset.behaviorAll===action).fire('click');await settle();assert.equal(f.services.catsEatFish.enabled,true);assert.equal(f.services.catsEatMice.enabled,false);}
 f.button('Cancel').fire('click');await settle();assert.equal(f.services.catsEatFish.enabled,false);assert.equal(f.values.get(BROWSER_CATS_EAT_FISH_KEY),'false');
 await f.api.open('behavior');f.flip(f.switchBox('catsEatFish'),true);await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();await f.api.open('behavior');assert.equal(f.switchBox('catsEatFish').checked,true);f.api.dispose();
});
test('fish eating respects deployment visibility and disabled state and is omitted without its service',async()=>{
 for(const kind of ['hidden','disabled']){
  const f=fixture({fish:true,uiConfiguration:{[kind]:[BROWSER_CATS_EAT_FISH_CONTROL]}});await f.api.open('behavior');
  if(kind==='hidden')assert.equal(f.switchBox('catsEatFish'),undefined);
  else{const box=f.switchBox('catsEatFish');assert.equal(box.disabled,true);f.flip(box,true);await settle();assert.equal(f.services.catsEatFish.enabled,false);}
  assert.ok(f.switchBox('catsEatMice'));f.api.dispose();
 }
 const f=fixture({fish:true,without:['catsEatFish']});await f.api.open('behavior');assert.equal(f.switchBox('catsEatFish'),undefined);f.api.dispose();
});
test('a deployment hides or disables each moved switch by its key; a hidden one leaves no row, and no empty group box',async()=>{
 assert.deepEqual([BROWSER_CATS_EAT_MICE_CONTROL,BROWSER_NEGLECT_PUT_AWAY_CONTROL,BROWSER_NEGLECT_OFFLINE_CONTROL,BROWSER_GROW_WHILE_AWAY_CONTROL],['menu.options.behavior_options.cats_eat_mice','menu.options.behavior_options.neglect_put_away','menu.options.behavior_options.neglect_offline','menu.options.behavior_options.grow_while_away']);
 const hidden=fixture({uiConfiguration:{hidden:[BROWSER_CATS_EAT_MICE_CONTROL,BROWSER_NEGLECT_OFFLINE_CONTROL]}});await hidden.api.open('behavior');
 assert.equal(hidden.switchBox('catsEatMice'),undefined);assert.equal(hidden.switchBox('neglectOffline'),undefined);assert.ok(hidden.switchBox('neglectPutAway'));
 assert.deepEqual(hidden.every().filter(e=>e.dataset.behaviorReframed).map(g=>g.dataset.behaviorReframed),['all'],'Extra Options only');assert.equal(hidden.every().some(e=>e.dataset.reframed==='true'&&e.parentElement?.children[0]?.dataset?.behaviorSwitch==='catsEatMice'),false,'and no mark left for the hidden line');hidden.api.dispose();
 const none=fixture({uiConfiguration:{hidden:[BROWSER_CATS_EAT_MICE_CONTROL,BROWSER_NEGLECT_OFFLINE_CONTROL,BROWSER_NEGLECT_PUT_AWAY_CONTROL,BROWSER_GROW_WHILE_AWAY_CONTROL]}});none.services.catsEatMice.set(true);await none.api.open('behavior');
 assert.equal(none.every().filter(e=>e.dataset.behaviorReframed).length,0);assert.equal(none.every().filter(e=>e.tag==='fieldset').length,5,'the four Goals boxes and Mutation Chances');
 // A hidden switch keeps its value through a change and Escape.
 none.flip(none.goal('catz',20015),false);await settle();assert.equal(none.services.catsEatMice.enabled,true);none.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(none.services.catsEatMice.enabled,true);assert.deepEqual(none.settings.snapshot().off.catz,[20015]);none.api.dispose();
 const disabled=fixture({uiConfiguration:{disabled:[BROWSER_GROW_WHILE_AWAY_CONTROL]}});await disabled.api.open('behavior');
 const grow=disabled.switchBox('growWhileAway');assert.equal(grow.disabled,true);grow.checked=true;grow.fire('change');await settle();assert.equal(disabled.services.growWhileAway.enabled,false);assert.equal(disabled.switchBox('neglectPutAway').disabled,false);disabled.api.dispose();
 // A game started without a switch has no row for it.
 const without=fixture({without:['catsEatMice','growWhileAway']});await without.api.open('behavior');assert.equal(without.switchBox('catsEatMice'),undefined);assert.equal(without.switchBox('growWhileAway'),undefined);assert.ok(without.switchBox('neglectOffline'));without.api.dispose();
});
test('a failed read leaves every box disabled, shows the reason, and Cancel still closes',async()=>{
 const g=dom(),failing=createBrowserOptionsPanels({container:g.container,behavior:{snapshot:async()=>{throw Error('read unavailable');},apply:async()=>{},control:()=>({hidden:false,allowed:true})},onError:()=>{}});
 await failing.open('behavior');const every=[];const visit=n=>{for(const c of n.children){every.push(c);visit(c);}};visit(g.container);
 assert.ok(every.filter(e=>e.tag==='input').every(box=>box.disabled===true));assert.ok(every.some(e=>e.getAttribute('role')==='alert'&&/read unavailable/.test(e.textContent)));
 every.find(e=>e.tag==='button'&&e.textContent==='Cancel').fire('click');await settle();assert.equal(g.container.children.some(e=>e.dataset.browserOptions),false);
});
test('Reset Game removes the stored choice and Back Up carries it, like the other petz-port settings',async()=>{
 const {resetBrowserGame}=await import('../../web/petz/browser-game-reset.js'),{browserSettingsBackupKey}=await import('../../web/petz/browser-player-backup.js'),{BROWSER_BEHAVIOR_OPTIONS_KEY}=await import('../../web/petz/browser-behavior-options.js');
 const map=new Map([[BROWSER_BEHAVIOR_OPTIONS_KEY,JSON.stringify({version:1,off:{catz:[20015]}})],['unrelated','kept']]),storage={get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 let reloaded=0;assert.equal(await resetBrowserGame({scope:'rooms',storage,close:async()=>true,reload:()=>{reloaded++;}}),true);
 assert.deepEqual([...map],[['unrelated','kept']]);assert.equal(reloaded,1);assert.equal(browserSettingsBackupKey(BROWSER_BEHAVIOR_OPTIONS_KEY),true);
});
test('the window is wired: menu row 61207 with the options rows, the page panel, the worker commands, the reset key and the served files',()=>{
 const menu=source('shared/browser-application-menu-platform.js'),page=source('petz/native-application-page.js'),worker=source('petz/browser-native-application-worker.js'),host=source('petz/browser-native-application-host.js'),reset=source('petz/browser-game-reset.js'),cheat=source('petz/browser-cheat-panel.js'),panel=source('petz/browser-behavior-panel.js');
 assert.match(menu,/\['hosts',61204,'Hosts Options\.\.\.'\],\['behavior',61207,'Behavior Options\.\.\.'\]/);assert.match(menu,/\['general_options','hosts_options','sound_options','voice_commands','behavior_options','keybind_options','online_options'\]/);
 assert.match(page,/'hosts','behavior','keybind'/);assert.match(page,/behavior:61207/);assert.match(page,/application\.behaviorOptions\.apply\(value\)/);
 assert.match(worker,/behaviorSnapshot:\(\)=>application\.behaviorOptions\.snapshot\(\)/);assert.match(worker,/behaviorApply:value=>application\.behaviorOptions\.apply\(value\)/);assert.match(host,/behaviorOptions:\{snapshot:\(\)=>command\('behaviorSnapshot'\),apply:value=>command\('behaviorApply',value\)\}/);
 assert.match(reset,/key==='petz-port\.behavior-options'/);
 // The source server answers every file of web/petz at the address of its own path (web_files in server/shared/server.py).
 for(const name of ['native-behavior-options.js','browser-behavior-options.js','browser-behavior-panel.js'])assert.ok(existsSync(new URL('../../web/petz/'+name,import.meta.url)),name);
 // One tab control: both windows call the shared helper, and neither builds a tab row of its own.
 for(const text of [cheat,panel]){assert.match(text,/classicTabs\(node,p\.body,\{name:'(cheat|behavior)'/);assert.doesNotMatch(text,/setAttribute\('role','tab(list|panel)?'\)/);}
 assert.match(source('shared/browser-classic-dialog-style.js'),/export function classicTabs\(node,parent,\{name,label,keys,text\}\)/);
 const messages=JSON.parse(source('content/ui-en.json'));assert.equal(messages['menu.options.behavior'],'Behavior Options...');assert.equal(messages['behavior.title'],'Behavior Options');assert.match(messages['behavior.note'],/no longer starts it by itself/);
});

test('Behavior Options keeps one line, and its Help button, after Cancel on its row, opens the window\'s Help page',async()=>{
 const asked=[],f=fixture({help:(page,dialog)=>asked.push([page,dialog])});await f.api.open('behavior');
 const texts=f.every().map(e=>e.textContent);
 assert.ok(texts.includes('Untick a goal and that kind of pet no longer starts it by itself.'));
 // The rest of the explanation is in the window's Help page (web/content/help/behavior-options.md).
 for(const moved of ['A goal is something','The game starts these when'])assert.ok(!texts.some(text=>text.startsWith(moved)),moved);
 // Help joins the row Cancel already has, with its size: no row of its own.
 const row=f.button('Help').parentElement;assert.deepEqual(row.children.map(e=>[e.textContent,e.style.height,e.style.minWidth]),[['Cancel','23px','75px'],['Help','23px','75px']]);
 f.button('Help').fire('click');assert.deepEqual(asked,[['behavior-options',f.dialog()]]);assert.ok(f.overlay(),'Help leaves the window open');f.api.dispose();
});

// The "?" at the end of every line: what is known of the goal (native-behavior-options.js ABOUT, texts in ui-en.json).
const catalog=JSON.parse(source('content/ui-en.json'));
// A text as a tab shows it: {pets} and {young} are that tab's pets and their young ("dogs", "puppies").
const say=(key,species)=>catalog[key].replace(/\{(pets|young)\}/g,(_,name)=>catalog[`behavior.${name}.${species}`]);
test('every line of every tab ends in a "?" with a name of its own; it shows and hides its box under the line and never touches the line\'s box',async()=>{
 const f=fixture();await f.api.open('behavior');
 for(const species of NATIVE_BEHAVIOR_SPECIES)for(const goal of nativeBehaviorGoals(species)){
  const box=f.goal(species,goal.id),row=box.parentElement,info=row.children.at(-1),list=row.parentElement;
  assert.deepEqual([info.tag,info.type,info.className,info.textContent,info.dataset.behaviorInfo,info.getAttribute('aria-label'),info.getAttribute('aria-expanded'),info.style.marginLeft],['button','button','nd-push','?','true','About '+goal.label,'false','auto'],goal.name);
  const shown=list.children.find(e=>e.id===info.getAttribute('aria-controls'));assert.ok(shown,goal.name);assert.deepEqual([shown.dataset.behaviorAbout,shown.style.background,shown.style.border,shown.hidden,shown.style.display],['true','#ffffe1','1px solid #000',true,'none']);
  assert.ok(list.children.indexOf(shown)>list.children.indexOf(row),'under its line');
 }
 const ids=f.every().filter(e=>e.dataset.behaviorAbout).map(e=>e.id);assert.equal(new Set(ids).size,ids.length,'each box its own id');
 // Shown and hidden by the button; the goal's box, the stored choice and the game are not touched.
 const chase=f.goal('catz',20015),button=chase.parentElement.children.at(-1),shown=()=>f.every().find(e=>e.id===button.getAttribute('aria-controls'));
 const click=button.fire('click');assert.equal(click.prevented,true,'the press is not passed on to the label');
 assert.deepEqual([shown().hidden,shown().style.display,button.getAttribute('aria-expanded')],[false,'block','true']);
 assert.equal(chase.checked,true);assert.deepEqual(f.applied,[]);assert.deepEqual(f.settings.snapshot().off.catz,[]);
 button.fire('click');assert.deepEqual([shown().hidden,shown().style.display,button.getAttribute('aria-expanded')],[true,'none','false']);assert.equal(chase.checked,true);assert.deepEqual(f.applied,[]);
 // A locked line has one too; the "?" works while the boxes wait for the stored choice.
 const idle=f.goal('dogz',20045).parentElement.children.at(-1);assert.equal(idle.disabled,false);
 const g=dom(),waiting=createBrowserOptionsPanels({container:g.container,behavior:{snapshot:()=>new Promise(()=>{}),apply:async()=>assert.fail('no write'),control:()=>({hidden:false,allowed:true})},onError:()=>{}});
 void waiting.open('behavior');await settle();const all=[];const visit=n=>{for(const c of n.children){all.push(c);visit(c);}};visit(g.container);
 const early=all.find(e=>e.dataset.behaviorInfo);assert.equal(early.disabled,false);early.fire('click');assert.equal(early.getAttribute('aria-expanded'),'true');f.api.dispose();
});
test('a goal\'s "?" box says its kinds of pet and what is established of it; a rule\'s says what it does',async()=>{
 const f=fixture();await f.api.open('behavior');
 const lines=(species,id)=>{const button=f.goal(species,id).parentElement.children.at(-1);return f.every().find(e=>e.id===button.getAttribute('aria-controls')).children.map(e=>e.textContent);};
 const all='This goal is for Dogz, Catz, Pigz and Bunnyz.';
 assert.deepEqual(lines('catz',20013),['This goal is for Catz and Bunnyz.',catalog['behavior.info.catNap']]);
 assert.deepEqual(lines('dogz',20015),[all],'only its kinds: nothing more is established');
 assert.deepEqual(lines('dogz',20099),['This goal is for Dogz and Pigz.',catalog['behavior.info.dogPartner']]);
 assert.deepEqual(lines('catz',20056),['This goal is for Catz.',catalog['behavior.info.lureMouse']]);
 assert.deepEqual(lines('pigz',20119),['This goal is for Pigz.',catalog['behavior.info.pig'],catalog['behavior.info.pigRegion']]);
 assert.deepEqual(lines('bunnyz',20058),[all,catalog['behavior.info.mate'],'This is something two pets do together. When it is unticked, bunnies don\'t start it, but they still join in when another pet starts it.']);
 assert.deepEqual(lines('dogz',20114),[all,catalog['behavior.info.room'],say('behavior.info.watchFire','dogz')]);
 assert.deepEqual(lines('catz',20019),[all,say('behavior.info.clothed','catz')]);
 assert.deepEqual(lines('dogz',20025),[all,catalog['behavior.info.eat']]);
 // A text in the words of its tab: the pets and their young of that kind.
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>lines(species,20065).at(-1)),['puppies','kittens','piglets','baby bunnies'].map(young=>`This is part of how ${young} are looked after, so it can't be turned off.`));
 for(const name of ['catsEatMice','neglectPutAway','neglectOffline','growWhileAway']){
  const row=f.switchBox(name).parentElement,button=row.children.at(-1),shown=row.parentElement.children.find(e=>e.id===button.getAttribute('aria-controls'));
  assert.deepEqual([button.textContent,button.getAttribute('aria-label')],['?','About '+row.children[1].textContent],name);assert.deepEqual(shown.children.map(e=>e.textContent),[catalog['behavior.info.'+name]],name);
  button.fire('click');assert.equal(shown.hidden,false);assert.equal(f.switchBox(name).checked,false,'the rule stays as it was');
 }
 assert.deepEqual(f.applied,[]);f.api.dispose();
});
test('every fact of the table has its text in the catalog, and every text of the "?" boxes is used',()=>{
 const facts=new Set(NATIVE_BEHAVIOR_SPECIES.flatMap(species=>nativeBehaviorGoals(species).flatMap(goal=>goal.about)));
 for(const fact of facts)assert.equal(typeof catalog['behavior.info.'+fact],'string',fact);
 const used=new Set(['kinds',...facts,'catsEatMice','catsEatFish','neglectPutAway','neglectOffline','growWhileAway']);
 assert.deepEqual(Object.keys(catalog).filter(key=>key.startsWith('behavior.info.')&&!used.has(key.slice(14))),[]);
 assert.equal(catalog['behavior.infoButton'],'About {name}');
});

test('mutation rates have individual help, persist across opening Options, and roll back on Cancel',async()=>{
 const f=fixture();await f.api.open('behavior');f.tab('mutations').fire('click');
 const inputs=()=>f.every().filter(e=>e.type==='number');
 assert.equal(inputs().length,10);
 for(const input of inputs()){
  const row=input.parentElement,button=row.children.at(-1),details=f.every().find(e=>e.id===button.getAttribute('aria-controls'));
  assert.equal(row.children[0].getAttribute('for'),input.id);
  assert.equal(row.dataset.reframed==='true',input.id==='mutation-rate-heterochromia');
  button.fire('click');assert.equal(details.hidden,false);assert.match(details.children.at(-1).textContent,/Default chance: [0-9]+%/);
 }
 const rate=()=>inputs().find(e=>e.id==='mutation-rate-heterochromia');
 const change=value=>{rate().value=value;rate().fire('change');};
 assert.equal(f.applied.length,0);assert.equal(rate().value,'1');
 change('100');await settle();assert.equal(f.settings.mutations().heterochromia,100);
 f.overlay().fire('keydown',{key:'Escape'});await settle();await f.api.open('behavior');
 assert.equal(rate().value,'100');change('101');assert.equal(rate().value,'100');
 change('0');await settle();assert.equal(f.settings.mutations().heterochromia,0);
 f.button('Cancel').fire('click');await settle();assert.equal(f.settings.mutations().heterochromia,100);
 f.api.dispose();
});
