import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {BrowserCheatRefusal} from '../../web/petz/browser-cheat-options.js';
// Cheat Options > Rooms > Hosts (browser-cheat-hosts-panel.js): the line, the drop-down, Call and Send back with
// their reasons, the control keys and the live line. The DOM double is the one of browser-cheat-panel.test.mjs.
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
const buttons=(call,send)=>({call:{allowed:!call,reason:call??null},send:{allowed:!send,reason:send??null}});
// The room snapshot's hosts part (browser-cheat-hosts.js status): one host here, or none, at Most hosts at once 1.
const own=host=>({...host,send:{allowed:host.state==='present'&&!host.held,reason:host.state!=='present'?host.state:host.held?'held':null}});
const arabia=(current=null,extra={})=>({id:'arabia',name:'Arabia',time:{supported:false,choices:[]},weather:{supported:false,choices:[]},hosts:{choices:[{id:'arabia-dog',species:'dog'},{id:'arabia-cat',species:'cat'}],hosts:current?[own(current)]:[],current:current?own(current):null,visits:{mostAtOnce:1,withManyPets:false},...buttons(current?'present':null,current?(current.state==='present'?null:current.state):'none'),...extra}});
function fixture(room,{hidden=[],disabled=[],live=false}={}){
 const f=dom(),calls=[],snapshots=[],polls=[];let state={ready:true,pets:[],inventory:{},room};
 const cheats={snapshot:async()=>{snapshots.push(1);return state;},apply:async value=>{calls.push(value);return state;},control:key=>({hidden:hidden.includes(key),allowed:!hidden.includes(key)&&!disabled.includes(key)})};
 if(live)cheats.hostStatus=async()=>{polls.push(1);return{room:state.room?{id:state.room.id,name:state.room.name}:null,hosts:state.room?.hosts??null,visits:state.room?.hosts?.visits??{mostAtOnce:1,withManyPets:false}};};
 const api=createBrowserOptionsPanels({container:f.container,debug:{},sound:{},cheats,reset:async()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea,span,p,legend')??[];
 const button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),field=name=>all().find(e=>e.getAttribute?.('aria-label')===name);
 const host=()=>{const legend=all().find(e=>e.tag==='legend'&&e.textContent==='Hosts');return legend?.parentElement??null;},hasHosts=()=>host()!==null;
 const texts=()=>host().querySelectorAll('p,span').map(e=>e.textContent);
 const rooms=()=>f.container.querySelectorAll('button').find(n=>n.dataset.cheatTab==='rooms').fire('click');
 return{...f,api,calls,snapshots,polls,cheats,button,field,host,hasHosts,texts,rooms,set:value=>{state=value;},state:()=>state};
}
const key=name=>'menu.options.cheat_options.'+name;

test('the Rooms tab shows the room\'s host now, names the hosts in the drop-down and says why a button is off',async()=>{
 const f=fixture(arabia());await f.api.open('cheat');f.rooms();
 assert.ok(f.hasHosts(),'a Hosts group on the Rooms tab');assert.equal(f.host().parentElement.dataset.cheatPanel,'rooms');
 assert.deepEqual(f.field('Host').children.map(o=>[o.value,o.textContent]),[['arabia-dog','Jones (Mutt)'],['arabia-cat','Pharoah (Siamese)']]);
 assert.equal(f.texts()[0],'No host is here.');assert.equal(f.button('Call').disabled,false);assert.equal(f.button('Send Back').disabled,true);
 assert.ok(f.texts().includes('No host is here.'),'Send back says why');assert.equal(f.button('Send Back').getAttribute('aria-describedby'),'cheat-host-send-reason');
 for(const [state,line,reason]of [['arriving','Pharoah (Siamese) is arriving.','Pharoah (Siamese) is still arriving.'],['present','Pharoah (Siamese) is here.',null],['leaving','Pharoah (Siamese) is leaving.','Pharoah (Siamese) is already leaving.']]){
  f.set({ready:true,pets:[],inventory:{},room:arabia({id:'arabia-cat',state,held:false})});await f.button('Refresh').fire('click');await settle();
  assert.equal(f.texts()[0],line);assert.equal(f.button('Call').disabled,true);assert.ok(f.texts().includes('One host visits at a time (Most hosts at once is 1 in Hosts Options).'));
  assert.equal(f.button('Send Back').disabled,reason!==null);if(reason)assert.ok(f.texts().includes(reason),reason);
 }
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,{choices:[],...buttons('noHosts','noHosts')})});await f.button('Refresh').fire('click');await settle();
 assert.deepEqual(f.field('Host').children.map(o=>o.textContent),['No Hosts Visit This Room']);assert.equal(f.field('Host').disabled,true);assert.ok(f.texts().includes('No hosts visit this room.'));
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,buttons('policy','none'))});await f.button('Refresh').fire('click');await settle();assert.ok(f.texts().includes('Hosts Options is set to No hosts for this room.'));assert.equal(f.button('Call').disabled,true);
 f.set({ready:true,pets:[],inventory:{},room:null});await f.button('Refresh').fire('click');await settle();
 assert.equal(f.texts()[0],'Hosts do not visit the Editor or a custom playscene.');assert.equal(f.button('Call').disabled,true);assert.equal(f.button('Send Back').disabled,true);
 assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Call sends the chosen host of the current room; Send back sends the room; game refusals are worded',async()=>{
 const f=fixture(arabia());await f.api.open('cheat');f.rooms();
 f.field('Host').value='arabia-cat';f.field('Host').fire('change');await f.button('Call').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'call-host',roomId:'arabia',hostId:'arabia-cat'}]);assert.equal(f.texts().length>0,true);
 const summary=f.container.querySelectorAll('p').find(e=>e.getAttribute('role')==='status');assert.equal(summary.textContent,'Pharoah (Siamese) is on the way.');
 f.set({ready:true,pets:[],inventory:{},room:arabia({id:'arabia-cat',state:'present',held:false})});await f.button('Refresh').fire('click');await settle();
 await f.button('Send Back').fire('click');await settle();assert.deepEqual(f.calls.at(-1),{action:'send-host',roomId:'arabia'});assert.equal(summary.textContent,'Pharoah (Siamese) is leaving.');
 f.cheats.apply=async()=>{throw Error('arriving');};await f.button('Send Back').fire('click');await settle();
 const alert=f.container.querySelectorAll('p').find(e=>e.getAttribute('role')==='alert');assert.equal(alert.textContent,'Pharoah (Siamese) is still arriving.');
 f.cheats.apply=async()=>{throw Error('noArrival');};f.set({ready:true,pets:[],inventory:{},room:arabia()});await f.button('Refresh').fire('click');await settle();await f.button('Call').fire('click');await settle();assert.equal(alert.textContent,'The host could not come.');
 // A refusal of the cheat service itself is said by its record (browser-cheat-options.js).
 f.cheats.apply=async()=>{throw new BrowserCheatRefusal('cheats.refusal.roomChanged');};await f.button('Call').fire('click');await settle();assert.equal(alert.textContent,'The current room changed. Refresh the room controls and try again.');
 f.api.dispose();
});

test('host_call and host_send hide or disable their controls; both hidden leave no Hosts group, which has no host settings',async()=>{
 const all=[key('host_call'),key('host_send')];
 const none=fixture(arabia(),{hidden:all});await none.api.open('cheat');assert.equal(none.hasHosts(),false);none.api.dispose();
 const hiddenCall=fixture(arabia(),{hidden:[key('host_call')]});await hiddenCall.api.open('cheat');assert.equal(hiddenCall.button('Call'),undefined);assert.equal(hiddenCall.field('Host'),undefined);assert.ok(hiddenCall.button('Send Back'));hiddenCall.api.dispose();
 const disabled=fixture(arabia({id:'arabia-dog',state:'present',held:false},buttons('present',null)),{disabled:all});await disabled.api.open('cheat');disabled.rooms();
 for(const name of ['Call','Send Back']){assert.equal(disabled.button(name).disabled,true);disabled.button(name).fire('click');}await settle();
 assert.equal(disabled.texts().filter(text=>text==='Disabled for this game.').length,2);assert.deepEqual(disabled.calls,[]);
 // Most hosts at once and Hosts visit even with many pets out are in Hosts Options; the explanation says so in the
 // Help page of Cheat Options (web/content/help/cheat-options.md), not in the window.
 for(const name of ['Most Hosts At Once','Hosts Visit Even With Many Pets Out'])assert.equal(disabled.field(name),undefined,name);
 assert.ok(!disabled.texts().some(text=>text.startsWith('Call brings the chosen host now')));disabled.api.dispose();
});

test('at Most hosts at once 2 (Hosts Options) Visiting host shows; with two hosts here Send back sends the chosen one',async()=>{
 const two=(extra={})=>arabia(null,{choices:[],hosts:[own({id:'arabia-dog',state:'present',held:false}),own({id:'arabia-cat',state:'arriving',held:false})],current:own({id:'arabia-dog',state:'present',held:false}),visits:{mostAtOnce:2,withManyPets:false},call:{allowed:false,reason:'full'},send:{allowed:true,reason:null},...extra});
 const f=fixture(arabia());await f.api.open('cheat');f.rooms();
 assert.equal(f.field('Visiting Host').parentElement.hidden,true,'one host at a time: no host to choose');
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,{visits:{mostAtOnce:2,withManyPets:false}})});await f.button('Refresh').fire('click');await settle();
 assert.equal(f.field('Visiting Host').parentElement.hidden,false,'two may be here');assert.deepEqual(f.field('Visiting Host').children.map(o=>[o.value,o.textContent]),[['','No Host Is Here']]);
 f.set({ready:true,pets:[],inventory:{},room:two()});await f.button('Refresh').fire('click');await settle();
 assert.equal(f.texts()[0],'Jones (Mutt) is here. Pharoah (Siamese) is arriving.');
 assert.equal(f.button('Call').disabled,true);assert.ok(f.texts().includes('As many hosts as Most hosts at once in Hosts Options allows are here.'));assert.deepEqual(f.field('Host').children.map(o=>[o.value,o.textContent]),[['','Every Host Of This Room Is Here']]);
 assert.equal(f.field('Visiting Host').parentElement.hidden,false);assert.deepEqual(f.field('Visiting Host').children.map(o=>[o.value,o.textContent]),[['arabia-dog','Jones (Mutt)'],['arabia-cat','Pharoah (Siamese)']]);
 assert.equal(f.button('Send Back').disabled,false);
 f.field('Visiting Host').value='arabia-cat';f.field('Visiting Host').fire('change');assert.equal(f.button('Send Back').disabled,true);assert.ok(f.texts().includes('Pharoah (Siamese) is still arriving.'));
 f.field('Visiting Host').value='arabia-dog';f.field('Visiting Host').fire('change');await f.button('Send Back').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'send-host',roomId:'arabia',hostId:'arabia-dog'}]);
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,buttons('pets','none'))});await f.button('Refresh').fire('click');await settle();
 assert.ok(f.texts().includes('Hosts do not come while more than two pets are here (Hosts visit even with many pets out is off in Hosts Options).'));f.api.dispose();
});

test('the live line follows the game twice a second on the Rooms tab only, and a new room refreshes the panel',async()=>{
 mock.timers.enable({apis:['setTimeout']});
 try{
  const f=fixture(arabia({id:'arabia-dog',state:'arriving',held:false}),{live:true});await f.api.open('cheat');
  mock.timers.tick(500);await settle();assert.equal(f.polls.length,0,'not while the Pets tab shows');
  f.rooms();assert.equal(f.texts()[0],'Jones (Mutt) is arriving.');assert.equal(f.button('Send Back').disabled,true);
  f.set({...f.state(),room:arabia({id:'arabia-dog',state:'present',held:false})});mock.timers.tick(500);await settle();await settle();
  assert.equal(f.polls.length,1);assert.equal(f.texts()[0],'Jones (Mutt) is here.');assert.equal(f.button('Send Back').disabled,false);assert.equal(f.snapshots.length,1,'no full snapshot');
  f.set({...f.state(),room:{...arabia(),id:'wildWest',name:'Wild West',hosts:{...arabia().hosts,choices:[{id:'wildWest-cat',species:'cat'}]}}});mock.timers.tick(500);await settle();await settle();await settle();
  assert.equal(f.snapshots.length,2,'a new room refreshes the whole panel');assert.deepEqual(f.field('Host').children.map(o=>o.textContent),['Wyatt (Alley Cat)']);
  f.api.dispose();mock.timers.tick(500);await settle();const after=f.polls.length;mock.timers.tick(1000);await settle();assert.equal(f.polls.length,after,'closing stops the line');
 }finally{mock.timers.reset();}
});
