import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {BrowserCheatRefusal,browserCheatSaid} from '../../web/petz/browser-cheat-options.js';
import {TEST_PETS} from './test-pets.js';
// Toy Case and Pet Manager groups, per-action control keys and exact requests
// (browser-cheat-panel.js); the DOM double is the one of browser-options-panels.test.mjs.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}
const personality=[{name:'Liveliness',value:40,categorical:false},{name:'OffspringSex',value:1,categorical:true}];
const games=[{name:'Obstacle Course',wins:1,played:2},{name:'Mr Bonez',wins:0,played:0}];
// The rows name the test pets of these roles; a newborn is named as the game names one, after the breed with a number.
const {maleCat,femaleCat,secondFemaleCat,femaleShorthair,maleDog}=TEST_PETS;
const row=(id,name,female,extra={})=>({id,name,female,species:'cat',adult:true,spayed:false,pregnant:false,raisingLitter:false,certificate:false,age:40,canSetAge:true,canFinishPregnancy:false,needs:[1,2,3,4,5,6,7,8],personality,miniGames:games,...extra});
function fixture(rows,{hidden=[],disabled=[],i18n,help}={}){
 const f=dom(),calls=[];
 const cheats={snapshot:async()=>({ready:true,pets:rows,inventory:{}}),apply:async value=>{calls.push(value);return cheats.snapshot();},control:key=>({hidden:hidden.includes(key),allowed:!hidden.includes(key)&&!disabled.includes(key)})};
 const breed={snapshot:async()=>({ready:true,pets:[]})};
 const api=createBrowserOptionsPanels({container:f.container,debug:{},sound:{},breed,cheats,i18n,help,reset:async()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea')??[];
 const button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 const choose=(name,value)=>{input(name).value=value;input(name).fire('change');},type=(name,value)=>{input(name).value=String(value);input(name).fire('input');};
 const legends=()=>{const out=[];const visit=n=>{for(const c of n.children){if(c.tag==='legend')out.push(c.textContent);visit(c);}};visit(overlay());return out;};
// input(name) also finds the caption's X by its name (aria-label).
 return{...f,api,calls,cheats,overlay,button,input,choose,type,legends};
}
const key=name=>'menu.options.cheat_options.'+name;
async function openPregnancy(f){
 await f.api.open('breed');
 const tab=f.container.querySelectorAll('button').find(n=>n.dataset.breedTab==='pregnancy');
 tab.fire('click');await settle();assert.equal(tab.getAttribute('aria-selected'),'true');
}

test('Toy Case keeps the chosen toy, changes the action and forgets a removed selection',async()=>{
 const f=fixture([]),items=[{id:'first',name:'First',unlocked:false},{id:'second',name:'Second',unlocked:true,off:true}];
 f.cheats.snapshot=async()=>({ready:true,inventory:{ready:true,items,toys:{available:1,total:2}}});
 f.cheats.apply=async command=>{f.calls.push(command);items[0].unlocked=!command.locked;return f.cheats.snapshot();};
 await f.api.open('cheat');
 const list=f.input('Toy');
 assert.equal(f.button('Unlock').disabled,true);
 assert.deepEqual(list.children.map(o=>o.textContent),['Choose A Toy','First (Locked)','Second (Off in File Manager)']);
 f.choose('Toy','second');assert.equal(f.button('Lock').disabled,true);
 f.choose('Toy','first');f.button('Unlock').fire('click');await settle();
 assert.equal(list.value,'first');assert.equal(list.children[1].textContent,'First (Unlocked)');
 f.button('Lock').fire('click');await settle();
 assert.deepEqual(f.calls,[false,true].map(locked=>({action:'set-toy-lock',toyId:'first',locked})));
 items.shift();f.button('Refresh').fire('click');await settle();
 assert.equal(list.value,'');assert.equal(f.button('Unlock').disabled,true);
 f.api.dispose();
});

test('default Toyz protection follows the saved setting and only disables Lock for starter toys',async()=>{
 const f=fixture([]),items=[{id:'starter',name:'First',starter:true,unlocked:true},{id:'extra',name:'Second',starter:false,unlocked:true}];
 const inventory={ready:true,keepDefaults:true,items,toys:{available:2,total:2}};
 f.cheats.snapshot=async()=>({ready:true,inventory});
 f.cheats.apply=async command=>{f.calls.push(command);inventory.keepDefaults=command.enabled;return f.cheats.snapshot();};
 await f.api.open('cheat');
 const box=f.input('Always keep default Toyz unlocked');
 assert.equal(box.type,'checkbox');assert.equal(box.checked,true);
 f.choose('Toy','extra');assert.equal(f.button('Lock').disabled,false);
 f.choose('Toy','starter');assert.equal(f.button('Lock').disabled,true);
 box.checked=false;box.fire('change');await settle();
 assert.deepEqual(f.calls,[{action:'set-default-toys',enabled:false}]);
 assert.equal(f.input('Toy').value,'starter');assert.equal(f.button('Lock').disabled,false);
 f.cheats.apply=async()=>{throw Error('Busy');};
 box.checked=true;box.fire('change');await settle();
 assert.equal(box.checked,false);f.api.dispose();
});

test('Always unlock all Toyz greys out Case management settings while checked and restores them when cleared',async()=>{
 const f=fixture([]),items=[{id:'starter',name:'First',starter:true,unlocked:true},{id:'extra',name:'Second',starter:false,unlocked:true}];
 const inventory={ready:true,unlockAll:true,keepDefaults:true,items,toys:{available:2,total:2}};
 f.cheats.snapshot=async()=>({ready:true,inventory});
 f.cheats.apply=async command=>{
  f.calls.push(command);
  if(command.action==='set-unlock-all'){
   inventory.unlockAll=command.enabled;
   items[1].unlocked=command.enabled;
   inventory.toys={available:command.enabled?2:1,total:2};
  }
  return f.cheats.snapshot();
 };
 await f.api.open('cheat');
 const all=f.input('Always unlock all Toyz'),keep=f.input('Always keep default Toyz unlocked'),toy=f.input('Toy');
 assert.equal(all.type,'checkbox');assert.equal(all.checked,true);assert.equal(all.disabled,false);
 for(const element of [toy,f.button('Unlock'),f.button('Unlock All'),f.button('Lock All'),keep])assert.equal(element.disabled,true);
 f.button('Unlock All').fire('click');f.button('Lock All').fire('click');keep.fire('change');await settle();
 assert.deepEqual(f.calls,[]);
 all.checked=false;all.fire('change');await settle();
 assert.deepEqual(f.calls,[{action:'set-unlock-all',enabled:false}]);
 assert.equal(all.checked,false);
 for(const element of [toy,f.button('Unlock All'),f.button('Lock All'),keep])assert.equal(element.disabled,false);
 f.choose('Toy','extra');assert.equal(f.button('Unlock').disabled,false);
 all.checked=true;all.fire('change');await settle();
 assert.deepEqual(f.calls.at(-1),{action:'set-unlock-all',enabled:true});
 for(const element of [toy,f.button('Lock'),f.button('Unlock All'),f.button('Lock All'),keep])assert.equal(element.disabled,true);
 f.cheats.apply=async()=>{throw Error('Busy');};
 all.checked=false;all.fire('change');await settle();
 assert.equal(all.checked,true);f.api.dispose();
});

test('deployments can hide or disable Always unlock all Toyz',async()=>{
 for(const policy of ['hidden','disabled']){
  const f=fixture([],{[policy]:[key('unlock_toys.all')]});await f.api.open('cheat');
  const box=f.input('Always unlock all Toyz');
  if(policy==='hidden')assert.equal(box,undefined);
  else{assert.equal(box.disabled,true);box.fire('change');}
  assert.deepEqual(f.calls,[]);f.api.dispose();
 }
});

test('deployments can hide or disable the default Toyz checkbox',async()=>{
 for(const policy of ['hidden','disabled']){
  const f=fixture([],{[policy]:[key('unlock_toys.defaults')]});await f.api.open('cheat');
  const box=f.input('Always keep default Toyz unlocked');
  if(policy==='hidden')assert.equal(box,undefined);
  else{assert.equal(box.disabled,true);box.fire('change');}
  assert.deepEqual(f.calls,[]);f.api.dispose();
 }
});

test('both bulk toy actions respect hidden and disabled controls without requiring tab navigation',async()=>{
 for(const policy of ['hidden','disabled'])for(const [name,control] of [['Unlock All','unlock_toys'],['Lock All','unlock_toys.lock_all']]){
  const f=fixture([],{[policy]:[key(control)]});await f.api.open('cheat');
  const button=f.button(name);
  if(policy==='hidden')assert.ok(!button);
  else{assert.equal(button.disabled,true);button.fire('click');}
  assert.deepEqual(f.calls,[]);f.api.dispose();
 }
});

test('Toy Case leaves room items, weather and time to Scene even after refreshing a supported room',async()=>{
 const f=fixture([]),room={id:'backYard',name:'Back Yard',weather:{supported:true,enabled:true,mode:'rain'},time:{supported:true,mode:'night'}};
 f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{},room});
 await f.api.open('cheat');
 await f.button('Refresh').fire('click');await settle();
 assert.ok(!f.button('Bring')&&!f.input('Item'));assert.equal(f.input('Weather'),undefined);assert.equal(f.input('Time Of Day'),undefined);
 assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Toy Case opens directly without tabs or pet selectors',async()=>{
 const f=fixture([row('a',maleCat.name,false)]);await f.api.open('cheat');
 assert.deepEqual(f.legends(),['Toy Case']);assert.ok(!f.container.querySelectorAll('button').some(b=>b.getAttribute('role')==='tab'));
 assert.ok(!f.input('Pet')&&!f.input('Pet That Left'));assert.equal(f.button('Unlock All').disabled,false);
 for(const label of ['Neglect...','Restore','Heal Pet','Reset Neglect','Set Need','Set Age','Set Trait','Swap Sex','Retake Picture','Set Results','Save Pet Limit'])assert.ok(!f.button(label),label);
 f.api.dispose();
});

test('Pet Manager fills values from the selected pet and keeps other tools separate',async()=>{
 const f=fixture([row('a',maleCat.name,false),row('b',femaleCat.name,true)]);await f.api.open('pet-manager');
 assert.deepEqual(f.legends(),['Pet']);assert.ok(!f.container.querySelectorAll('button').some(b=>b.getAttribute('role')==='tab'));
 for(const label of ['Neglect...','Restore','Unlock All','Lock All','Save Pet Limit'])assert.ok(!f.button(label),label);
 for(const label of ['Set Need','Set Trait','Spay / Neuter','Award Certificate','Set Results'])assert.equal(f.button(label).disabled,true,label);
 // Breeding and pregnancy controls belong to Tools > Breed.
 for(const label of ['Love','Make pregnant','Finish Current Pregnancy','Stop Pregnancy','Speed Up Pregnancy'])assert.ok(!f.button(label),label);
 assert.ok(!f.input('Advance By'));assert.equal(f.input('Partner'),undefined);assert.equal(f.input('Litter size'),undefined);
 f.choose('Pet','a');assert.equal(f.input('Need Value (0–100)').value,'1');f.choose('Need','5');assert.equal(f.input('Need Value (0–100)').value,'6');
 assert.equal(f.input('Trait Value (0–100)').value,'40');f.choose('Personality Trait','1');assert.equal(f.input('Trait Value (0–100)').value,'');assert.equal(f.button('Set Trait').disabled,true,'categorical trait');
 assert.deepEqual([f.input('Wins').value,f.input('Games Played').value],['1','2']);f.api.dispose();
});
test('a pet in the Case has no live growth stage and can still have neglect reset',async()=>{
 const f=fixture([]);
 f.cheats.snapshot=async()=>({ready:true,pets:[],awayPets:[{id:'k',name:femaleCat.name,female:true,away:true}]});
 await f.api.open('pet-manager');f.choose('Pet','k');
 assert.deepEqual(f.input('Grow Up To').children.map(o=>o.textContent),['In the Case']);
 assert.ok(f.container.querySelectorAll('p').some(p=>p.textContent.includes('Bring this pet out and click Refresh')));
 assert.equal(f.button('Set Age').disabled,true);
 assert.equal(f.button('Reset Neglect').disabled,false);
 f.api.dispose();
});
test('each pet action sends its exact request',async()=>{
 const f=fixture([row('a',maleCat.name,false),row('c',maleDog.name,false,{species:'dog'})]);await f.api.open('pet-manager');
 f.choose('Pet','a');
 assert.equal(f.input('Age / Growth (6–100)').min,'6');
 for(const newbornAge of [0,5]){f.type('Age / Growth (6–100)',newbornAge);assert.equal(f.button('Set Age').disabled,true);}
 f.type('Age / Growth (6–100)',6);assert.equal(f.button('Set Age').disabled,false);f.button('Set Age').fire('click');await settle();
 f.choose('Need','3');f.type('Need Value (0–100)',0);f.button('Set Need').fire('click');await settle();
 f.type('Trait Value (0–100)',77);f.button('Set Trait').fire('click');await settle();
 f.button('Spay / Neuter').fire('click');await settle();f.button('Award Certificate').fire('click');await settle();
 f.choose('Mini-Game','1');f.type('Wins',3);f.type('Games Played',2);assert.equal(f.button('Set Results').disabled,true,'wins above played');f.type('Games Played',9);f.button('Set Results').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'set-age',petId:'a',value:6},{action:'set-need',petId:'a',need:3,value:0},{action:'set-trait',petId:'a',trait:0,value:77},{action:'spay',petId:'a'},{action:'award-certificate',petId:'a'},{action:'set-mini-game',petId:'a',game:1,wins:3,played:9}]);
 f.api.dispose();
});
const affinityRows=()=>[
 row('a',maleCat.name,false,{affinities:[{id:'b',value:54,relationship:2,stage:0}]}),
 row('b',femaleCat.name,true,{affinities:[{id:'a',value:19,relationship:0,stage:0}]})
];
test('Pet Manager shows the selected direction and sends both directions only when checked',async()=>{
 const f=fixture(affinityRows());await f.api.open('pet-manager');
 f.choose('Pet','a');
 assert.deepEqual(f.input('Other Pet').children.map(o=>o.value),['','b']);
 assert.equal(f.button('Set Affinity').disabled,true);assert.equal(f.button('Set Relationship').disabled,true);
 f.choose('Other Pet','a');assert.equal(f.button('Set Affinity').disabled,true);assert.equal(f.button('Set Relationship').disabled,true);
 f.choose('Other Pet','b');
 assert.equal(f.input('Both Directions').type,'checkbox');assert.equal(f.input('Both Directions').checked,false);
 assert.deepEqual(f.input('Relationship').children.map(o=>[o.value,o.textContent]),[['0','Enemy'],['1','Neutral'],['2','Buddy']]);
 assert.equal(f.input('Affinity (0–100)').value,'54');assert.equal(f.input('Relationship').value,'2');
 for(const value of ['','-1','1.5','101']){
  f.type('Affinity (0–100)',value);assert.equal(f.button('Set Affinity').disabled,true);f.button('Set Affinity').fire('click');
 }
 f.type('Affinity (0–100)',100);f.button('Set Affinity').fire('click');await settle();
 f.choose('Pet','b');assert.equal(f.input('Other Pet').value,'');f.choose('Other Pet','a');
 assert.equal(f.input('Affinity (0–100)').value,'19');assert.equal(f.input('Relationship').value,'0');
 f.choose('Relationship','1');const both=f.input('Both Directions');both.checked=true;both.fire('change');
 f.button('Set Relationship').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'set-affinity',petId:'a',partnerId:'b',value:100,mutual:false},{action:'set-relationship',petId:'b',partnerId:'a',value:1,mutual:true}]);
 f.api.dispose();
});

test('Pet Manager clears the other pet when switching pets or when the other pet returns to the Case',async()=>{
 const [a,b]=affinityRows(),c=row('c',maleDog.name,false,{species:'dog',affinities:[{id:'b',value:37,relationship:1,stage:0}]});
 const f=fixture([a,b,c]);await f.api.open('pet-manager');
 f.choose('Pet','a');f.choose('Other Pet','b');f.choose('Pet','c');assert.equal(f.input('Other Pet').value,'');
 f.choose('Other Pet','b');assert.equal(f.button('Set Affinity').disabled,false);
 f.cheats.snapshot=async()=>({ready:true,pets:[{...c,affinities:[]}],awayPets:[{...b,away:true}]});
 f.button('Refresh').fire('click');await settle();
 assert.equal(f.input('Pet').value,'c');assert.equal(f.input('Other Pet').value,'');
 for(const label of ['Set Affinity','Set Relationship']){assert.equal(f.button(label).disabled,true);f.button(label).fire('click');}
 await settle();assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Pet Manager applies hidden and disabled policies separately to affinity and relationship',async()=>{
 for(const [control,label,other]of [['set_affinity','Set Affinity','Set Relationship'],['set_relationship','Set Relationship','Set Affinity']])for(const policy of ['hidden','disabled']){
  const f=fixture(affinityRows(),{[policy]:[key(control)]});await f.api.open('pet-manager');
  f.choose('Pet','a');f.choose('Other Pet','b');assert.equal(f.button(other).disabled,false);
  if(policy==='hidden')assert.equal(f.button(label),undefined);
  else{assert.equal(f.button(label).disabled,true);f.button(label).fire('click');await settle();}
  assert.deepEqual(f.calls,[]);f.api.dispose();
 }
});

test('Breed > Pregnancy targets a pet in the room without requiring a partner',async()=>{
 const f=fixture([row('a',maleCat.name,false),row('b',femaleCat.name,true,{pregnant:true,canFinishPregnancy:true,pregnancy:{elapsedSeconds:3600,dueSeconds:172800}})]);
 await openPregnancy(f);
 for(const label of ['Finish Current Pregnancy','Stop Pregnancy','Speed Up Pregnancy'])assert.equal(f.button(label).disabled,true,label);
 f.choose('Pet','a');assert.equal(f.button('Finish Current Pregnancy').disabled,true);assert.equal(f.input('Advance By').disabled,true);
 f.choose('Pet','b');f.choose('Advance By','86400');f.button('Speed Up Pregnancy').fire('click');await settle();
 f.button('Finish Current Pregnancy').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'speed-up-pregnancy',petId:'b',seconds:86400},{action:'finish-pregnancy',petId:'b'}]);
 f.api.dispose();
});
test('Pregnancy clears the selected pet when Refresh finds it in the Case',async()=>{
 const pet=row('a',femaleCat.name,true,{pregnant:true,canFinishPregnancy:true,canStopPregnancy:true,pregnancy:{elapsedSeconds:7200,dueSeconds:172800}});
 const f=fixture([pet]);await openPregnancy(f);f.choose('Pet','a');assert.equal(f.button('Stop Pregnancy').disabled,false);
 f.cheats.snapshot=async()=>({ready:true,pets:[],awayPets:[{...pet,away:true}]});
 f.button('Refresh').fire('click');await settle();assert.equal(f.input('Pet').value,'');
 for(const label of ['Finish Current Pregnancy','Stop Pregnancy','Speed Up Pregnancy']){
  assert.equal(f.button(label).disabled,true,label);f.button(label).fire('click');
 }
 await settle();assert.deepEqual(f.calls,[]);f.api.dispose();
});
test('Speed up never offers a step that would make the litter due',async()=>{
 const f=fixture([row('a',maleCat.name,false),row('b',femaleCat.name,true),row('d',secondFemaleCat.name,true,{pregnant:true,canFinishPregnancy:true,pregnancy:{elapsedSeconds:151200,dueSeconds:172800}})]);await openPregnancy(f);
 f.choose('Pet','d');f.choose('Advance By','3600');assert.equal(f.button('Speed Up Pregnancy').disabled,false);f.choose('Advance By','21600');assert.equal(f.button('Speed Up Pregnancy').disabled,true,'exactly due');f.choose('Advance By','43200');assert.equal(f.button('Speed Up Pregnancy').disabled,true);f.api.dispose();
});
test('PETZ_UI_HIDDEN leaves an action out and PETZ_UI_DISABLED keeps it disabled',async()=>{
 const f=fixture([row('a',maleCat.name,false),row('b',femaleCat.name,true)],{hidden:[key('set_mini_game')],disabled:[key('heal_pet')]});await f.api.open('pet-manager');f.choose('Pet','a');
 assert.equal(f.button('Set Results'),undefined);assert.equal(f.button('Heal Pet').disabled,true);assert.equal(f.button('Satisfy Needs').disabled,false);
 f.button('Heal Pet').fire('click');await settle();assert.deepEqual(f.calls,[]);f.api.dispose();
});
test('Grow up offers the later stages of the selected pet and refuses an adult',async()=>{
 const kitten=row('k',femaleCat.breed+1,true,{age:0,adult:false,dependent:true,canSetAge:false,stage:'Newborn',mother:femaleCat.name,growUp:[{value:6,stage:'Infant'},{value:12,stage:'Kitten'}]});
 const f=fixture([row('a',maleCat.name,false,{stage:'Adult',growUp:[]}),kitten]);await f.api.open('pet-manager');
 f.choose('Pet','a');assert.deepEqual(f.input('Grow Up To').children.map(o=>o.textContent),['Already An Adult']);assert.equal(f.button('Grow Up').disabled,true);
 f.choose('Pet','k');assert.deepEqual(f.input('Grow Up To').children.map(o=>[o.value,o.textContent]),[['6','Infant (Growth 6)'],['12','Kitten (Growth 12, Independent)']]);assert.equal(f.button('Set Age').disabled,true,'Set age refuses a dependent');
 f.choose('Grow Up To','12');assert.equal(f.button('Grow Up').disabled,false);f.button('Grow Up').fire('click');await settle();assert.deepEqual(f.calls,[{action:'grow-up',petId:'k',value:12}]);f.api.dispose();
 const hidden=fixture([kitten],{hidden:[key('grow_up')]});await hidden.api.open('pet-manager');assert.equal(hidden.button('Grow Up'),undefined);hidden.api.dispose();
});
test('Retake picture sends the selected pet and Retake all pictures every pet out; hidden keys leave them out',async()=>{
 const f=fixture([row('a',maleCat.name,false),row('b',femaleCat.name,true)]);await f.api.open('pet-manager');
 assert.equal(f.button('Retake Picture').disabled,true,'needs a selected pet');assert.equal(f.button('Retake All Pictures').disabled,false);
 f.button('Retake All Pictures').fire('click');await settle();f.choose('Pet','b');f.button('Retake Picture').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'retake-pictures'},{action:'retake-picture',petId:'b'}]);f.api.dispose();
 const hidden=fixture([row('a',maleCat.name,false)],{hidden:[key('retake_picture'),key('retake_pictures')]});await hidden.api.open('pet-manager');assert.equal(hidden.button('Retake Picture'),undefined);assert.equal(hidden.button('Retake All Pictures'),undefined);hidden.api.dispose();
});

test('Stop pregnancy and Swap sex follow native eligibility and send only the selected pet',async()=>{
 const f=fixture([row('a',maleCat.name,false,{canSwapSex:true,canStopPregnancy:false}),row('b',femaleCat.name,true,{pregnant:true,canSwapSex:true,canStopPregnancy:true}),row('c',femaleShorthair.name,true,{pregnant:true,canSwapSex:false,canStopPregnancy:false})]);
 await f.api.open('pet-manager');assert.equal(f.button('Swap Sex').disabled,true,'no selection');
 f.choose('Pet','a');assert.equal(f.button('Swap Sex').disabled,false);f.button('Swap Sex').fire('click');await settle();
 f.choose('Pet','b');f.button('Swap Sex').fire('click');await settle();
 f.choose('Pet','c');assert.equal(f.button('Swap Sex').disabled,true);f.button('Swap Sex').fire('click');await settle();
 await openPregnancy(f);assert.equal(f.button('Stop Pregnancy').disabled,true,'no selection');
 f.choose('Pet','a');assert.equal(f.button('Stop Pregnancy').disabled,true);
 f.choose('Pet','b');assert.equal(f.button('Stop Pregnancy').disabled,false);f.button('Stop Pregnancy').fire('click');await settle();
 f.choose('Pet','c');assert.equal(f.button('Stop Pregnancy').disabled,true);f.button('Stop Pregnancy').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'swap-sex',petId:'a'},{action:'swap-sex',petId:'b'},{action:'stop-pregnancy',petId:'b'}]);f.api.dispose();
});

test('Stop pregnancy and Swap sex can each be hidden or disabled',async()=>{
 for(const mode of ['hidden','disabled']){
  const f=fixture([row('a',femaleCat.name,true,{pregnant:true,canSwapSex:true,canStopPregnancy:true})],{[mode]:[key('swap_sex'),key('stop_pregnancy')]});
  for(const label of ['Swap Sex','Stop Pregnancy']){
   if(label==='Swap Sex')await f.api.open('pet-manager');else await openPregnancy(f);
   f.choose('Pet','a');
   if(mode==='hidden')assert.ok(!f.button(label));else{assert.equal(f.button(label).disabled,true);f.button(label).fire('click');await settle();}
  }
  assert.deepEqual(f.calls,[]);f.api.dispose();
 }
});

test('translated Pet Manager and Breed controls preserve need indices, trait/game IDs, time steps and literal pet data',async()=>{
 const messages={'petManager.title':'Player tools','cheats.pet':'Selected animal','cheats.need':'Condition','cheats.needInput':'Condition amount','cheats.setNeed':'Change condition','cheats.need.fleas':'Parasites','cheats.trait':'Attribute','cheats.traitInput':'Attribute amount','cheats.setTrait':'Change attribute','cheats.miniGame':'Activity','cheats.wins':'Victories','cheats.gamesPlayed':'Attempts','cheats.setResults':'Change results','cheats.pregnancyProgress':'{elapsed}/{due} hours','cheats.advanceBy':'Elapsed step','cheats.step.hour6':'Six hours','cheats.speedPregnancy':'Advance pregnancy','dialog.closeWindow':'Leave tools'};
 const f=fixture([row('id:{a}','Pet <name> {value}',false),row('id:{b}',femaleCat.name,true,{pregnant:true,canFinishPregnancy:true,pregnancy:{elapsedSeconds:3600,dueSeconds:172800}})],{i18n:createBrowserI18n({messages})});await f.api.open('pet-manager');
 assert.equal(f.container.querySelectorAll('section').find(e=>e.getAttribute('role')==='dialog').getAttribute('aria-label'),'Player tools');
 assert.deepEqual(f.input('Selected animal').children.map(e=>[e.value,e.textContent]),[['','Choose A Pet'],['id:{a}','Pet <name> {value}'],['id:{b}',femaleCat.name]]);f.choose('Selected animal','id:{a}');
 assert.deepEqual(f.input('Condition').children.map(e=>e.value),['0','1','2','3','4','5','6','7']);assert.equal(f.input('Condition').children[5].textContent,'Parasites');f.choose('Condition','5');f.type('Condition amount',12);f.button('Change condition').fire('click');await settle();
 assert.equal(f.input('Attribute').children[0].textContent,'Liveliness');f.type('Attribute amount',51);f.button('Change attribute').fire('click');await settle();
 f.choose('Activity','1');f.type('Victories',2);f.type('Attempts',5);f.button('Change results').fire('click');await settle();
 await openPregnancy(f);f.choose('Selected animal','id:{b}');assert.ok(f.container.querySelectorAll('p').some(e=>e.textContent==='1/48 hours'));assert.equal(f.input('Elapsed step').children[1].textContent,'Six hours');f.choose('Elapsed step','21600');f.button('Advance pregnancy').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'set-need',petId:'id:{a}',need:5,value:12},{action:'set-trait',petId:'id:{a}',trait:0,value:51},{action:'set-mini-game',petId:'id:{a}',game:1,wins:2,played:5},{action:'speed-up-pregnancy',petId:'id:{b}',seconds:21600}]);f.input('Leave tools').fire('click');assert.equal(f.doc.activeElement,f.prior);f.api.dispose();
});

for(const [kind,title]of [['cheat','cheats.title'],['pet-manager','petManager.title']])test(kind+' uses its service catalog for the title and panel',async()=>{
 const f=fixture([],{i18n:createBrowserI18n({messages:{[title]:'Page title','cheats.refresh':'Page refresh'}})});
 f.cheats.i18n=createBrowserI18n({messages:{[title]:'Service title','cheats.refresh':'Service refresh','dialog.closeWindow':'Service close'}});await f.api.open(kind);
 assert.equal(f.container.querySelectorAll('section').find(e=>e.getAttribute('role')==='dialog').getAttribute('aria-label'),'Service title');assert.ok(f.button('Service refresh'));assert.equal(f.button('Page refresh'),undefined);assert.ok(kind==='cheat'?f.button('Unlock All'):f.input('Pet'),'English fallback remains available');f.input('Service close').fire('click');assert.equal(f.doc.activeElement,f.prior);f.api.dispose();
});

test('translated Pet Manager choices retain growth eligibility and exact payloads under policy',async()=>{
 const messages={'cheats.growTo':'Growth target','cheats.grow':'Advance growth','cheats.growthIndependent':'{stage}: {value}, on own','cheats.heal':'Recover','cheats.retakePictures':'Recapture all'};
 const f=fixture([row('a',maleCat.name,false),row('b',femaleCat.name,true),row('k',femaleCat.breed+1,true,{age:0,adult:false,dependent:true,canSetAge:false,growUp:[{value:12,stage:'Kitten {value}'}]})],{i18n:createBrowserI18n({messages}),hidden:[key('retake_pictures')],disabled:[key('heal_pet')]});await f.api.open('pet-manager');
 assert.equal(f.button('Recapture all'),undefined);f.choose('Pet','a');assert.equal(f.button('Recover').disabled,true);f.button('Recover').fire('click');assert.deepEqual(f.calls,[]);
 f.choose('Pet','k');assert.equal(f.input('Growth target').children[0].textContent,'Kitten {value}: 12, on own');assert.equal(f.button('Set Age').disabled,true);f.button('Advance growth').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'grow-up',petId:'k',value:12}]);f.api.dispose();
});

test('translated Cheat status formats preserve service messages and escaped-looking values as literal text',async()=>{
 const messages={'cheats.inventoryCount':'{available}/{total} {label}','cheats.ageWithStage':'Age {age}: {stage}','cheats.needValue':'{need}={value}','cheats.detailsWithNeeds':'{details}; {needs}','cheats.unavailable':'Tools unavailable','cheats.refresh':'Read tools'};
 const f=fixture([row('a','<script>{age}</script>',true,{stage:'Adult {age}',pregnant:true,pregnancy:{elapsedSeconds:7200,dueSeconds:172800}})],{i18n:createBrowserI18n({messages})});
 const state={ready:true,pets:[row('a','<script>{age}</script>',true,{stage:'Adult {age}',pregnant:true,pregnancy:{elapsedSeconds:7200,dueSeconds:172800}})],inventory:{toys:{available:2,total:8}}};f.cheats.snapshot=async()=>state;await f.api.open('cheat');
 const texts=()=>{const out=[];function visit(n){out.push(n.textContent);for(const c of n.children)visit(c);}visit(f.container);return out;};
 assert.ok(texts().includes('2/8 Toys'));
 await f.api.open('pet-manager');f.choose('Pet','a');assert.ok(!texts().includes('2/8 Toys'));
 assert.ok(texts().some(s=>s.includes('<script>{age}</script>')&&s.includes('Age 40: Adult {age}')&&s.includes('Energy=1')));assert.ok(!texts().some(text=>text.startsWith('Pregnant:')));
 state.message='native <message> {elapsed}';f.button('Read tools').fire('click');await settle();assert.ok(texts().includes(state.message));state.message='';state.ready=false;state.reason='';f.button('Read tools').fire('click');await settle();assert.ok(texts().includes('Tools unavailable'));state.reason='native reason {age}';f.button('Read tools').fire('click');await settle();assert.ok(texts().includes(state.reason));f.api.dispose();
});

// What the game says (browser-cheat-options.js) is shown from its record in the window's words: a result in the
// summary line, a reason there and in the Toy Case, and a refusal in the error
// line, whether it arrives as the refusal itself (the main runtime) or as an error with the record (the worker).
test('what the game says is in the window\'s words: results, reasons and refusals by their records, English for what the catalog leaves out, names as given',async()=>{
 const name=maleCat.name+' <b>{value}</b>',kept=key=>browserCheatSaid('message','cheats.result.keep',{result:{key,values:{name}}});
 const messages={'cheats.result.healed':'Cured: {name}.','cheats.refusal.start':'Play first.','cheats.refusal.notOut':'Not out now.','cheats.refusal.noLighting':'No light here.'};
 const room={id:'arabia',name:'Arabia',time:{supported:false,mode:'default',choices:[],...browserCheatSaid('reason','cheats.refusal.noLighting')},weather:{supported:false,mode:'natural',choices:[],...browserCheatSaid('reason','cheats.refusal.noWeather')}};
 const ready={ready:true,pets:[row('a',name,false)],inventory:{ready:false,...browserCheatSaid('reason','cheats.refusal.caseNotReady')},room};
 const texts=f=>{const out=[];const visit=n=>{out.push(n.textContent);for(const c of n.children)visit(c);};visit(f.container);return out;};
 const line=(f,role)=>f.container.querySelectorAll('p').find(e=>e.getAttribute('role')===role).textContent;
 for(const [i18n,words]of [[createBrowserI18n({messages}),{healed:`Cured: ${name}. Use File > Save Petz to keep the change.`,start:'Play first.',notOut:'Not out now.',lighting:'No light here.'}],
  [undefined,{healed:`${name}'s sickness has been cleared. Use File > Save Petz to keep the change.`,start:'Start the game before using cheats.',notOut:'Choose a pet that is currently out in the game.',lighting:'This room does not support day/night lighting.'}]]){
  let state={ready:false,pets:[],inventory:{},...browserCheatSaid('reason','cheats.refusal.start')};
  const f=fixture([],{i18n});f.cheats.snapshot=async()=>state;
  f.cheats.apply=async request=>{f.calls.push(request);
   if(request.action==='heal')return{...ready,...kept('cheats.result.healed')};
   if(request.action==='satisfy-needs')throw new BrowserCheatRefusal('cheats.refusal.notOut');
   // As the worker's error reaches the page: its message as the game wrote it, and the record.
   if(request.action==='reset-neglect')throw Object.assign(Error('as written'),{name:'BrowserCheatRefusal',said:{message:{key:'cheats.refusal.notOwned',values:{}}}});
   throw Error('native <b>{name}</b>');};
  await f.api.open('cheat');assert.equal(line(f,'status'),words.start);
  state=ready;f.button('Refresh').fire('click');await settle();
  assert.ok(texts(f).includes('The native toy Case is not ready.'),'a reason the injected catalog leaves out is English');assert.ok(!texts(f).includes(words.lighting));assert.ok(!texts(f).includes('This room has no supported weather effects.'));
  await f.api.open('pet-manager');assert.ok(!texts(f).includes('The native toy Case is not ready.'));
  f.choose('Pet','a');f.button('Heal Pet').fire('click');await settle();assert.equal(line(f,'status'),words.healed);assert.ok(texts(f).includes(name),'the name in the pet list');
  f.button('Satisfy Needs').fire('click');await settle();assert.equal(line(f,'alert'),words.notOut);
  f.button('Reset Neglect').fire('click');await settle();assert.equal(line(f,'alert'),'Choose a pet you have, out in the game or in the Case.','the record, not the written message');
  f.button('Retake Picture').fire('click');await settle();assert.equal(line(f,'alert'),'native <b>{name}</b>','an error without a record keeps its words');
  assert.deepEqual(f.calls.map(r=>r.action),['heal','satisfy-needs','reset-neglect','retake-picture']);f.api.dispose();
 }
});

for(const [kind,topic]of [['cheat','cheat-options'],['pet-manager','pet-manager']])test(kind+' opens its own Help page and closes from the caption',async()=>{
 const asked=[],f=fixture([row('a',maleCat.name,false)],{help:(page,dialog)=>asked.push([page,dialog])});await f.api.open(kind);
 const dialog=f.overlay().children.find(e=>e.getAttribute('role')==='dialog'),texts=[];const visit=n=>{texts.push(n.textContent);for(const c of n.children)visit(c);};visit(dialog);
 assert.ok(f.button('Close'));if(kind==='pet-manager')assert.ok(texts.includes('Use File > Save Petz to keep pet changes.'));
 // The explanations are in the window's Help page.
 for(const moved of ['Neglect makes the pet','Restore brings back','Stop pregnancy removes','These work on a pregnancy','Changes apply immediately'])assert.ok(!texts.some(text=>text.startsWith(moved)),moved);
 // No row for Help alone: Refresh at the left of the window's last row of buttons, Help at its right end, both of
 // the classic size; that row comes last, after the error line, as the window's footer.
 const help=f.button('Help'),last=help.parentElement,rows=last.parentElement.children;
 assert.deepEqual(last.children.map(e=>[e.textContent,e.style.height,e.style.minWidth]),[['Refresh','23px','75px'],['Close','23px','75px'],['Help','23px','75px']]);
 assert.deepEqual([last.style.display,last.style.gap,f.button('Close').style.marginLeft,last.dataset.windowFooter],['flex','6px','auto','true']);assert.deepEqual([rows.at(-1),rows.at(-2).getAttribute('role')],[last,'alert']);
 help.fire('click');assert.deepEqual(asked,[[topic,dialog]]);assert.ok(f.overlay(),'Help leaves the window open');
 f.input('Close window').fire('click');assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);f.api.dispose();
});
