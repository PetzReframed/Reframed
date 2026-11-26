import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {ADOPTION_NAMES} from './test-pets.js';
// The player's pets are named by the adoption names (tests/petz/test-pets.js): one out, one in the Case, a mother in the
// Case, and one that was returned (its file has the game's number 2 after the name when the name was taken).
const {adopted:FIRST,secondAdopted:SECOND,thirdAdopted:MOTHER,fourthAdopted:RETURNED}=ADOPTION_NAMES;
// Cheat Options' Neglect, Reset neglect and Restore (browser-cheat-panel.js,
// browser-cheat-confirm.js) with the DOM double of browser-cheat-panel.test.mjs, plus
// a <dialog> that records showModal and close. Deleting a pet is File > Local Files' (Petz folder): no button here.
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
 const cheats={snapshot:async()=>structuredClone(state),apply:async value=>{calls.push(value);if(pending)await pending;if(value.action==='neglect-pet'){state.pets=state.pets.filter(r=>r.id!==value.petId);state.awayPets=state.awayPets.filter(r=>r.id!==value.petId);}return cheats.snapshot();},control:k=>({hidden:hidden.includes(k),allowed:!hidden.includes(k)&&!disabled.includes(k)})};
 const api=createBrowserOptionsPanels({container:f.container,debug:{},sound:{},cheats,reset:async()=>{}});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),panel=()=>overlay().children.find(e=>e.getAttribute('role')==='dialog');
 const all=()=>panel()?.querySelectorAll('button,input,select')??[],button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 const choose=(name,value)=>{input(name).value=value;input(name).fire('change');};
 const box=()=>overlay()?.children.find(e=>e.tag==='dialog'),boxButton=name=>box()?.querySelectorAll('button').find(e=>e.textContent===name);
 const text=node=>{const parts=[];const visit=n=>{parts.push(n.textContent);for(const c of n.children)visit(c);};visit(node);return parts.join('\n');};
 return{...f,api,calls,overlay,button,input,choose,box,boxButton,text,hold:promise=>{pending=promise;}};
}

test('the dangerous and neglect controls wait for a selected pet and a ready engine',async()=>{
 const f=fixture({ready:true,pets:[out('a',FIRST)],awayPets:[],leftPets:[],inventory:{}});await f.api.open('cheat');
 for(const label of ['Neglect...','Reset neglect','Restore'])assert.equal(f.button(label).disabled,true,label);assert.equal(f.button('Delete pet...'),undefined,'deleting a pet is in File > Local Files');
 assert.deepEqual(f.input('Pet that left').children.map(o=>[o.value,o.textContent]),[['','No pet has run away or been returned']]);assert.equal(f.input('Pet that left').disabled,true);
 f.choose('Pet','a');for(const label of ['Neglect...','Reset neglect'])assert.equal(f.button(label).disabled,false,label);f.api.dispose();
 const idle=fixture({ready:false,pets:[],inventory:{}});await idle.api.open('cheat');for(const label of ['Neglect...','Reset neglect','Restore'])assert.equal(idle.button(label).disabled,true,label);idle.api.dispose();
});

test('the first press only opens the confirmation; No, Escape, the close button and Enter on No change nothing',async()=>{
 const f=fixture({ready:true,pets:[out('a',FIRST)],awayPets:[],leftPets:[],inventory:{}});await f.api.open('cheat');f.choose('Pet','a');
 for(const [label,answer]of [['Neglect...','no'],['Neglect...','escape'],['Neglect...','close'],['Neglect...','enter']]){
  f.button(label).fire('click');await settle();
  const box=f.box();assert.ok(box,'a confirmation');assert.equal(box.modal,true);assert.equal(box.getAttribute('role'),'alertdialog');assert.deepEqual(f.calls,[]);
  assert.equal(f.doc.activeElement,f.boxButton('No'),'No is focused first');assert.match(f.boxButton('No').className,/nd-default/);
  assert.ok(f.text(box).includes(FIRST));assert.match(f.text(box),/cannot be undone/);assert.equal(f.button(label).disabled,true,'the panel is busy while it asks');
  if(answer==='no')f.boxButton('No').fire('click');
  else if(answer==='escape'){const key=f.boxButton('No').fire('keydown',{key:'Escape'});assert.equal(key.stopped,true,'the panel never sees the key');box.fire('cancel');}
  else if(answer==='close')box.querySelectorAll('button').find(b=>b.className==='nd-close').fire('click');
  else f.boxButton('No').fire('keydown',{key:'Enter'});
  await settle();assert.equal(f.box(),undefined,answer);assert.equal(box.open,false);assert.ok(f.overlay(),'the panel stays open');
 }
 assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Yes sends one request for the named pet and the pet list refreshes',async()=>{
 const f=fixture({ready:true,pets:[out('a',FIRST),out('b',SECOND)],awayPets:[],leftPets:[],inventory:{}});await f.api.open('cheat');f.choose('Pet','b');
 // Neglect: the panel steps aside while the engine runs (the game's Runaway Petz dialog), then comes back.
 let release;f.hold(new Promise(resolve=>{release=resolve;}));f.button('Neglect...').fire('click');await settle();assert.ok(f.text(f.box()).includes('Neglect '+SECOND));f.boxButton('Yes').fire('click');await settle();
 assert.equal(f.overlay().style.visibility,'hidden');release();await settle();await settle();assert.equal(f.overlay().style.visibility,'');
 assert.deepEqual(f.calls,[{action:'neglect-pet',petId:'b'}]);assert.deepEqual(f.input('Pet').children.map(o=>o.value),['','a']);assert.equal(f.input('Pet').value,'');f.api.dispose();
});

test('pets in the Case are listed for the neglect cheats only; Reset neglect needs no confirmation',async()=>{
 const f=fixture({ready:true,pets:[out('a',FIRST)],awayPets:[away('case:1',SECOND),away('case:2',MOTHER,{canNeglect:false,canDelete:false})],leftPets:[],inventory:{}});await f.api.open('cheat');
 assert.deepEqual(f.input('Pet').children.map(o=>[o.value,o.textContent]),[['','Choose a pet'],['a',FIRST],['case:1',`${SECOND} (in the Case)`],['case:2',`${MOTHER} (in the Case)`]]);
 f.choose('Pet','case:1');for(const label of ['Satisfy needs','Heal pet','Set need','Retake picture'])assert.equal(f.button(label).disabled,true,label);for(const label of ['Neglect...','Reset neglect'])assert.equal(f.button(label).disabled,false,label);
 f.button('Reset neglect').fire('click');await settle();assert.equal(f.box(),undefined);assert.deepEqual(f.calls,[{action:'reset-neglect',petId:'case:1'}]);
 f.choose('Pet','case:2');assert.equal(f.button('Neglect...').disabled,true,'a mother of a newborn never runs away');assert.equal(f.button('Reset neglect').disabled,false);f.api.dispose();
});

test('pets that ran away and pets given back are listed by name and kind, and Restore sends the chosen one',async()=>{
 const f=fixture({ready:true,pets:[],awayPets:[],leftPets:[{id:`runaway:${FIRST}.pet`,name:FIRST,kind:'runaway'},{id:`returned:${RETURNED}2.pet`,name:RETURNED+'2',kind:'returned'}],inventory:{}});await f.api.open('cheat');
 assert.deepEqual(f.input('Pet that left').children.map(o=>[o.value,o.textContent]),[[`runaway:${FIRST}.pet`,`${FIRST} (ran away)`],[`returned:${RETURNED}2.pet`,`${RETURNED}2 (returned)`]]);assert.equal(f.input('Pet that left').disabled,false);
 f.choose('Pet that left',`returned:${RETURNED}2.pet`);f.button('Restore').fire('click');await settle();assert.equal(f.box(),undefined);assert.deepEqual(f.calls,[{action:'restore-pet',petId:`returned:${RETURNED}2.pet`}]);f.api.dispose();
});

test('each new cheat has its own key: hidden leaves it out, disabled keeps it disabled',async()=>{
 const state=()=>({ready:true,pets:[out('a',FIRST)],awayPets:[],leftPets:[{id:`returned:${RETURNED}.pet`,name:RETURNED,kind:'returned'}],inventory:{}});
 const labels={neglect_pet:'Neglect...',reset_neglect:'Reset neglect',restore_pet:'Restore'};
 for(const [name,label]of Object.entries(labels)){
  const hidden=fixture(state(),{hidden:[key(name)]});await hidden.api.open('cheat');assert.equal(hidden.button(label),undefined,label);for(const other of Object.values(labels).filter(l=>l!==label))assert.ok(hidden.button(other),other);if(name==='restore_pet')assert.equal(hidden.input('Pet that left'),undefined);hidden.api.dispose();
  const disabled=fixture(state(),{disabled:[key(name)]});await disabled.api.open('cheat');disabled.choose('Pet','a');assert.equal(disabled.button(label).disabled,true,label);disabled.button(label).fire('click');await settle();assert.equal(disabled.box(),undefined);assert.deepEqual(disabled.calls,[]);disabled.api.dispose();
 }
 const both=fixture(state(),{hidden:[key('neglect_pet')]});await both.api.open('cheat');const legends=[];const visit=n=>{for(const c of n.children){if(c.tag==='legend')legends.push(c.textContent);visit(c);}};visit(both.overlay());assert.ok(!legends.includes('Cannot be undone'));both.api.dispose();
});
