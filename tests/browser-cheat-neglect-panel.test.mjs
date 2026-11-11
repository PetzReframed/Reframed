import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../web/browser-options-panels.js';
// Cheat Options' Neglect, Delete pet, Reset neglect and Restore (browser-cheat-panel.js,
// browser-cheat-confirm.js) with the DOM double of browser-cheat-panel.test.mjs, plus
// a <dialog> that records showModal and close.
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,open:false,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.target??=this;event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);if(!event.stopped&&this.parentElement&&['keydown','focusin'].includes(type))this.parentElement.fire(type,event);return event;},
  showModal(){this.open=true;this.modal=true;},close(){this.open=false;},
  focus(){doc.activeElement=this;},select(){},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root};
}
const out=(id,name,extra={})=>({id,name,female:false,species:'cat',adult:true,age:40,needs:[1,2,3,4,5,6,7,8],personality:[],miniGames:[],canNeglect:true,canDelete:true,...extra});
const away=(id,name,extra={})=>({id,name,away:true,female:true,dependent:false,canNeglect:true,canDelete:true,...extra});
const key=name=>'menu.options.cheat_options.'+name;
function fixture(state,{hidden=[],disabled=[]}={}){
 const f=dom(),calls=[];let pending=null;
 const cheats={snapshot:async()=>structuredClone(state),apply:async value=>{calls.push(value);if(pending)await pending;if(value.action==='delete-pet'||value.action==='neglect-pet'){state.pets=state.pets.filter(r=>r.id!==value.petId);state.awayPets=state.awayPets.filter(r=>r.id!==value.petId);}return cheats.snapshot();},control:k=>({hidden:hidden.includes(k),allowed:!hidden.includes(k)&&!disabled.includes(k)})};
 const api=createBrowserOptionsPanels({container:f.container,debug:{},sound:{},cheats,reset:async()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),panel=()=>overlay().children.find(e=>e.getAttribute('role')==='dialog');
 const all=()=>panel()?.querySelectorAll('button,input,select')??[],button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 const choose=(name,value)=>{input(name).value=value;input(name).fire('change');};
 const box=()=>overlay()?.children.find(e=>e.tag==='dialog'),boxButton=name=>box()?.querySelectorAll('button').find(e=>e.textContent===name);
 const text=node=>{const parts=[];const visit=n=>{parts.push(n.textContent);for(const c of n.children)visit(c);};visit(node);return parts.join('\n');};
 return{...f,api,calls,overlay,button,input,choose,box,boxButton,text,hold:promise=>{pending=promise;}};
}

test('the dangerous and neglect controls wait for a selected pet and a ready engine',async()=>{
 const f=fixture({ready:true,pets:[out('a','Biscuit')],awayPets:[],leftPets:[],inventory:{}});await f.api.open('cheat');
 for(const label of ['Neglect...','Delete pet...','Reset neglect','Restore'])assert.equal(f.button(label).disabled,true,label);
 assert.deepEqual(f.input('Pet that left').children.map(o=>[o.value,o.textContent]),[['','No pet has run away or been returned']]);assert.equal(f.input('Pet that left').disabled,true);
 f.choose('Pet','a');for(const label of ['Neglect...','Delete pet...','Reset neglect'])assert.equal(f.button(label).disabled,false,label);f.api.dispose();
 const idle=fixture({ready:false,pets:[],inventory:{}});await idle.api.open('cheat');for(const label of ['Neglect...','Delete pet...','Reset neglect','Restore'])assert.equal(idle.button(label).disabled,true,label);idle.api.dispose();
});

test('the first press only opens the confirmation; No, Escape, the close button and Enter on No change nothing',async()=>{
 const f=fixture({ready:true,pets:[out('a','Biscuit')],awayPets:[],leftPets:[],inventory:{}});await f.api.open('cheat');f.choose('Pet','a');
 for(const [label,answer]of [['Delete pet...','no'],['Neglect...','escape'],['Delete pet...','close'],['Neglect...','enter']]){
  f.button(label).fire('click');await settle();
  const box=f.box();assert.ok(box,'a confirmation');assert.equal(box.modal,true);assert.equal(box.getAttribute('role'),'alertdialog');assert.deepEqual(f.calls,[]);
  assert.equal(f.doc.activeElement,f.boxButton('No'),'No is focused first');assert.match(f.boxButton('No').className,/nd-default/);
  assert.match(f.text(box),/Biscuit/);assert.match(f.text(box),/cannot be undone/);assert.equal(f.button(label).disabled,true,'the panel is busy while it asks');
  if(answer==='no')f.boxButton('No').fire('click');
  else if(answer==='escape'){const key=f.boxButton('No').fire('keydown',{key:'Escape'});assert.equal(key.stopped,true,'the panel never sees the key');box.fire('cancel');}
  else if(answer==='close')box.querySelectorAll('button').find(b=>b.className==='nd-close').fire('click');
  else f.boxButton('No').fire('keydown',{key:'Enter'});
  await settle();assert.equal(f.box(),undefined,answer);assert.equal(box.open,false);assert.ok(f.overlay(),'the panel stays open');
 }
 assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Yes sends one request for the named pet and the pet list refreshes',async()=>{
 const f=fixture({ready:true,pets:[out('a','Biscuit'),out('b','Pepper')],awayPets:[],leftPets:[],inventory:{}});await f.api.open('cheat');f.choose('Pet','b');
 f.button('Delete pet...').fire('click');await settle();assert.match(f.text(f.box()),/Delete Pepper/);f.boxButton('Yes').fire('click');await settle();await settle();
 assert.deepEqual(f.calls,[{action:'delete-pet',petId:'b'}]);assert.deepEqual(f.input('Pet').children.map(o=>o.value),['','a']);assert.equal(f.input('Pet').value,'');
 // Neglect: the panel steps aside while the engine runs (the game's Runaway Petz dialog), then comes back.
 f.choose('Pet','a');let release;f.hold(new Promise(resolve=>{release=resolve;}));f.button('Neglect...').fire('click');await settle();f.boxButton('Yes').fire('click');await settle();
 assert.equal(f.overlay().style.visibility,'hidden');release();await settle();await settle();assert.equal(f.overlay().style.visibility,'');
 assert.deepEqual(f.calls,[{action:'delete-pet',petId:'b'},{action:'neglect-pet',petId:'a'}]);assert.deepEqual(f.input('Pet').children.map(o=>o.textContent),['No pets available']);f.api.dispose();
});

test('pets in the Case are listed for the neglect cheats only; Reset neglect needs no confirmation',async()=>{
 const f=fixture({ready:true,pets:[out('a','Biscuit')],awayPets:[away('case:1','Pepper'),away('case:2','Mum',{canNeglect:false,canDelete:false})],leftPets:[],inventory:{}});await f.api.open('cheat');
 assert.deepEqual(f.input('Pet').children.map(o=>[o.value,o.textContent]),[['','Choose a pet'],['a','Biscuit'],['case:1','Pepper (in the Case)'],['case:2','Mum (in the Case)']]);
 f.choose('Pet','case:1');for(const label of ['Satisfy needs','Heal pet','Set need','Retake picture'])assert.equal(f.button(label).disabled,true,label);for(const label of ['Neglect...','Delete pet...','Reset neglect'])assert.equal(f.button(label).disabled,false,label);
 f.button('Reset neglect').fire('click');await settle();assert.equal(f.box(),undefined);assert.deepEqual(f.calls,[{action:'reset-neglect',petId:'case:1'}]);
 f.choose('Pet','case:2');assert.equal(f.button('Neglect...').disabled,true,'a mother of a newborn never runs away');assert.equal(f.button('Delete pet...').disabled,true);assert.equal(f.button('Reset neglect').disabled,false);f.api.dispose();
});

test('pets that ran away and pets given back are listed by name and kind, and Restore sends the chosen one',async()=>{
 const f=fixture({ready:true,pets:[],awayPets:[],leftPets:[{id:'runaway:Biscuit.pet',name:'Biscuit',kind:'runaway'},{id:'returned:Rex2.pet',name:'Rex2',kind:'returned'}],inventory:{}});await f.api.open('cheat');
 assert.deepEqual(f.input('Pet that left').children.map(o=>[o.value,o.textContent]),[['runaway:Biscuit.pet','Biscuit (ran away)'],['returned:Rex2.pet','Rex2 (returned)']]);assert.equal(f.input('Pet that left').disabled,false);
 f.choose('Pet that left','returned:Rex2.pet');f.button('Restore').fire('click');await settle();assert.equal(f.box(),undefined);assert.deepEqual(f.calls,[{action:'restore-pet',petId:'returned:Rex2.pet'}]);f.api.dispose();
});

test('each new cheat has its own key: hidden leaves it out, disabled keeps it disabled',async()=>{
 const state=()=>({ready:true,pets:[out('a','Biscuit')],awayPets:[],leftPets:[{id:'returned:Rex.pet',name:'Rex',kind:'returned'}],inventory:{}});
 const labels={neglect_pet:'Neglect...',delete_pet:'Delete pet...',reset_neglect:'Reset neglect',restore_pet:'Restore'};
 for(const [name,label]of Object.entries(labels)){
  const hidden=fixture(state(),{hidden:[key(name)]});await hidden.api.open('cheat');assert.equal(hidden.button(label),undefined,label);for(const other of Object.values(labels).filter(l=>l!==label))assert.ok(hidden.button(other),other);if(name==='restore_pet')assert.equal(hidden.input('Pet that left'),undefined);hidden.api.dispose();
  const disabled=fixture(state(),{disabled:[key(name)]});await disabled.api.open('cheat');disabled.choose('Pet','a');assert.equal(disabled.button(label).disabled,true,label);disabled.button(label).fire('click');await settle();assert.equal(disabled.box(),undefined);assert.deepEqual(disabled.calls,[]);disabled.api.dispose();
 }
 const both=fixture(state(),{hidden:[key('neglect_pet'),key('delete_pet')]});await both.api.open('cheat');const legends=[];const visit=n=>{for(const c of n.children){if(c.tag==='legend')legends.push(c.textContent);visit(c);}};visit(both.overlay());assert.ok(!legends.includes('Cannot be undone'));both.api.dispose();
});
