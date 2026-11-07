import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../web/browser-options-panels.js';
// The Cheat Options panel's groups, per-action control keys and exact requests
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
const row=(id,name,female,extra={})=>({id,name,female,species:'cat',adult:true,spayed:false,pregnant:false,raisingLitter:false,certificate:false,age:40,canSetAge:true,canFinishPregnancy:false,needs:[1,2,3,4,5,6,7,8],personality,miniGames:games,...extra});
function fixture(rows,{hidden=[],disabled=[]}={}){
 const f=dom(),calls=[];
 const cheats={snapshot:async()=>({ready:true,pets:rows,inventory:{}}),apply:async value=>{calls.push(value);return cheats.snapshot();},control:key=>({hidden:hidden.includes(key),allowed:!hidden.includes(key)&&!disabled.includes(key)})};
 const api=createBrowserOptionsPanels({container:f.container,debug:{},sound:{},cheats,reset:async()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea')??[];
 const button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 const choose=(name,value)=>{input(name).value=value;input(name).fire('change');},type=(name,value)=>{input(name).value=String(value);input(name).fire('input');};
 const legends=()=>{const out=[];const visit=n=>{for(const c of n.children){if(c.tag==='legend')out.push(c.textContent);visit(c);}};visit(overlay());return out;};
 return{...f,api,calls,cheats,button,input,choose,type,legends};
}
const key=name=>'menu.options.cheat_options.'+name;

test('category tabs support keyboard navigation without resetting the selected pet or running actions',async()=>{
 const f=fixture([row('a','Pouncer',false)]);await f.api.open('cheat');f.choose('Pet','a');
 const tabs=f.container.querySelectorAll('button').filter(n=>n.getAttribute('role')==='tab'),panels=f.container.querySelectorAll('div').filter(n=>n.dataset.cheatPanel);
 assert.deepEqual(tabs.map(n=>n.textContent),['Pets','Toys','Rooms']);assert.deepEqual(panels.map(n=>n.hidden),[false,true,true]);
 tabs[0].fire('keydown',{key:'End'});assert.equal(f.doc.activeElement,tabs[2]);assert.deepEqual(panels.map(n=>n.hidden),[true,true,false]);
 tabs[2].fire('keydown',{key:'ArrowRight'});assert.equal(f.doc.activeElement,tabs[0]);assert.equal(f.input('Pet').value,'a');assert.deepEqual(f.calls,[]);
 assert.deepEqual(tabs.map(n=>n.tabIndex),[0,-1,-1]);f.api.dispose();
});

test('room dropdowns apply immediately without a pet and preserve the selected category',async()=>{
 const f=fixture([]);let room={id:'backYard',name:'Back Yard',weather:{supported:true,enabled:true,mode:'natural',active:'clear',choices:[{value:'natural'},{value:'rain'}]},time:{supported:true,mode:'default',choices:[{value:'default'},{value:'night'}]}};
 f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{},room});f.cheats.apply=async request=>{f.calls.push(request);room[request.action==='set-room-weather'?'weather':'time'].mode=request.mode;return f.cheats.snapshot();};
 await f.api.open('cheat');const tab=f.container.querySelectorAll('button').find(n=>n.dataset.cheatTab==='rooms');tab.fire('click');f.choose('Weather','rain');await settle();f.choose('Time of day','night');await settle();
 assert.deepEqual(f.calls,[{action:'set-room-weather',roomId:'backYard',mode:'rain'},{action:'set-room-time',roomId:'backYard',mode:'night'}]);assert.equal(tab.getAttribute('aria-selected'),'true');assert.equal(f.input('Pet').value,'');assert.equal(f.input('Weather').value,'rain');
 room.weather.enabled=false;await f.button('Refresh').fire('click');await settle();assert.equal(f.input('Weather').children.find(n=>n.value==='rain').disabled,true);f.choose('Weather','rain');await settle();assert.equal(f.calls.length,2);f.choose('Weather','natural');await settle();assert.equal(f.calls.at(-1).mode,'natural');f.api.dispose();
});

test('unsupported, hidden and disabled room controls cannot send a cheat',async()=>{
 for(const policy of [{hidden:[key('room_weather')]},{disabled:[key('room_weather')]},{}]){
  const f=fixture([],policy);await f.api.open('cheat');if(policy.hidden)assert.equal(f.input('Weather'),undefined);else{assert.equal(f.input('Weather').disabled,true);f.choose('Weather','rain');}assert.deepEqual(f.calls,[]);f.api.dispose();
 }
});
test('Cheat Options separates pet, toy and room groups; pet values fill from the selected pet',async()=>{
 const f=fixture([row('a','Pouncer',false),row('b','Jeep',true)]);await f.api.open('cheat');assert.deepEqual(f.legends(),['Pet','Pregnancy','Pair (Love / Pregnant)','Toy Case','Room access','Weather','Time of day']);
 for(const label of ['Set need','Set trait','Spay / neuter','Award certificate','Set results','Speed up pregnancy','Love','Make pregnant'])assert.equal(f.button(label).disabled,true,label);
 f.choose('Pet','a');assert.equal(f.input('Need value (0–100)').value,'1');f.choose('Need','5');assert.equal(f.input('Need value (0–100)').value,'6');
 assert.equal(f.input('Trait value (0–100)').value,'40');f.choose('Personality trait','1');assert.equal(f.input('Trait value (0–100)').value,'');assert.equal(f.button('Set trait').disabled,true,'categorical trait');
 assert.deepEqual([f.input('Wins').value,f.input('Games played').value],['1','2']);assert.deepEqual(f.input('Partner').children.map(o=>o.value),['','b']);f.api.dispose();
});
test('each pet and pair action sends its exact request',async()=>{
 const f=fixture([row('a','Pouncer',false),row('b','Jeep',true,{pregnant:true,canFinishPregnancy:true,canSetAge:false,pregnancy:{elapsedSeconds:3600,dueSeconds:172800}}),row('c','Tom',false,{species:'dog'})]);await f.api.open('cheat');
 f.choose('Pet','a');assert.deepEqual(f.input('Partner').children.map(o=>o.value),['','b'],'same species, other sex');
 f.choose('Need','3');f.type('Need value (0–100)',0);f.button('Set need').fire('click');await settle();
 f.type('Trait value (0–100)',77);f.button('Set trait').fire('click');await settle();
 f.button('Spay / neuter').fire('click');await settle();f.button('Award certificate').fire('click');await settle();
 f.choose('Mini-game','1');f.type('Wins',3);f.type('Games played',2);assert.equal(f.button('Set results').disabled,true,'wins above played');f.type('Games played',9);f.button('Set results').fire('click');await settle();
 f.choose('Partner','b');f.button('Love').fire('click');await settle();assert.equal(f.button('Make pregnant').disabled,true,'mother already pregnant');
 f.choose('Pet','b');f.choose('Advance by','86400');f.button('Speed up pregnancy').fire('click');await settle();f.button('Finish current pregnancy').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'set-need',petId:'a',need:3,value:0},{action:'set-trait',petId:'a',trait:0,value:77},{action:'spay',petId:'a'},{action:'award-certificate',petId:'a'},{action:'set-mini-game',petId:'a',game:1,wins:3,played:9},{action:'love',petId:'a',partnerId:'b'},{action:'speed-up-pregnancy',petId:'b',seconds:86400},{action:'finish-pregnancy',petId:'b'}]);
 f.api.dispose();
});
test('Make pregnant needs an unpregnant mother; Speed up never offers a step that would make the litter due',async()=>{
 const f=fixture([row('a','Pouncer',false),row('b','Jeep',true),row('d','Mia',true,{pregnant:true,canFinishPregnancy:true,pregnancy:{elapsedSeconds:150000,dueSeconds:172800}})]);await f.api.open('cheat');
 f.choose('Pet','a');f.choose('Partner','b');f.button('Make pregnant').fire('click');await settle();assert.deepEqual(f.calls.at(-1),{action:'make-pregnant',petId:'a',partnerId:'b'});
 f.choose('Pet','d');f.choose('Advance by','3600');assert.equal(f.button('Speed up pregnancy').disabled,false);f.choose('Advance by','43200');assert.equal(f.button('Speed up pregnancy').disabled,true);f.api.dispose();
});
test('PETZ_UI_HIDDEN leaves an action out and PETZ_UI_DISABLED keeps it disabled',async()=>{
 const f=fixture([row('a','Pouncer',false),row('b','Jeep',true)],{hidden:[key('make_pregnant'),key('set_mini_game')],disabled:[key('love'),key('heal_pet')]});await f.api.open('cheat');f.choose('Pet','a');f.choose('Partner','b');
 assert.equal(f.button('Make pregnant'),undefined);assert.equal(f.button('Set results'),undefined);assert.equal(f.button('Love').disabled,true);assert.equal(f.button('Heal pet').disabled,true);assert.equal(f.button('Satisfy needs').disabled,false);
 f.button('Love').fire('click');await settle();assert.deepEqual(f.calls,[]);f.api.dispose();
});
test('Grow up offers the later stages of the selected pet and refuses an adult',async()=>{
 const kitten=row('k','Kit',true,{age:0,adult:false,dependent:true,canSetAge:false,stage:'Newborn',mother:'Jeep',growUp:[{value:6,stage:'Infant'},{value:12,stage:'Kitten'}]});
 const f=fixture([row('a','Pouncer',false,{stage:'Adult',growUp:[]}),kitten]);await f.api.open('cheat');
 f.choose('Pet','a');assert.deepEqual(f.input('Grow up to').children.map(o=>o.textContent),['Already an adult']);assert.equal(f.button('Grow up').disabled,true);
 f.choose('Pet','k');assert.deepEqual(f.input('Grow up to').children.map(o=>[o.value,o.textContent]),[['6','Infant (growth 6)'],['12','Kitten (growth 12, independent)']]);assert.equal(f.button('Set age').disabled,true,'Set age refuses a dependent');
 f.choose('Grow up to','12');assert.equal(f.button('Grow up').disabled,false);f.button('Grow up').fire('click');await settle();assert.deepEqual(f.calls,[{action:'grow-up',petId:'k',value:12}]);f.api.dispose();
 const hidden=fixture([kitten],{hidden:[key('grow_up')]});await hidden.api.open('cheat');assert.equal(hidden.button('Grow up'),undefined);hidden.api.dispose();
});
test('Retake picture sends the selected pet and Retake all pictures every pet out; hidden keys leave them out',async()=>{
 const f=fixture([row('a','Pouncer',false),row('b','Jeep',true)]);await f.api.open('cheat');
 assert.equal(f.button('Retake picture').disabled,true,'needs a selected pet');assert.equal(f.button('Retake all pictures').disabled,false);
 f.button('Retake all pictures').fire('click');await settle();f.choose('Pet','b');f.button('Retake picture').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'retake-pictures'},{action:'retake-picture',petId:'b'}]);f.api.dispose();
 const hidden=fixture([row('a','Pouncer',false)],{hidden:[key('retake_picture'),key('retake_pictures')]});await hidden.api.open('cheat');assert.equal(hidden.button('Retake picture'),undefined);assert.equal(hidden.button('Retake all pictures'),undefined);hidden.api.dispose();
});

test('Stop pregnancy and Swap sex follow native eligibility and send only the selected pet',async()=>{
 const f=fixture([row('a','Pouncer',false,{canSwapSex:true,canStopPregnancy:false}),row('b','Jeep',true,{pregnant:true,canSwapSex:true,canStopPregnancy:true}),row('c','Delivering',true,{pregnant:true,canSwapSex:false,canStopPregnancy:false})]);await f.api.open('cheat');
 for(const label of ['Stop pregnancy','Swap sex'])assert.equal(f.button(label).disabled,true,'no selection');
 f.choose('Pet','a');assert.equal(f.button('Stop pregnancy').disabled,true);assert.equal(f.button('Swap sex').disabled,false);
 f.button('Swap sex').fire('click');await settle();
 f.choose('Pet','b');assert.equal(f.button('Stop pregnancy').disabled,false);f.button('Stop pregnancy').fire('click');await settle();
 f.button('Swap sex').fire('click');await settle();
 f.choose('Pet','c');for(const label of ['Stop pregnancy','Swap sex']){assert.equal(f.button(label).disabled,true);f.button(label).fire('click');}await settle();
 assert.deepEqual(f.calls,[{action:'swap-sex',petId:'a'},{action:'stop-pregnancy',petId:'b'},{action:'swap-sex',petId:'b'}]);f.api.dispose();
});

test('Stop pregnancy and Swap sex can each be hidden or disabled',async()=>{
 for(const [hidden,disabled]of [['stop_pregnancy','swap_sex'],['swap_sex','stop_pregnancy']]){
  const labels={stop_pregnancy:'Stop pregnancy',swap_sex:'Swap sex'},f=fixture([row('a','Jeep',true,{pregnant:true,canSwapSex:true,canStopPregnancy:true})],{hidden:[key(hidden)],disabled:[key(disabled)]});await f.api.open('cheat');f.choose('Pet','a');
  assert.equal(f.button(labels[hidden]),undefined);assert.equal(f.button(labels[disabled]).disabled,true);f.button(labels[disabled]).fire('click');await settle();assert.deepEqual(f.calls,[]);f.api.dispose();
 }
});

test('pet limit saves a restart-only preference without applying any native cheat',async()=>{
 const f=fixture([]),saved=[];let next=2;
 f.cheats.petLimit={snapshot:()=>({current:2,next,pending:next!==2}),set:value=>{saved.push(value);next=value;return f.cheats.petLimit.snapshot();}};
 await f.api.open('cheat');assert.equal(f.input('Maximum pets out (2–10)').value,'2');
 f.choose('Maximum pets out (2–10)','10');f.button('Save pet limit').fire('click');await settle();
 assert.deepEqual(saved,[10]);assert.deepEqual(f.calls,[]);assert.equal(f.cheats.petLimit.snapshot().current,2);assert.equal(f.input('Maximum pets out (2–10)').value,'10');f.api.dispose();
});
test('pet limit policy hides or disables both selection and save, including synthetic click',async()=>{
 for(const mode of ['hidden','disabled']){
  const f=fixture([],{[mode]:[key('max_pets')]});f.cheats.petLimit={snapshot:()=>({current:4,next:4,pending:false}),set:()=>assert.fail('restricted write')};await f.api.open('cheat');
  if(mode==='hidden'){assert.equal(f.input('Maximum pets out (2–10)'),undefined);assert.equal(f.button('Save pet limit'),undefined);}
  else{assert.equal(f.input('Maximum pets out (2–10)').disabled,true);assert.equal(f.button('Save pet limit').disabled,true);f.button('Save pet limit').fire('click');await settle();}
  f.api.dispose();
 }
});
test('litter size is local to Make pregnant; Natural and Love retain original request shapes',async()=>{
 const f=fixture([row('a','Pouncer',false),row('b','Jeep',true)]);await f.api.open('cheat');f.choose('Pet','a');f.choose('Partner','b');
 assert.deepEqual(f.input('Litter size').children.map(o=>o.value),['','1','2','3','4']);
 f.choose('Litter size','3');f.button('Love').fire('click');await settle();f.button('Make pregnant').fire('click');await settle();
 f.choose('Litter size','');f.button('Make pregnant').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'love',petId:'a',partnerId:'b'},{action:'make-pregnant',petId:'a',partnerId:'b',litterSize:3},{action:'make-pregnant',petId:'a',partnerId:'b'}]);f.api.dispose();
});

test('failed pet-limit persistence reports error without claiming a saved next limit',async()=>{
 const f=fixture([]);f.cheats.petLimit={snapshot:()=>({current:2,next:2,pending:false}),set:()=>{throw Error('quota denied');}};
 await f.api.open('cheat');f.choose('Maximum pets out (2–10)','10');f.button('Save pet limit').fire('click');await settle();
 const texts=[];const visit=node=>{texts.push(node.textContent??'');for(const child of node.children)visit(child);};visit(f.container);
 assert.ok(texts.includes('quota denied'));assert.ok(texts.some(text=>text.startsWith('Current game: 2. Next game: 2.')));assert.ok(texts.every(text=>!text.includes('Saved for the next game.')));assert.deepEqual(f.calls,[]);f.api.dispose();
});
test('litter selection follows Make pregnant restrictions and rejects an altered unsupported choice',async()=>{
 for(const mode of ['hidden','disabled']){const f=fixture([row('a','Pouncer',false),row('b','Jeep',true)],{[mode]:[key('make_pregnant')]});await f.api.open('cheat');f.choose('Pet','a');f.choose('Partner','b');if(mode==='hidden')assert.equal(f.input('Litter size'),undefined);else assert.equal(f.input('Litter size').disabled,true);f.api.dispose();}
 const f=fixture([row('a','Pouncer',false),row('b','Jeep',true)]);await f.api.open('cheat');f.choose('Pet','a');f.choose('Partner','b');f.choose('Litter size','5');assert.equal(f.button('Make pregnant').disabled,true);f.button('Make pregnant').fire('click');await settle();assert.deepEqual(f.calls,[]);f.api.dispose();
});
