import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {BrowserCheatRefusal} from '../../web/petz/browser-cheat-options.js';
import {createBrowserHostSettings} from '../../web/petz/browser-host-options.js';
// Hosts Options (browser-cheat-hosts-panel.js): the line, the drop-down, Call and Send back with
// their reasons, the control keys and the live line. The DOM double is the one of browser-cheat-panel.test.mjs.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test.beforeEach(()=>mock.timers.enable({apis:['setTimeout']}));
test.afterEach(()=>mock.timers.reset());
const tick=async()=>{mock.timers.tick(500);await settle();};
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
function fixture(room,{hidden=[],disabled=[]}={}){
 const f=dom(),calls=[],snapshots=[],polls=[];let state={ready:true,pets:[],inventory:{},room};
 const cheats={snapshot:async()=>{snapshots.push(1);return state;},apply:async value=>{calls.push(value);return state;},control:key=>({hidden:hidden.includes(key),allowed:!hidden.includes(key)&&!disabled.includes(key)})};
 cheats.hostStatus=async()=>{polls.push(1);return{room:state.room?{id:state.room.id,name:state.room.name}:null,hosts:state.room?.hosts??null,visits:state.room?.hosts?.visits??{mostAtOnce:1,withManyPets:false}};};
 const hosts=createBrowserHostSettings();
 const api=createBrowserOptionsPanels({container:f.container,hosts,cheats});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea,span,p,legend')??[];
 const button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),field=name=>all().find(e=>e.getAttribute?.('aria-label')===name);
 const host=()=>{const legend=all().find(e=>e.tag==='legend'&&e.textContent==='Hosts');return legend?.parentElement??null;},hasHosts=()=>host()!==null;
 const texts=()=>host().querySelectorAll('p,span').map(e=>e.textContent);
 const roomName=()=>host().querySelectorAll('strong').find(n=>n.dataset.hostRoomName)?.textContent;
 return{...f,api,calls,snapshots,polls,cheats,hosts,button,field,host,hasHosts,texts,roomName,set:value=>{state=value;},state:()=>state};
}
const key=name=>'menu.options.cheat_options.'+name;

test('Hosts Options shows the current visitor, names the hosts in the drop-down and says why a button is off',async()=>{
 const f=fixture(arabia());await f.api.open('hosts');
 assert.ok(f.hasHosts());assert.equal(f.roomName(),'Current room: Arabia');
 assert.deepEqual(f.field('Host').children.map(o=>[o.value,o.textContent]),[['arabia-dog','Jones (Mutt)'],['arabia-cat','Pharoah (Siamese)']]);
 assert.equal(f.texts()[0],'No host is here.');assert.equal(f.button('Call').disabled,false);assert.equal(f.button('Send Back').disabled,true);
 assert.ok(f.texts().includes('No host is here.'),'Send back says why');assert.equal(f.button('Send Back').getAttribute('aria-describedby'),'cheat-host-send-reason');
 for(const [state,line,reason]of [['arriving','Pharoah (Siamese) is arriving.','Pharoah (Siamese) is still arriving.'],['present','Pharoah (Siamese) is here.',null],['leaving','Pharoah (Siamese) is leaving.','Pharoah (Siamese) is already leaving.']]){
  f.set({ready:true,pets:[],inventory:{},room:arabia({id:'arabia-cat',state,held:false})});await tick();
  assert.equal(f.texts()[0],line);assert.equal(f.button('Call').disabled,true);assert.ok(f.texts().includes('One host visits at a time (Most hosts at once is 1 in Hosts Options).'));
  assert.equal(f.button('Send Back').disabled,reason!==null);if(reason)assert.ok(f.texts().includes(reason),reason);
 }
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,{choices:[],...buttons('noHosts','noHosts')})});await tick();
 assert.deepEqual(f.field('Host').children.map(o=>o.textContent),['No Hosts Visit This Room']);assert.equal(f.field('Host').disabled,true);assert.ok(f.texts().includes('No hosts visit this room.'));
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,buttons('policy','none'))});await tick();assert.ok(f.texts().includes('Hosts Options is set to No hosts for this room.'));assert.equal(f.button('Call').disabled,true);
 f.set({ready:true,pets:[],inventory:{},room:null});await tick();
 assert.equal(f.texts()[0],'Hosts do not visit the Editor or a custom playscene.');assert.equal(f.button('Call').disabled,true);assert.equal(f.button('Send Back').disabled,true);
 assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Call sends the chosen host of the current room; Send back sends the room; game refusals are worded',async()=>{
 const f=fixture(arabia());await f.api.open('hosts');
 f.field('Host').value='arabia-cat';f.field('Host').fire('change');await f.button('Call').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'call-host',roomId:'arabia',hostId:'arabia-cat'}]);assert.equal(f.texts().length>0,true);
 const summary=f.host().querySelectorAll('div').find(e=>e.dataset.hostAction);assert.equal(summary.textContent,'Pharoah (Siamese) is on the way.');
 f.set({ready:true,pets:[],inventory:{},room:arabia({id:'arabia-cat',state:'present',held:false})});await tick();assert.equal(summary.textContent,'','the visitor status supersedes the confirmation');
 await f.button('Send Back').fire('click');await settle();assert.deepEqual(f.calls.at(-1),{action:'send-host',roomId:'arabia'});assert.equal(summary.textContent,'Pharoah (Siamese) is leaving.');
 f.cheats.apply=async()=>{throw Error('arriving');};await f.button('Send Back').fire('click');await settle();
 const alert=f.container.querySelectorAll('p').find(e=>e.getAttribute('role')==='alert');assert.equal(alert.textContent,'Pharoah (Siamese) is still arriving.');
 f.cheats.apply=async()=>{throw Error('noArrival');};f.set({ready:true,pets:[],inventory:{},room:arabia()});await tick();await f.button('Call').fire('click');await settle();assert.equal(alert.textContent,'The host could not come.');
 // A refusal of the cheat service itself is said by its record (browser-cheat-options.js).
 f.cheats.apply=async()=>{throw new BrowserCheatRefusal('cheats.refusal.roomChanged');};await f.button('Call').fire('click');await settle();assert.equal(alert.textContent,'The current room changed. Refresh the room controls and try again.');
 f.api.dispose();
});

test('host action restrictions leave the visit settings available',async()=>{
 const all=[key('host_call'),key('host_send')];
 const none=fixture(arabia(),{hidden:all});await none.api.open('hosts');assert.equal(none.hasHosts(),false);none.api.dispose();
 const hiddenCall=fixture(arabia(),{hidden:[key('host_call')]});await hiddenCall.api.open('hosts');assert.equal(hiddenCall.button('Call'),undefined);assert.equal(hiddenCall.field('Host'),undefined);assert.ok(hiddenCall.button('Send Back'));hiddenCall.api.dispose();
 const disabled=fixture(arabia({id:'arabia-dog',state:'present',held:false},buttons('present',null)),{disabled:all});await disabled.api.open('hosts');
 for(const name of ['Call','Send Back']){assert.equal(disabled.button(name).disabled,true);disabled.button(name).fire('click');}await settle();
 assert.equal(disabled.texts().filter(text=>text==='Disabled for this game.').length,2);assert.deepEqual(disabled.calls,[]);
 for(const name of ['Most Hosts At Once','Hosts Visit Even With Many Pets Out'])assert.ok(disabled.field(name),name);
 disabled.api.dispose();
});

test('at Most hosts at once 2 (Hosts Options) Visiting host shows; with two hosts here Send back sends the chosen one',async()=>{
 const two=(extra={})=>arabia(null,{choices:[],hosts:[own({id:'arabia-dog',state:'present',held:false}),own({id:'arabia-cat',state:'arriving',held:false})],current:own({id:'arabia-dog',state:'present',held:false}),visits:{mostAtOnce:2,withManyPets:false},call:{allowed:false,reason:'full'},send:{allowed:true,reason:null},...extra});
 const f=fixture(arabia());await f.api.open('hosts');
 assert.equal(f.field('Visiting Host').parentElement.hidden,true,'one host at a time: no host to choose');
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,{visits:{mostAtOnce:2,withManyPets:false}})});await tick();
 assert.equal(f.field('Visiting Host').parentElement.hidden,false,'two may be here');assert.deepEqual(f.field('Visiting Host').children.map(o=>[o.value,o.textContent]),[['','No Host Is Here']]);
 f.set({ready:true,pets:[],inventory:{},room:two()});await tick();
 assert.equal(f.texts()[0],'Jones (Mutt) is here. Pharoah (Siamese) is arriving.');
 assert.equal(f.button('Call').disabled,true);assert.ok(f.texts().includes('As many hosts as Most hosts at once in Hosts Options allows are here.'));assert.deepEqual(f.field('Host').children.map(o=>[o.value,o.textContent]),[['','Every Host Of This Room Is Here']]);
 assert.equal(f.field('Visiting Host').parentElement.hidden,false);assert.deepEqual(f.field('Visiting Host').children.map(o=>[o.value,o.textContent]),[['arabia-dog','Jones (Mutt)'],['arabia-cat','Pharoah (Siamese)']]);
 assert.equal(f.button('Send Back').disabled,false);
 f.field('Visiting Host').value='arabia-cat';f.field('Visiting Host').fire('change');assert.equal(f.button('Send Back').disabled,true);assert.ok(f.texts().includes('Pharoah (Siamese) is still arriving.'));
 f.field('Visiting Host').value='arabia-dog';f.field('Visiting Host').fire('change');await f.button('Send Back').fire('click');await settle();
 assert.deepEqual(f.calls,[{action:'send-host',roomId:'arabia',hostId:'arabia-dog'}]);
 f.set({ready:true,pets:[],inventory:{},room:arabia(null,buttons('pets','none'))});await tick();
 assert.ok(f.texts().includes('Hosts do not come while more than two pets are here (Hosts visit even with many pets out is off in Hosts Options).'));f.api.dispose();
});

test('host status follows the room without taking full snapshots and stops on close',async()=>{
 const f=fixture(arabia({id:'arabia-dog',state:'arriving',held:false}));await f.api.open('hosts');
 assert.equal(f.texts()[0],'Jones (Mutt) is arriving.');assert.equal(f.button('Send Back').disabled,true);
 f.set({...f.state(),room:arabia({id:'arabia-dog',state:'present',held:false})});await tick();
 assert.equal(f.polls.length,2);assert.equal(f.texts()[0],'Jones (Mutt) is here.');assert.equal(f.button('Send Back').disabled,false);
 f.set({...f.state(),room:{...arabia(),id:'wildWest',name:'Wild West',hosts:{...arabia().hosts,choices:[{id:'wildWest-cat',species:'cat'}]}}});await tick();
 assert.equal(f.roomName(),'Current room: Wild West');assert.deepEqual(f.field('Host').children.map(o=>o.textContent),['Wyatt (Alley Cat)']);
 assert.equal(f.snapshots.length,0);
 f.api.dispose();await settle();await tick();assert.equal(f.polls.length,3);
});

test('a room setting refreshes the host controls immediately and an older poll cannot undo it',async()=>{
 const f=fixture(arabia());await f.api.open('hosts');
 const status=f.cheats.hostStatus;
 let reply;
 f.cheats.hostStatus=()=>new Promise(resolve=>{reply=resolve;});await tick();
 f.cheats.hostStatus=status;
 f.set({...f.state(),room:arabia(null,buttons('policy','none'))});
 const choice=f.field('Arabia');choice.value='none';choice.fire('change');await settle();
 assert.equal(f.hosts.get('arabia'),'none');assert.equal(f.button('Call').disabled,true);
 reply({room:arabia(),hosts:arabia().hosts});await settle();
 assert.equal(f.button('Call').disabled,true);assert.equal(choice.value,'none');f.api.dispose();
});

test('the disabled cheat service leaves Hosts Options settings available without polling',async()=>{
 for(const restriction of ['menu.options.cheat_options','command.61202']){
  const f=fixture(arabia(),{disabled:[restriction]});await f.api.open('hosts');await tick();
  assert.equal(f.hasHosts(),false);assert.equal(f.polls.length,0);assert.equal(f.field('Arabia').disabled,false);f.api.dispose();
 }
});
