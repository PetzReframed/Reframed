import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {BrowserCheatRefusal} from '../../web/petz/browser-cheat-options.js';
// Cheat Options > Rooms > Room items (browser-cheat-room-items-panel.js): the drop-down of the room's items, Bring with
// the reason it is off, the request it sends, the worded refusals and the control key. The DOM double is the one of
// browser-cheat-hosts-panel.test.mjs.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root};
}
const item=(id,more={})=>({id,name:id,gift:false,allowed:true,reason:null,...more});
const noHosts={choices:[],hosts:[],current:null,visits:{mostAtOnce:1,withManyPets:false},call:{allowed:false,reason:'noHosts'},send:{allowed:false,reason:'noHosts'}};
const place=(id,name,items)=>({id,name,time:{supported:false,choices:[]},weather:{supported:false,choices:[]},hosts:noHosts,items:{items}});
function fixture(room,{hidden=[],disabled=[]}={}){
 const f=dom(),calls=[];let state={ready:true,pets:[],inventory:{},room};
 const cheats={snapshot:async()=>state,apply:async value=>{calls.push(value);return state;},control:key=>({hidden:hidden.includes(key),allowed:!hidden.includes(key)&&!disabled.includes(key)})};
 const api=createBrowserOptionsPanels({container:f.container,debug:{},sound:{},cheats,reset:async()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea,span,p,legend')??[];
 const button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),field=name=>all().find(e=>e.getAttribute?.('aria-label')===name);
 const group=()=>all().find(e=>e.tag==='legend'&&e.textContent==='Room Items')?.parentElement??null,why=()=>group().querySelectorAll('span').find(e=>e.id==='cheat-room-item-reason').textContent;
 const rooms=()=>f.container.querySelectorAll('button').find(n=>n.dataset.cheatTab==='rooms').fire('click');
 const refresh=async value=>{state=value;await button('Refresh').fire('click');await settle();};
 const said=role=>f.container.querySelectorAll('p').find(e=>e.getAttribute('role')===role).textContent;
 return{...f,api,calls,cheats,button,field,group,why,rooms,refresh,said,choose:id=>{field('Item').value=id;field('Item').fire('change');}};
}
const KEY='menu.options.cheat_options.room_item';
const west=()=>place('wildWest','Wild West',[item('Longhorn Skull'),item('Desert Tortoise'),item('Tumbleweedz')]);

test('the Rooms tab lists the room\'s items and Bring sends the chosen one of the current room',async()=>{
 const f=fixture(west());await f.api.open('cheat');f.rooms();
 assert.equal(f.group().parentElement.dataset.cheatPanel,'rooms');
 assert.deepEqual(f.field('Item').children.map(o=>[o.value,o.textContent]),[['Longhorn Skull','Longhorn Skull'],['Desert Tortoise','Desert Tortoise'],['Tumbleweedz','Tumbleweedz']]);
 assert.equal(f.field('Item').value,'Longhorn Skull');assert.equal(f.field('Item').disabled,false);assert.equal(f.button('Bring').disabled,false);assert.equal(f.why(),'');assert.equal(f.button('Bring').getAttribute('aria-describedby'),'cheat-room-item-reason');
 f.choose('Tumbleweedz');await f.button('Bring').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'bring-room-item',roomId:'wildWest',itemId:'Tumbleweedz'}]);assert.equal(f.said('status'),'Tumbleweedz is in the room.');assert.equal(f.field('Item').value,'Tumbleweedz','the choice is kept');
 // The game refuses an item that cannot come now: the sentence stays beside Bring until the choice or the room's state changes.
 f.cheats.apply=async value=>{f.calls.push(value);throw Error('present');};f.choose('Desert Tortoise');assert.equal(f.button('Bring').disabled,false);await f.button('Bring').fire('click');await settle();
 assert.deepEqual(f.calls.at(-1),{action:'bring-room-item',roomId:'wildWest',itemId:'Desert Tortoise'});assert.equal(f.why(),'The room has one Desert Tortoise at a time, and it is here.');assert.equal(f.said('alert'),'The room has one Desert Tortoise at a time, and it is here.');
 f.choose('Longhorn Skull');assert.equal(f.why(),'');f.choose('Desert Tortoise');assert.equal(f.why(),'','a new choice asks again');
 await f.button('Bring').fire('click');await settle();assert.equal(f.why(),'The room has one Desert Tortoise at a time, and it is here.');await f.refresh({ready:true,pets:[],inventory:{},room:west()});assert.equal(f.why(),'','a refreshed panel asks again');
 // What Bring does is in the Help page of Cheat Options (web/content/help/cheat-options.md), not in the window.
 assert.ok(!f.group().querySelectorAll('p').some(e=>e.textContent.startsWith('Bring makes the chosen item come now')));
 f.api.dispose();
});

test('a gift says a host brings it; the game shows its own name for a toy; every reason has its sentence',async()=>{
 const arabia=reason=>place('arabia','Arabia',[item('Genie Lamp'),item('ScarabA',{gift:true,allowed:!reason,reason:reason??null})]);
 const f=fixture(arabia());await f.api.open('cheat');f.rooms();
 assert.deepEqual(f.field('Item').children.map(o=>o.textContent),['Genie Lamp','ScarabA (A Host Brings It)']);
 f.choose('ScarabA');await f.button('Bring').fire('click');await settle();assert.deepEqual(f.calls,[{action:'bring-room-item',roomId:'arabia',itemId:'ScarabA'}]);assert.equal(f.said('status'),'A host is on the way with ScarabA.');
 for(const [reason,text]of [['host.policy','A host brings this item. Hosts Options is set to No hosts for this room.'],['host.allOff','A host brings this item. Disable all hosts is on in Hosts Options.'],
   ['host.localFiles','A host brings this item. This room\'s other hosts are switched off in File > File Manager (the Hosts folder).'],['host.noHosts','A host brings this item. No hosts visit this room.']]){
  await f.refresh({ready:true,pets:[],inventory:{},room:arabia(reason)});f.choose('ScarabA');assert.equal(f.button('Bring').disabled,true,reason);assert.equal(f.why(),text);}
 await f.refresh({ready:true,pets:[],inventory:{},room:place('snowScene','Snow Scene',[item('Carrot Seeds',{name:'Carrot'})])});
 assert.deepEqual(f.field('Item').children.map(o=>[o.value,o.textContent]),[['Carrot Seeds','Carrot']]);await f.button('Bring').fire('click');await settle();assert.deepEqual(f.calls.at(-1),{action:'bring-room-item',roomId:'snowScene',itemId:'Carrot Seeds'});assert.equal(f.said('status'),'Carrot is in the room.');
 await f.refresh({ready:true,pets:[],inventory:{},room:place('backYard','Back Yard',[item('Butterfly')])});
 for(const [reason,text]of [['changing','The room is changing.'],['miniGame','Items do not come during a mini-game.'],['full','As many of these as the room lets in are here.'],
   ['host.pets','A host brings this item. Hosts do not come while more than two pets are here (Hosts visit even with many pets out is off in Hosts Options).']]){
  f.cheats.apply=async()=>{throw Error(reason);};await f.button('Bring').fire('click');await settle();assert.equal(f.why(),text);assert.equal(f.said('alert'),text);}
 f.api.dispose();
});

test('a room without items, the Editor and a game that is not running offer nothing and say so',async()=>{
 const f=fixture(place('kitchen','Kitchen',[]));await f.api.open('cheat');f.rooms();
 assert.deepEqual(f.field('Item').children.map(o=>[o.value,o.textContent]),[['','This Room Brings No Items Of Its Own']]);assert.equal(f.field('Item').disabled,true);assert.equal(f.button('Bring').disabled,true);assert.equal(f.why(),'This room brings no items of its own.');
 await f.refresh({ready:true,pets:[],inventory:{},room:null});assert.equal(f.field('Item').disabled,true);assert.equal(f.button('Bring').disabled,true);assert.equal(f.why(),'The Editor and custom playscenes bring no items of their own.');
 await f.refresh({ready:false,reason:'Start the game before using cheats.',pets:[],inventory:null,room:null});assert.equal(f.button('Bring').disabled,true);assert.equal(f.why(),'');
 // A room change refills the list.
 await f.refresh({ready:true,pets:[],inventory:{},room:west()});assert.equal(f.field('Item').children.length,3);assert.equal(f.field('Item').value,'Longhorn Skull');assert.equal(f.button('Bring').disabled,false);
 f.button('Bring').fire('click');await settle();assert.equal(f.calls.length,1);f.api.dispose();
});

test('a refusal from the game is worded; other errors keep their words',async()=>{
 const f=fixture(west());await f.api.open('cheat');f.rooms();
 for(const [code,text]of [['present','The room has one Longhorn Skull at a time, and it is here.'],['changing','The room is changing.'],['changed','The room’s items changed. Try again.'],['unavailable','The item could not be made.'],
   ['host.noArrival','A host brings this item. The host could not come.'],['host.present','A host brings this item. One host visits at a time (Most hosts at once is 1 in Hosts Options).'],['The game is busy. Try again when the current operation finishes.','The game is busy. Try again when the current operation finishes.']]){
  f.cheats.apply=async()=>{throw Error(code);};await f.button('Bring').fire('click');await settle();assert.equal(f.said('alert'),text,code);}
 // A refusal of the cheat service itself is said by its record (browser-cheat-options.js).
 f.cheats.apply=async()=>{throw new BrowserCheatRefusal('cheats.refusal.busy');};await f.button('Bring').fire('click');await settle();assert.equal(f.said('alert'),'The game is busy. Try again when the current operation finishes.');
 f.api.dispose();
});

test('room_item hides the group or keeps Bring off with its reason',async()=>{
 const hidden=fixture(west(),{hidden:[KEY]});await hidden.api.open('cheat');hidden.rooms();assert.equal(hidden.group(),null);assert.equal(hidden.field('Item'),undefined);assert.equal(hidden.button('Bring'),undefined);hidden.api.dispose();
 const disabled=fixture(west(),{disabled:[KEY]});await disabled.api.open('cheat');disabled.rooms();
 assert.equal(disabled.field('Item').disabled,true);assert.equal(disabled.button('Bring').disabled,true);assert.equal(disabled.why(),'Disabled for this game.');disabled.button('Bring').fire('click');await settle();assert.deepEqual(disabled.calls,[]);disabled.api.dispose();
});
