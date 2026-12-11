// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): the group on every tab. Its place
// right after Goals in a scrolling list of its own, the window's height and the lists that share it, the "(Reframed)"
// mark on each of its lines, the tab's goal for two buddies (Play Chase With Buddy on Dogz, Groom Buddy on Catz, Root
// Together on Pigz, Nap With Buddy on Bunnyz), the rules under their headings, a rule between two kinds as one setting
// on both tabs (Mixed looks on all four), a rule greyed while a rule it needs is off, the "?" texts in the words of each
// tab, and no Enable all or Disable all of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {createBrowserBehaviorSettings,BROWSER_BEHAVIOR_OPTIONS_KEY} from '../../web/petz/browser-behavior-options.js';
import {NATIVE_BEHAVIOR_SPECIES,NATIVE_AFFINITY_GOALS,nativeAffinityGoal,nativeBehaviorGoals,nativeBehaviorVeto} from '../../web/petz/native-behavior-options.js';
import {NATIVE_AFFINITY_RULES,nativeAffinityRulesOf,nativeAffinityRules} from '../../web/petz/native-affinity-rules.js';
import {createBrowserCatsEatMiceSetting,createBrowserNeglectPutAwaySetting,createBrowserNeglectOfflineSetting,createBrowserGrowWhileAwaySetting,BROWSER_CATS_EAT_MICE_CONTROL} from '../../web/petz/browser-general-options-extension.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
const catalog=JSON.parse(source('content/ui-en.json'));
// A text as a tab shows it: {pets} and {young} are that tab's pets and their young ("dogs", "puppies").
const say=(key,species)=>catalog[key].replace(/\{(pets|young)\}/g,(_,name)=>catalog[`behavior.${name}.${species}`]);
const NONE=Object.freeze({dogz:[],catz:[],pigz:[],bunnyz:[],pairs:[]});
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');return{doc,container:doc.root};
}
// The game's side as browser-native-application.js gives it: the stored choice, with the Affinity Goals rules in the
// window's value (affinity:false gives a value without them), and the four switch services. hidden: the deployment
// keys that hide a switch.
function fixture({affinity=true,hidden=[]}={}){
 const f=dom(),values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 const settings=createBrowserBehaviorSettings({storage}),services={catsEatMice:createBrowserCatsEatMiceSetting({storage}),neglectPutAway:createBrowserNeglectPutAwaySetting({storage}),neglectOffline:createBrowserNeglectOfflineSetting({storage}),growWhileAway:createBrowserGrowWhileAwaySetting({storage})};
 const snapshot=()=>({...settings.snapshot(),...(affinity?{affinity:settings.affinity()}:{}),switches:Object.fromEntries(Object.entries(services).map(([name,service])=>[name,service.enabled===true]))}),applied=[];
 const behavior={snapshot:async()=>snapshot(),apply:async value=>{applied.push(JSON.parse(JSON.stringify(value)));settings.apply(value);for(const [name,service] of Object.entries(services))if(typeof value.switches?.[name]==='boolean')service.set(value.switches[name]);return snapshot();},control:key=>({hidden:hidden.includes(key),allowed:true})};
 const api=createBrowserOptionsPanels({container:f.container,behavior,onError:()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),dialog=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog');
 const under=node=>{const out=[];const visit=n=>{for(const c of n.children){out.push(c);visit(c);}};if(node)visit(node);return out;},every=()=>under(dialog());
 const group=species=>every().find(e=>e.dataset.behaviorAffinity===species),list=species=>every().find(e=>e.dataset.behaviorAffinityList===species);
 const boxes=species=>list(species).children.filter(e=>e.tag==='label').map(row=>row.children[0]);
 const rule=(species,name)=>boxes(species).find(box=>box.dataset.behaviorAffinityRule===name),friend=species=>boxes(species).find(box=>box.dataset.behaviorAffinityGoal);
 // The lines of a line's "?" box, which stands in the same list.
 const lines=box=>{const button=box.parentElement.children.at(-1);return box.parentElement.parentElement.children.find(e=>e.id===button.getAttribute('aria-controls')).children.map(e=>e.textContent);};
 const press=(node,name)=>under(node).find(e=>e.tag==='button'&&e.textContent===name).fire('click'),flip=(box,checked)=>{box.checked=checked;box.fire('change');};
 const goals=species=>every().find(e=>e.dataset.behaviorList===species),goal=(species,id)=>goals(species).children.map(row=>row.children[0]).find(box=>box?.dataset?.behaviorGoal===String(id));
 return{...f,api,values,settings,services,applied,overlay,dialog,every,under,group,list,boxes,rule,friend,lines,press,flip,goals,goal,
  panel:key=>every().find(e=>e.dataset.behaviorPanel===key),tab:key=>every().find(e=>e.dataset.behaviorTab===key),button:name=>every().find(e=>e.tag==='button'&&e.textContent===name)};
}

test('Affinity Goals is a group on every tab right after Goals, in a scrolling list of its own, with no Enable all or Disable all; Extra Options follows below the tabs',async()=>{
 const f=fixture();await f.api.open('behavior');
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const group=f.group(species),list=f.list(species);
  assert.deepEqual([group.tag,group.children[0].textContent,list.className,list.style.overflowY],['fieldset','Affinity Goals','nd-scroll','auto'],species);
  assert.equal(group.parentElement,f.panel(species));assert.equal(list.parentElement,group);
  assert.deepEqual(f.panel(species).children.filter(e=>e.tag==='fieldset').map(e=>e.children[0].textContent),['Goals','Affinity Goals'],species);
  // Its only buttons are the "?" of its lines.
  assert.ok(f.under(group).filter(e=>e.tag==='button').every(b=>b.dataset.behaviorInfo==='true'),species);
 }
 // The groups in their order: Goals and Affinity Goals on the tab, then Extra Options below the tabs.
 const fieldsets=f.every().filter(e=>e.tag==='fieldset').map(e=>e.children[0].textContent);assert.deepEqual([...new Set(fieldsets)],['Goals','Affinity Goals','Mutation Chances','Extra Options']);assert.equal(fieldsets.at(-1),'Extra Options');
 assert.equal(f.every().filter(e=>e.dataset.behaviorAll).length,8,'the four Goals pairs only');
 assert.equal(f.every().filter(e=>e.tag==='input'&&e.dataset.behaviorGoal).length,84+83+87+75,'the Goals lists are as they were');
 assert.equal(f.every().filter(e=>e.tag==='input'&&e.dataset.behaviorAffinityRule).length,4*20);assert.equal(f.every().filter(e=>e.tag==='input'&&e.dataset.behaviorAffinityGoal).length,4,'one goal line a tab');
 f.api.dispose();
});
test('every Affinity Goals line, the four goals and every rule, is marked (Reframed) just before its "?", as the port\'s own',async()=>{
 const f=fixture();await f.api.open('behavior');
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const lines=f.list(species).children.filter(e=>e.tag==='label');assert.equal(lines.length,1+20,species);
  for(const row of lines){const mark=row.children.find(e=>e.dataset.reframed==='true'),box=row.children[0];assert.ok(mark,box.getAttribute('aria-label'));assert.deepEqual([mark.textContent,row.children.at(-2),row.children.at(-1).textContent,box.getAttribute('aria-describedby')],['(Reframed)',mark,'?',mark.id],box.getAttribute('aria-label'));}
 }
 assert.ok(NATIVE_AFFINITY_GOALS.every(goal=>goal.port===true)&&NATIVE_AFFINITY_RULES.every(rule=>rule.port===true),'the rows say so');f.api.dispose();
});

// The window opens 690 pixels tall at the classic 13-pixel line on every tab: the 1024 by 768 game view leaves 718 below
// the menu row and the overlay's margin, and the panel's maxHeight of 100% caps it at a smaller room. Its text is a
// column in which only the two lists stretch: the Affinity list up to six lines, the Goals list the rest (and the room
// a taller window adds); both give up height, down to four lines each, before the text scrolls. The heights are counted
// in the window's own lines (the lh unit), so they grow with a phone's taller lines; a browser without the unit keeps
// the pixel value written first.
test('the window opens 690 pixels tall and never past its room, on every tab; only the two lists stretch, each scrolling inside itself and at least four lines tall, the Affinity list at most six; the other parts keep their height and the Cancel and Help row stays at the bottom',async()=>{
 const f=fixture();await f.api.open('behavior');
 const dialog=f.dialog(),body=dialog.children[1],flex=e=>[e.style.display,e.style.flexDirection,e.style.flex];
 assert.deepEqual([dialog.style.height,dialog.style.maxHeight],['calc(690lh / 13)','min(100%, var(--nd-options-height, 100%))']);assert.deepEqual([body.style.display,body.style.flexDirection],['flex','column']);
 // The parts that keep their height: the note, the tab row (the note's margin is the gap above it), the place below
 // the tabs with Extra Options, the error line and the Cancel and Help row (11 pixels below Extra Options, as before).
 const [note,tabs]=body.children,below=f.every().find(e=>e.dataset.behaviorReframed==='all').parentElement,error=f.every().find(e=>e.getAttribute('role')==='alert'),row=f.button('Cancel').parentElement;
 assert.deepEqual([note.tag,note.style.flex,tabs.getAttribute('role'),tabs.style.flex,tabs.style.marginTop,below.parentElement,below.style.flex,error.style.flex,error.style.margin],['p','none','tablist','none','0',body,'none','none','0']);
 assert.deepEqual(body.children.slice(-3),[below,error,row]);assert.equal(row.dataset.windowFooter,'true');
 assert.deepEqual([row.style.flex,row.style.marginTop,row.style.position,row.style.bottom,row.style.background,row.style.zIndex],['none','3px','sticky','-10px','#d4d0c8','1'],'sticky at the bottom of the window\'s text, as on a phone');
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  // The shown tab is a column again after each choice of tab (classicTabs shows a tab as a block).
  f.tab(species).fire('click');assert.deepEqual(flex(f.panel(species)),['flex','column','1 1 0'],species);
  assert.ok(NATIVE_BEHAVIOR_SPECIES.filter(key=>key!==species).every(key=>f.panel(key).style.display==='none'),species);
  // Both groups stretch with their lists; each list scrolls inside itself, with its "?" boxes in it.
  const goals=f.goals(species),affinity=f.list(species);
  for(const list of [goals,affinity]){assert.deepEqual(flex(list.parentElement),['flex','column','1 1 0'],species);assert.deepEqual([list.style.flex,list.style.overflowY,list.style.minHeight,list.style.height],['1 1 0','auto','calc(76lh / 13)',undefined],species);}
  assert.equal(goals.style.maxHeight,undefined,species+': the Goals list takes the rest');assert.equal(goals.dataset.windowGrow,'true',species+': and the room a taller window adds');
  assert.deepEqual([affinity.style.maxHeight,affinity.parentElement.style.maxHeight,affinity.dataset.windowGrow],['calc(118lh / 13)','calc(131lh / 13 + 11px)',undefined],species+': the Affinity list, six lines at most');
  // The tab's two groups are its whole column: a tab's switch is a line of its Goals list.
  assert.deepEqual(f.panel(species).children.filter(e=>e.tag==='fieldset'),[goals.parentElement,affinity.parentElement],species);
 }
 f.tab('mutations').fire('keydown',{key:'ArrowLeft'});assert.deepEqual(flex(f.panel('bunnyz')),['flex','column','1 1 0'],'a tab chosen by the keyboard too');
 // A "?" box stands in its list, so it scrolls with the list and makes the window no taller.
 const button=f.friend('catz').parentElement.children.at(-1);button.fire('click');
 assert.equal(f.list('catz').children.find(e=>e.id===button.getAttribute('aria-controls')).hidden,false);
 const goalButton=f.goal('dogz',20015).parentElement.children.at(-1);goalButton.fire('click');assert.ok(f.goals('dogz').children.some(e=>e.id===goalButton.getAttribute('aria-controls')&&e.hidden===false));
 assert.equal(dialog.style.height,'calc(690lh / 13)');f.api.dispose();
 // Cats hunt and eat mice is a line of the Catz Goals list; a deployment that hides it leaves the list without it.
 const plain=fixture({hidden:[BROWSER_CATS_EAT_MICE_CONTROL]});await plain.api.open('behavior');
 assert.deepEqual(plain.panel('catz').children.filter(e=>e.tag==='fieldset').map(e=>e.children[0].textContent),['Goals','Affinity Goals']);assert.equal(plain.goals('catz').children.some(e=>e.children?.[0]?.dataset?.behaviorSwitch),false);plain.api.dispose();
});

test('the tab\'s goal for two buddies leads its list: Play Chase With Buddy on the Dogz tab, Groom Buddy on Catz, Root Together on Pigz, Nap With Buddy on Bunnyz',async()=>{
 const f=fixture();await f.api.open('behavior');
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const goal=nativeAffinityGoal(species),first=f.list(species).children[0];assert.ok(goal,species);
  const box=f.friend(species),label=catalog['behavior.affinity.goal.'+goal.name];assert.equal(first,box.parentElement,species+': the first line');
  assert.deepEqual([box.type,box.dataset.behaviorAffinityGoal,box.checked,box.disabled,box.getAttribute('aria-label'),box.parentElement.children[1].textContent,box.parentElement.title],['checkbox',String(goal.id),true,false,label,label,goal.name],species);
  // The rules' first heading follows the goal's line and its "?" box.
  assert.equal(f.list(species).children[2].dataset.behaviorAffinityGroup,'sameSex',species);
 }
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>f.friend(species).parentElement.children[1].textContent),['Play Chase With Buddy','Groom Buddy','Root Together','Nap With Buddy']);
 // Its "?": its kind and what it is.
 assert.deepEqual(f.lines(f.friend('dogz')),['This goal is for Dogz.',say('behavior.affinity.info.playChaseWithBuddy','dogz')]);
 assert.deepEqual(f.lines(f.friend('catz')),['This goal is for Catz.',say('behavior.affinity.info.groomBuddy','catz')]);
 assert.deepEqual(f.lines(f.friend('pigz')),['This goal is for Pigz.',say('behavior.affinity.info.rootTogether','pigz'),catalog['behavior.affinity.info.pigsBunniesSwitch']]);
 assert.deepEqual(f.lines(f.friend('bunnyz')),['This goal is for Bunnyz.',say('behavior.affinity.info.napWithBuddy','bunnyz'),catalog['behavior.affinity.info.pigsBunniesSwitch']]);
 f.api.dispose();
});

test('unticked, a goal for two buddies is its tab\'s cleared goal and the game\'s veto at once; the Goals pair leaves it alone, and the Catz switch in its list; closing keeps it',async()=>{
 const f=fixture();await f.api.open('behavior');
 f.flip(f.friend('catz'),false);await settle();
 assert.deepEqual(f.settings.snapshot().off,{dogz:[],catz:[0x7101],pigz:[],bunnyz:[]});assert.deepEqual([...nativeBehaviorVeto(f.settings.snapshot().off).catz],[0x7101]);
 f.flip(f.friend('pigz'),false);await settle();assert.deepEqual(f.settings.snapshot().off.pigz,[0x7102]);
 f.flip(f.friend('dogz'),false);f.flip(f.friend('bunnyz'),false);await settle();assert.deepEqual([f.settings.snapshot().off.dogz,f.settings.snapshot().off.bunnyz],[[0x7103],[0x7104]]);
 assert.deepEqual([...nativeBehaviorVeto(f.settings.snapshot().off).dogz],[0x7103]);
 f.flip(f.friend('dogz'),true);f.flip(f.friend('bunnyz'),true);await settle();assert.deepEqual([f.settings.snapshot().off.dogz,f.settings.snapshot().off.bunnyz],[[],[]]);
 // The Goals pair sets the Goals list only.
 const clearable=nativeBehaviorGoals('catz').filter(goal=>!goal.locked).map(goal=>goal.id).sort((a,b)=>a-b);
 f.press(f.goals('catz').parentElement,'Disable All');await settle();assert.equal(f.friend('catz').checked,false);assert.deepEqual(f.settings.snapshot().off.catz,[...clearable,0x7101]);
 f.flip(f.friend('catz'),true);await settle();assert.deepEqual(f.settings.snapshot().off.catz,clearable);
 f.press(f.goals('catz').parentElement,'Enable All');await settle();assert.deepEqual(f.settings.snapshot().off.catz,[]);assert.equal(f.friend('catz').checked,true);
 f.press(f.goals('pigz').parentElement,'Enable All');await settle();assert.deepEqual(f.settings.snapshot().off.pigz,[0x7102],'Root Together stays cleared');assert.equal(f.friend('pigz').checked,false);
 // Cats hunt and eat mice, a line of the Catz Goals list that is off to begin with, keeps its tick too.
 f.flip(f.friend('catz'),false);await settle();f.press(f.goals('catz').parentElement,'Enable All');await settle();
 assert.equal(f.services.catsEatMice.enabled,false);assert.equal(f.friend('catz').checked,false);assert.deepEqual(f.settings.snapshot().off.catz,[0x7101]);
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);await f.api.open('behavior');
 assert.deepEqual([f.friend('catz').checked,f.friend('pigz').checked],[false,false]);
 const opening=f.settings.affinity();
 f.flip(f.rule('catz','friendsFallOut'),true);f.flip(f.friend('catz'),true);await settle();
 assert.notDeepEqual(f.settings.affinity(),opening);
 f.button('Cancel').fire('click');await settle();
 assert.deepEqual(f.settings.affinity(),opening);assert.deepEqual(f.settings.snapshot().off.catz,[0x7101]);f.api.dispose();
});

test('every tab lists its rules under their headings, off to begin with; a ticked rule is applied at once and the game reads it; with every rule off the record keeps none',async()=>{
 const f=fixture();await f.api.open('behavior');
 // Greyed at first: the rules whose needed rule is off, the tab's pairs' among them (their mating or litter), and
 // Mixed looks, which needs a litter of two kinds.
 const SAME_SEX=['femaleMateScene','maleMateScene','femaleLitter','maleLitter'],GREYED={
  dogz:[...SAME_SEX,'dogzCatzMateScene','dogzCatzLitter','dogzPigzLitter','dogzBunnyzMateScene','dogzBunnyzLitter','mixedLooks'],
  catz:[...SAME_SEX,'dogzCatzMateScene','dogzCatzLitter','catzPigzMateScene','catzPigzLitter','catzBunnyzLitter','mixedLooks'],
  pigz:[...SAME_SEX,'dogzPigzLitter','catzPigzMateScene','catzPigzLitter','pigzBunnyzMateScene','pigzBunnyzLitter','mixedLooks'],
  bunnyz:[...SAME_SEX,'dogzBunnyzMateScene','dogzBunnyzLitter','catzBunnyzLitter','pigzBunnyzMateScene','pigzBunnyzLitter','mixedLooks']};
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const list=f.list(species),rows=nativeAffinityRulesOf(species),boxes=f.boxes(species).filter(box=>box.dataset.behaviorAffinityRule);
  assert.equal(rows.length,20,species);assert.deepEqual(boxes.map(box=>box.dataset.behaviorAffinityRule),rows.map(rule=>rule.name),species);
  assert.deepEqual(boxes.map(box=>[box.parentElement.children[1].textContent,box.getAttribute('aria-label'),box.parentElement.title]),rows.map(rule=>[catalog['behavior.affinity.rule.'+rule.name],catalog['behavior.affinity.rule.'+rule.name],rule.name]),species);
  assert.ok(boxes.every(box=>box.type==='checkbox'&&box.checked===false),species+': off to begin with');
  assert.deepEqual(boxes.filter(box=>box.disabled).map(box=>box.dataset.behaviorAffinityRule),GREYED[species],species+': greyed while the rule each needs is off');
  // Each heading stands right before the first rule of its group.
  const heads=list.children.filter(e=>e.dataset.behaviorAffinityGroup);
  assert.deepEqual(heads.map(e=>[e.dataset.behaviorAffinityGroup,e.tag,e.textContent,e.style.fontWeight]),[['sameSex','div','Same-Sex Pairs','bold'],['acrossKinds','div','Different Kinds','bold'],['ageFamily','div','Parents','bold'],['overTime','div','Relationships Over Time','bold']],species);
  for(const head of heads)assert.equal(list.children[list.children.indexOf(head)+1],boxes.find(box=>rows.find(rule=>rule.name===box.dataset.behaviorAffinityRule).group===head.dataset.behaviorAffinityGroup).parentElement,species+' '+head.dataset.behaviorAffinityGroup);
 }
 assert.equal(f.rule('dogz','femaleCourtship').parentElement.children[1].textContent,'Female + Female Courtship');assert.equal(f.rule('pigz','pigzBunnyzCourtship').parentElement.children[1].textContent,'Pigz With Bunnyz Courtship');
 f.flip(f.rule('catz','courtshipLasts'),true);await settle();
 assert.deepEqual(f.settings.affinity(),{...NONE,catz:['courtshipLasts']});assert.deepEqual([...nativeAffinityRules(f.settings.affinity()).kinds.catz],['courtshipLasts']);
 assert.equal(f.rule('dogz','courtshipLasts').checked,false,'a rule of one kind is that kind\'s own');assert.deepEqual(f.settings.snapshot().off,{dogz:[],catz:[],pigz:[],bunnyz:[]},'no goal moved');
 assert.deepEqual(JSON.parse(f.values.get(BROWSER_BEHAVIOR_OPTIONS_KEY)).affinity,{...NONE,catz:['courtshipLasts']});
 f.flip(f.rule('catz','courtshipLasts'),false);await settle();assert.equal(nativeAffinityRules(f.settings.affinity()),null,'every rule off: the game has none');
 assert.equal(JSON.parse(f.values.get(BROWSER_BEHAVIOR_OPTIONS_KEY)).affinity,undefined,'and the record keeps none');f.api.dispose();
});

test('a rule between two kinds is one setting on its two tabs: ticked on one, it is ticked on the other, in one write; the other tabs do not list it',async()=>{
 const f=fixture();await f.api.open('behavior');
 for(const rule of NATIVE_AFFINITY_RULES.filter(rule=>rule.kinds&&rule.kinds.length===2)){
  // A pair's mating or litter needs the rules before it (a litter of a pair that courts only through its rule needs
  // the courtship and the mating), which are ticked first in their order and unticked last to first: a greyed box
  // takes no click.
  const [a,b]=rule.kinds,first=[];for(let need=rule.needs;need;need=NATIVE_AFFINITY_RULES.find(x=>x.name===need).needs)first.unshift(need);
  if(first.length){assert.equal(f.rule(a,rule.name).disabled,true,rule.name+' greyed');for(const need of first){f.flip(f.rule(a,need),true);await settle();}assert.equal(f.rule(b,rule.name).disabled,false,rule.name+' usable on both tabs');}
  const before=f.applied.length;
  f.flip(f.rule(a,rule.name),true);await settle();
  assert.equal(f.rule(b,rule.name).checked,true,rule.name);assert.equal(f.applied.length,before+1,rule.name+': one write');assert.deepEqual(f.settings.affinity().pairs,[...first,rule.name]);
  f.flip(f.rule(b,rule.name),false);await settle();
  assert.equal(f.rule(a,rule.name).checked,false,rule.name);assert.deepEqual(f.settings.affinity().pairs,first);
  if(first.length){for(const need of [...first].reverse()){f.flip(f.rule(b,need),false);await settle();}assert.deepEqual([f.settings.affinity().pairs,f.rule(a,rule.name).disabled,f.rule(b,rule.name).disabled],[[],true,true],rule.name);}
  for(const species of NATIVE_BEHAVIOR_SPECIES.filter(species=>!rule.kinds.includes(species)))assert.equal(f.rule(species,rule.name),undefined,rule.name+' on '+species);
 }
 f.api.dispose();
});
// Mixed looks is one setting for every pair: one name in the stored choice's pairs, its box on all four tabs, which
// mirror each other as a pair's two tabs do. It is greyed, keeping its tick, until some pair's litter rule is in effect,
// whichever tabs that pair is on.
test('Mixed looks is one setting on all four tabs, in one write; it is greyed with its tick kept until any pair\'s litter rule is in effect',async()=>{
 const f=fixture();await f.api.open('behavior');
 const looks=()=>NATIVE_BEHAVIOR_SPECIES.map(species=>[f.rule(species,'mixedLooks').checked,f.rule(species,'mixedLooks').disabled]);
 assert.deepEqual(looks(),Array(4).fill([false,true]),'off and greyed to begin with');
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>f.rule(species,'mixedLooks').parentElement.children[1].textContent),Array(4).fill(catalog['behavior.affinity.rule.mixedLooks']));
 // A litter rule of dogs and pigs in effect: the box is usable on every tab, the Catz and Bunnyz tabs too.
 for(const name of ['dogzPigzMateScene','dogzPigzLitter']){f.flip(f.rule('dogz',name),true);await settle();}
 assert.deepEqual(looks(),Array(4).fill([false,false]));
 for(const species of NATIVE_BEHAVIOR_SPECIES){
  const before=f.applied.length;f.flip(f.rule(species,'mixedLooks'),true);await settle();
  assert.deepEqual(looks(),Array(4).fill([true,false]),species+': ticked on every tab');assert.equal(f.applied.length,before+1,species+': one write');
  assert.deepEqual(f.settings.affinity().pairs,['dogzPigzMateScene','dogzPigzLitter','mixedLooks']);assert.deepEqual([...nativeAffinityRules(f.settings.affinity()).pairs],['dogzPigzMateScene','dogzPigzLitter','mixedLooks']);
  f.flip(f.rule(species,'mixedLooks'),false);await settle();assert.deepEqual(looks(),Array(4).fill([false,false]),species+': unticked on every tab');assert.deepEqual(f.settings.affinity().pairs,['dogzPigzMateScene','dogzPigzLitter']);
 }
 // The litter rule off: greyed on every tab with its tick kept, and not in effect; another pair's litter brings it back.
 f.flip(f.rule('pigz','mixedLooks'),true);await settle();f.flip(f.rule('pigz','dogzPigzLitter'),false);await settle();
 assert.deepEqual(looks(),Array(4).fill([true,true]));assert.deepEqual(f.settings.affinity().pairs,['dogzPigzMateScene','mixedLooks'],'the tick is kept');
 assert.equal(nativeAffinityRules(f.settings.affinity()).pairs.has('mixedLooks'),false,'and is not in effect');
 for(const name of ['catzBunnyzMateScene','catzBunnyzLitter']){f.flip(f.rule('bunnyz',name),true);await settle();}
 assert.deepEqual(looks(),Array(4).fill([true,false]));assert.equal(nativeAffinityRules(f.settings.affinity()).pairs.has('mixedLooks'),true);
 // Opened again: the same, from the stored choice.
 f.overlay().fire('keydown',{key:'Escape'});await settle();await f.api.open('behavior');assert.deepEqual(looks(),Array(4).fill([true,false]));f.api.dispose();
});

test('a rule that needs another is greyed while that one is off and keeps its tick; ticking the other again brings it back',async()=>{
 const f=fixture();await f.api.open('behavior');
 const greyed=species=>['femaleMateScene','femaleLitter'].map(name=>f.rule(species,name).disabled),state=names=>names.map(name=>[f.rule('catz',name).checked,f.rule('catz',name).disabled]);
 f.flip(f.rule('catz','femaleCourtship'),true);await settle();assert.deepEqual(greyed('catz'),[false,true]);assert.deepEqual(greyed('dogz'),[true,true],'each kind its own');
 f.flip(f.rule('catz','femaleMateScene'),true);await settle();assert.deepEqual(greyed('catz'),[false,false]);
 f.flip(f.rule('catz','femaleLitter'),true);await settle();assert.deepEqual([...nativeAffinityRules(f.settings.affinity()).kinds.catz],['femaleCourtship','femaleMateScene','femaleLitter']);
 // The courtship rule off: the scene and the litter are greyed and keep their ticks, and neither is in effect.
 f.flip(f.rule('catz','femaleCourtship'),false);await settle();
 assert.deepEqual(state(['femaleMateScene','femaleLitter']),[[true,true],[true,true]]);
 assert.deepEqual(f.settings.affinity().catz,['femaleMateScene','femaleLitter'],'the ticks are kept');assert.equal(nativeAffinityRules(f.settings.affinity()),null,'and are not in effect');
 // A change event forced on a greyed box changes nothing.
 const writes=f.applied.length;f.flip(f.rule('catz','femaleLitter'),false);await settle();assert.equal(f.applied.length,writes);assert.deepEqual(f.settings.affinity().catz,['femaleMateScene','femaleLitter']);
 // Opened again: the same, from the stored choice.
 f.overlay().fire('keydown',{key:'Escape'});await settle();await f.api.open('behavior');
 assert.deepEqual(state(['femaleCourtship','femaleMateScene','femaleLitter']),[[false,false],[true,true],[true,true]]);
 f.flip(f.rule('catz','femaleCourtship'),true);await settle();assert.deepEqual(greyed('catz'),[false,false]);
 assert.deepEqual([...nativeAffinityRules(f.settings.affinity()).kinds.catz],['femaleCourtship','femaleMateScene','femaleLitter'],'ticking it again brings them back');f.api.dispose();
});

test('a rule\'s "?" says what it does in the words of its tab, then what it needs, the tab it shares, the limit of falling out on the Catz and Bunnyz tabs, and the Pigz and Bunnyz switch',async()=>{
 const f=fixture();await f.api.open('behavior');
 const info=(name,species)=>say('behavior.affinity.info.'+name,species),needs=name=>`This only works while ${catalog['behavior.affinity.rule.'+name]} is ticked too. Until then its box is grey and keeps its tick.`,shared=tab=>`This is the same box as on the ${tab} tab, so ticking it here ticks it there too.`;
 assert.deepEqual(f.lines(f.rule('catz','femaleCourtship')),[info('femaleCourtship','catz')]);
 assert.deepEqual(f.lines(f.rule('catz','femaleMateScene')),[info('femaleMateScene','catz'),needs('femaleCourtship')]);
 assert.deepEqual(f.lines(f.rule('dogz','maleLitter')),[info('maleLitter','dogz'),needs('maleMateScene')]);
 assert.deepEqual(f.lines(f.rule('dogz','dogzCatzCourtship')),[info('dogzCatzCourtship'),shared('Catz')]);assert.deepEqual(f.lines(f.rule('catz','dogzCatzCourtship')),[info('dogzCatzCourtship'),shared('Dogz')]);
 assert.deepEqual(f.lines(f.rule('dogz','dogzBunnyzCourtship')),[info('dogzBunnyzCourtship'),shared('Bunnyz'),info('pigsBunniesSwitch')]);
 assert.deepEqual(f.lines(f.rule('bunnyz','catzBunnyzMateScene')),[info('catzBunnyzMateScene'),shared('Catz'),info('pigsBunniesSwitch')]);
 assert.deepEqual(f.lines(f.rule('pigz','dogzPigzMateScene')),[info('dogzPigzMateScene'),shared('Dogz'),info('pigsBunniesSwitch')]);
 // A pair's mating or litter also says what it needs.
 assert.deepEqual(f.lines(f.rule('dogz','dogzCatzMateScene')),[info('dogzCatzMateScene'),needs('dogzCatzCourtship'),shared('Catz')]);
 assert.deepEqual(f.lines(f.rule('pigz','dogzPigzLitter')),[info('dogzPigzLitter'),needs('dogzPigzMateScene'),shared('Dogz'),info('pigsBunniesSwitch')]);
 assert.deepEqual(f.lines(f.rule('catz','catzBunnyzLitter')),[info('catzBunnyzLitter'),needs('catzBunnyzMateScene'),shared('Bunnyz'),info('pigsBunniesSwitch')]);
 // The litter of a pair that courts only through its rule needs the pair's mating; the switch line is for any pair
 // with a pig or a bunny.
 assert.deepEqual(f.lines(f.rule('dogz','dogzCatzLitter')),[info('dogzCatzLitter'),needs('dogzCatzMateScene'),shared('Catz')]);assert.deepEqual(f.lines(f.rule('catz','dogzCatzLitter')),[info('dogzCatzLitter'),needs('dogzCatzMateScene'),shared('Dogz')]);
 assert.deepEqual(f.lines(f.rule('bunnyz','dogzBunnyzLitter')),[info('dogzBunnyzLitter'),needs('dogzBunnyzMateScene'),shared('Dogz'),info('pigsBunniesSwitch')]);
 assert.deepEqual(f.lines(f.rule('pigz','catzPigzLitter')),[info('catzPigzLitter'),needs('catzPigzMateScene'),shared('Catz'),info('pigsBunniesSwitch')]);
 assert.deepEqual(f.lines(f.rule('bunnyz','pigzBunnyzLitter')),[info('pigzBunnyzLitter'),needs('pigzBunnyzMateScene'),shared('Pigz'),info('pigsBunniesSwitch')]);
 // Mixed looks, on every tab: what it does, that it needs a litter box of two kinds, that it is one box on every tab;
 // no switch line, as it is for every pair.
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>f.lines(f.rule(species,'mixedLooks'))),Array(4).fill([info('mixedLooks'),catalog['behavior.affinity.needsLitter'],catalog['behavior.affinity.sharedAll']]));
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>f.lines(f.rule(species,'friendsFallOut'))),NATIVE_BEHAVIOR_SPECIES.map(species=>[info('friendsFallOut',species),...(species==='catz'||species==='bunnyz'?[info('friendsFallOutLimit')]:[])]));
 assert.deepEqual(f.lines(f.rule('pigz','raisingYoung')),[info('raisingYoung','pigz')],'a rule of one kind has no switch line, on the Pigz tab too');
 // Each tab names its own pets and their young.
 assert.deepEqual(f.lines(f.rule('dogz','maleCourtship'))[0],'When this is ticked, two male dogs can fall in love with each other, the same way a male and a female do. Both need to be adults that can breed, and they only mate if you also tick Male + male mating.');
 assert.deepEqual(NATIVE_BEHAVIOR_SPECIES.map(species=>f.lines(f.rule(species,'maleMateScene'))[0]),[['dogs','puppies'],['cats','kittens'],['pigs','piglets'],['bunnies','baby bunnies']].map(([pets,young])=>`When this is ticked, two male ${pets} who are deeply in love can mate. They won't have ${young} unless you also tick Male + male litter.`));
 assert.ok(f.every().filter(e=>e.dataset.behaviorAbout).every(box=>box.children.every(line=>!/[{}]/.test(line.textContent))),'no text is left with a name to fill');
 // Each its own box, shown and hidden by its button, never touching the rule.
 const ids=f.every().filter(e=>e.dataset.behaviorAbout).map(e=>e.id);assert.equal(new Set(ids).size,ids.length);
 const box=f.rule('catz','courtshipLasts'),button=box.parentElement.children.at(-1);assert.deepEqual([button.textContent,button.getAttribute('aria-label')],['?','About Courtship Does Not Fade']);
 assert.equal(button.fire('click').prevented,true);assert.equal(button.getAttribute('aria-expanded'),'true');assert.equal(box.checked,false);assert.deepEqual(f.applied,[]);f.api.dispose();
});

test('every text of the group is in the catalog in its order, and every one is used; the texts state what the rules leave out',()=>{
 const keys=prefix=>Object.keys(catalog).filter(key=>key.startsWith(prefix)).map(key=>key.slice(prefix.length));
 assert.equal(catalog['behavior.affinityGoals'],'Affinity Goals');
 assert.deepEqual(keys('behavior.affinity.group.'),[...new Set(NATIVE_AFFINITY_RULES.map(rule=>rule.group))]);
 assert.deepEqual(keys('behavior.affinity.goal.'),NATIVE_AFFINITY_GOALS.map(goal=>goal.name));
 assert.deepEqual(keys('behavior.affinity.rule.'),NATIVE_AFFINITY_RULES.map(rule=>rule.name));
 assert.deepEqual(keys('behavior.affinity.info.').sort(),[...new Set([...NATIVE_AFFINITY_GOALS.flatMap(goal=>goal.about),...NATIVE_AFFINITY_RULES.map(rule=>rule.name),'friendsFallOutLimit'])].sort());
 // Who may start the Mate scene of a dog and a pig, or of a cat and a bunny: the dog or the cat already, the pig or the
 // bunny with the rule. Their babies need the pair's litter rule and are of the carrier's kind.
 assert.match(catalog['behavior.affinity.info.dogzPigzMateScene'],/a pig who is deeply in love with a dog can start mating with it, as the dog already can\. They only have babies if you also tick Dogz with Pigz litter\./);
 assert.match(catalog['behavior.affinity.info.catzBunnyzMateScene'],/a bunny who is deeply in love with a cat can start mating with it, as the cat already can\. They only have babies if you also tick Catz with Bunnyz litter\./);
 // Every pair's litter: babies of the carrier's kind, who take after both parents in their looks with Mixed looks.
 for(const name of NATIVE_AFFINITY_RULES.filter(rule=>rule.kinds&&rule.name.endsWith('Litter')).map(rule=>rule.name))assert.match(catalog['behavior.affinity.info.'+name],/can have babies\. The babies are of the kind of the parent who carries them and look like that parent's family, with some of the other parent's personality\. With Mixed looks ticked too, they take after both parents in their looks\.$/,name);
 // Mixed looks: what mixes, what never does, and what is passed on.
 assert.match(catalog['behavior.affinity.info.mixedLooks'],/size, the colours of their eyes and coat, their spots and the length of their legs and body/);
 assert.match(catalog['behavior.affinity.info.mixedLooks'],/the other parent's colours, fur pattern and markings, and the other parent's proportions as far as their own kind's breeds go/);
 assert.match(catalog['behavior.affinity.info.mixedLooks'],/their ears, head and tail keep their own kind's shape\. Piglets and baby bunnies keep their own proportions\./);
 assert.match(catalog['behavior.affinity.info.mixedLooks'],/can show the other parent's coat colours part by part while this is ticked, but not the other kind's fur patterns, markings or proportions\./);
 assert.match(catalog['behavior.affinity.info.mixedLooks'],/A dog and a pig share one body, so their babies can have real parts of each, such as a puppy with a pig's snout or a piglet with a dog's ears\. Those parts can come back in their own babies only with a partner of the other kind while this is ticked\. Such a pet may not load in the original Petz 5\.$/);
 // The four pairs that mate only under their own rule: moves made for a partner of their own kind, and babies only
 // under the pair's litter rule.
 for(const [name,litter] of [['dogzCatzMateScene','Dogz with Catz litter'],['dogzBunnyzMateScene','Dogz with Bunnyz litter'],['catzPigzMateScene','Catz with Pigz litter'],['pigzBunnyzMateScene','Pigz with Bunnyz litter']])
  assert.ok(catalog['behavior.affinity.info.'+name].endsWith(`Their moves were made for a partner of their own kind, so it may look a little odd. They only have babies if you also tick ${litter}.`),name);
 // What the original game does with the file of a male who carries a litter: it never delivers it or brings it out.
 assert.match(catalog['behavior.affinity.info.maleLitter'],/If you move him to the original Petz 5 before his \{young\} have grown up, they will never appear there\./);
 // Written to a player: no words of the program, no "On," or "Off," to open a sentence, no exclamation marks.
 for(const key of Object.keys(catalog).filter(key=>key.startsWith('behavior.affinity.')||key.startsWith('behavior.info.')))assert.doesNotMatch(catalog[key],/sprite|update|event \d|this version|to begin with|the game's automatic choice|(^|\. )(On|Off|Unticked),|!/i,key);
});

test('a game value without affinity draws no group and sends none, and the window is as it was',async()=>{
 const f=fixture({affinity:false});await f.api.open('behavior');
 assert.equal(f.every().some(e=>e.dataset.behaviorAffinity||e.dataset.behaviorAffinityList),false);assert.equal(f.every().filter(e=>e.tag==='fieldset').length,6,'the four Goals boxes, Mutation Chances and Extra Options');
 f.flip(f.goal('catz',20015),false);await settle();assert.equal('affinity' in f.applied.at(-1),false);assert.deepEqual(f.settings.affinity(),NONE);assert.deepEqual(f.settings.snapshot().off.catz,[20015]);f.api.dispose();
});

test('the new modules are served and the game reads the rules: the routes, the world property, the window\'s value and the goals\' registration',()=>{
 const application=source('petz/browser-native-application.js');
 // The source server answers every file of web/petz at the address of its own path (web_files in server/shared/server.py).
 for(const name of ['native-affinity-rules.js','native-affinity-goals.js','native-affinity-looks.js'])assert.ok(existsSync(new URL('../../web/petz/'+name,import.meta.url)),name);
 assert.match(application,/world\.nativeAffinityRules=nativeAffinityRules\(world\.nativeBehaviorOptions\.affinity\(\)\)/);assert.match(application,/world\.nativeBehaviorOptions\.subscribe\(publishAffinityRules\)/);
 assert.match(application,/const behaviorSnapshot=\(\)=>\(\{\.\.\.world\.nativeBehaviorOptions\.snapshot\(\),affinity:world\.nativeBehaviorOptions\.affinity\(\),/);
 assert.match(source('petz/native-application-world-initialization.js'),/use\('50bc70',\(\)=>\{initializeNativeBehaviorRegistryEntries\(world\);registerNativeAffinityGoals\(world\);\}\)/);
});
