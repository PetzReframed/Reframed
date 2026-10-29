import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../web/browser-options-panels.js';
import {BROWSER_SOUND_CHANNELS} from '../web/browser-sound-options.js';
const categoryDefaults=Object.fromEntries(BROWSER_SOUND_CHANNELS.map(({key})=>[key,100]));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function dom(){
 const doc={activeElement:null,defaultView:{navigator:{clipboard:{writeText:async()=>{}}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}
function fixture({frameRate:overrideFrameRate}={}){
 const f=dom(),calls=[];let running=true,tick=5,settings={volume:72,...categoryDefaults,muted:false,soundEffects:true,areaSounds:true,onlyWhenActive:false};
 const status=()=>({ready:true,running,paused:!running,canPause:running,canResume:!running,canStep:!running,runtime:{tick}});
 const debug={status:async()=>status(),pause:async()=>{calls.push('pause');running=false;},resume:async()=>{calls.push('resume');running=true;},step:async()=>{calls.push('step');tick++;},diagnosticsText:async()=>JSON.stringify(status())};
 const cheats={snapshot:async()=>({ready:true,pets:[],inventory:{}}),apply:async value=>{calls.push(['cheat',value]);return cheats.snapshot();}};
 const sound={snapshot:async()=>({...settings}),apply:async value=>{calls.push(['apply',value]);settings={...value};return{...settings};}};
 const frameRate={fps:20,set:async fps=>{calls.push(['fps',fps]);frameRate.fps=fps;}};
 const api=createBrowserOptionsPanels({container:f.container,debug,sound,cheats,frameRate:overrideFrameRate===undefined?frameRate:overrideFrameRate,reset:async scope=>calls.push(['reset',scope]),onError:error=>calls.push(['error',error.message])});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea')??[],button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 return{...f,api,calls,debug,sound,cheats,frameRate,overlay,all,button,input};
}

test('Sound reads live settings, Cancel discards all category edits, and Apply alone writes independent volumes and flags',async()=>{
 const f=fixture();await f.api.open('sound');assert.equal(f.input('Master volume').value,'72');assert.equal(f.input('Sound effects').checked,true);
 for(const {label}of BROWSER_SOUND_CHANNELS){assert.equal(f.input(label).value,'100');f.input(label).value='0';}f.input('Master volume').value='12';f.input('Mute').checked=true;f.button('Cancel').fire('click');assert.deepEqual(f.calls,[]);assert.equal(f.doc.activeElement,f.prior);
 await f.api.open('sound');assert.equal(f.input('Master volume').value,'72');f.input('Master volume').value='33';f.input('Mute').checked=true;f.input('Area sounds').checked=false;f.input('Only sound when active').checked=true;f.button('Apply').fire('click');await settle();
 assert.deepEqual(f.calls,[['apply',{volume:33,...categoryDefaults,muted:true,soundEffects:true,areaSounds:false,onlyWhenActive:true}]]);f.api.close();await f.api.open('sound');assert.equal(f.input('Master volume').value,'33');for(const {label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).value,'100');f.api.dispose();
});

test('every category has a distinct labeled range, percentage feedback and Apply mapping',async()=>{
 const f=fixture();await f.api.open('sound');const values={};for(const [index,{key,label}]of BROWSER_SOUND_CHANNELS.entries()){const e=f.input(label),value=index*20;assert.deepEqual([e.type,e.min,e.max,e.step],['range','0','100','1']);e.value=String(value);e.fire('input');assert.equal(e.parentElement.children.at(-1).textContent,`${value}%`);values[key]=value;}
 assert.deepEqual(f.calls,[]);f.button('Apply').fire('click');await settle();assert.deepEqual(f.calls[0],['apply',{volume:72,...values,muted:false,soundEffects:true,areaSounds:true,onlyWhenActive:false}]);f.api.close();await f.api.open('sound');for(const {key,label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).value,String(values[key]));f.api.dispose();
});

test('Debug uses service gates, real actions and presentation FPS without resuming on close',async()=>{
 const f=fixture();await f.api.open('debug');assert.equal(f.button('Pause').disabled,false);assert.equal(f.button('Resume').disabled,true);assert.equal(f.button('Step one tick').disabled,true);
 f.button('Pause').fire('click');await settle();assert.equal(f.button('Pause').disabled,true);assert.equal(f.button('Step one tick').disabled,false);
 f.button('Step one tick').fire('click');await settle();assert.match(f.input('Diagnostics').value,/"tick":6/);
 f.input('Presentation FPS').value='60';f.input('Presentation FPS').fire('change');await settle();f.api.close();assert.deepEqual(f.calls,['pause','step',['fps',60]]);
 await f.api.open('debug');f.button('Resume').fire('click');await settle();assert.equal(f.button('Step one tick').disabled,true);assert.equal(f.calls.at(-1),'resume');f.api.dispose();
});

test('Reset requires an explicit impact choice and forwards exactly that scope',async()=>{
 const f=fixture();await f.api.open('debug');const reset=f.button('Reset game');assert.equal(reset.disabled,true);reset.fire('click');assert.deepEqual(f.calls,[]);
 f.input('Reset scope').value='rooms';f.input('Reset scope').fire('change');assert.equal(reset.disabled,false);reset.fire('click');await settle();assert.deepEqual(f.calls,[['reset','rooms']]);
 f.api.close();await f.api.open('debug');assert.equal(f.input('Reset scope').value,'');assert.equal(f.button('Reset game').disabled,true);assert.deepEqual(f.input('Reset scope').children.map(e=>e.value),['','rooms','all']);f.input('Reset scope').value='invalid';f.input('Reset scope').fire('change');assert.equal(f.button('Reset game').disabled,true);f.button('Reset game').fire('click');await settle();assert.deepEqual(f.calls,[['reset','rooms']]);f.input('Reset scope').value='all';f.input('Reset scope').fire('change');assert.equal(f.button('Reset game').disabled,false);f.button('Reset game').fire('click');await settle();assert.deepEqual(f.calls.at(-1),['reset','all']);f.api.dispose();
});

test('Pending reads disable actions; closed and replaced panels ignore stale completion',async()=>{
 const f=fixture();let finish;f.sound.snapshot=()=>new Promise(resolve=>{finish=resolve;});const opening=f.api.open('sound');assert.equal(f.button('Apply').disabled,true);assert.equal(f.input('Master volume').disabled,true);
 for(const {label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).disabled,true);
 f.button('Close').fire('click');await f.api.open('debug');const current=f.overlay();finish({volume:9,muted:true,soundEffects:false,areaSounds:false,onlyWhenActive:true});await opening;assert.equal(f.overlay(),current);assert.equal(current.dataset.browserOptions,'debug');
 let complete;f.debug.pause=()=>new Promise(resolve=>{complete=resolve;});f.button('Pause').fire('click');assert.equal(f.button('Pause').disabled,true);f.button('Pause').fire('click');f.api.dispose();complete();await settle();assert.equal(f.overlay(),undefined);await f.api.open('sound');assert.equal(f.overlay(),undefined);
});

test('Failures stay local, failed Sound read cannot Apply, and denied clipboard selects diagnostics',async()=>{
 const f=fixture();f.sound.snapshot=async()=>{throw Error('Worker unavailable');};await f.api.open('sound');assert.equal(f.button('Apply').disabled,true);const body=f.overlay().children.find(e=>e.getAttribute('role')==='dialog').children[1];assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'Worker unavailable');
 await f.api.open('debug');f.doc.defaultView.navigator.clipboard.writeText=async()=>{throw Error('Denied');};f.button('Copy diagnostics').fire('click');await settle();assert.equal(f.input('Diagnostics').selected,true);assert.equal(f.doc.activeElement,f.input('Diagnostics'));assert.ok(f.input('Diagnostics').value.includes('"tick":5'));
 let copied;f.doc.defaultView.navigator.clipboard.writeText=async text=>{copied=text;};f.button('Copy diagnostics').fire('click');await settle();assert.equal(copied,f.input('Diagnostics').value);f.api.dispose();
});

test('Escape restores focus and Tab is contained without sending gameplay events',async()=>{
 const f=fixture();await f.api.open('sound');const panel=f.overlay(),dialog=panel.children.find(e=>e.getAttribute('role')==='dialog'),first=f.all()[0],last=f.all().at(-1);last.focus();const tab=panel.fire('keydown',{key:'Tab'});assert.equal(tab.prevented,true);assert.equal(tab.stopped,true);assert.equal(f.doc.activeElement,first);
 first.focus();panel.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,last);const pointer=panel.fire('pointerdown');assert.equal(pointer.stopped,true);panel.fire('keydown',{key:'Escape'});assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);assert.deepEqual(f.calls,[]);f.api.dispose();
});


test('Debug cannot bypass hidden or disabled presentation FPS policy',async()=>{
 const hidden=fixture({frameRate:null});await hidden.api.open('debug');assert.equal(hidden.input('Presentation FPS'),undefined);hidden.api.dispose();
 const hiddenItem=fixture({frameRate:{fps:20,hidden:n=>n===40,set:()=>assert.fail('hidden selection')}});await hiddenItem.api.open('debug');const hiddenFps=hiddenItem.input('Presentation FPS');assert.equal(hiddenFps.children.some(o=>o.value==='40'),false);hiddenFps.value='40';hiddenFps.fire('change');await settle();assert.equal(hiddenFps.value,'20');hiddenItem.api.dispose();
 const changes=[];let containerAllowed=false;const service={fps:20,allowed:n=>n===undefined?containerAllowed:n!==60,set:n=>{changes.push(n);service.fps=n;}};
 const f=fixture({frameRate:service});await f.api.open('debug');const fps=f.input('Presentation FPS');assert.equal(fps.disabled,true);fps.value='40';fps.fire('change');await settle();assert.deepEqual(changes,[]);
 containerAllowed=true;f.button('Refresh diagnostics').fire('click');await settle();assert.equal(fps.disabled,false);assert.equal(fps.children.find(o=>o.value==='60').disabled,true);
 fps.value='60';fps.fire('change');await settle();assert.deepEqual(changes,[]);assert.equal(fps.value,'20');fps.value='40';fps.fire('change');await settle();assert.deepEqual(changes,[40]);f.api.dispose();
});


test('Cheat Options reads availability and uses explicit stable pet selection',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:false,reason:'Wait for the current action to finish.',pets:[],inventory:{}});await f.api.open('cheat');
 assert.equal(f.overlay().dataset.browserOptions,'cheat');assert.equal(f.overlay().children[0].getAttribute('aria-label'),'Cheat Options');assert.equal(f.input('Pet').disabled,true);assert.equal(f.input('Pet').children[0].textContent,'No pets available');
 f.cheats.snapshot=async()=>({ready:true,pets:[{id:'one',name:'Pouncer'},{id:'two',name:'Lass'}],inventory:{}});f.button('Refresh').fire('click');await settle();assert.equal(f.input('Pet').value,'');assert.equal(f.input('Pet').disabled,false);
 f.input('Pet').value='two';f.input('Pet').fire('change');f.button('Refresh').fire('click');await settle();assert.equal(f.input('Pet').value,'two');
 f.cheats.snapshot=async()=>({ready:true,pets:[{id:'one',name:'Pouncer'}],inventory:{}});f.button('Refresh').fire('click');await settle();assert.equal(f.input('Pet').value,'');assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Cheat snapshot failures stay visible and late completion cannot replace a closed panel',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>{throw Error('Cheat service unavailable');};await f.api.open('cheat');assert.equal(f.input('Pet').disabled,true);
 const body=f.overlay().children[0].children[1];assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'Cheat service unavailable');
 let finish;f.cheats.snapshot=()=>new Promise(resolve=>{finish=resolve;});f.button('Refresh').fire('click');assert.equal(f.button('Refresh').disabled,true);f.overlay().fire('keydown',{key:'Escape'});assert.equal(f.doc.activeElement,f.prior);await f.api.open('sound');const current=f.overlay();finish({ready:true,pets:[{id:'one',name:'Pouncer'}],inventory:{}});await settle();assert.equal(f.overlay(),current);f.api.dispose();
});


test('Cheat unlock actions use exact requests, disable during apply and show returned availability',async()=>{
 const f=fixture();let finish;f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{toys:{available:8,total:30},rooms:{available:3,total:17}}});
 f.cheats.apply=value=>{f.calls.push(['cheat',value]);return new Promise(resolve=>{finish=resolve;});};await f.api.open('cheat');
 f.button('Unlock supported toys').fire('click');assert.equal(f.button('Unlock supported toys').disabled,true);assert.equal(f.button('Unlock travel rooms').disabled,true);f.button('Unlock travel rooms').fire('click');assert.deepEqual(f.calls,[['cheat',{action:'unlock-toys'}]]);
 finish({ready:true,pets:[],inventory:{toys:{available:30,total:30},rooms:{available:3,total:17}},message:'Supported toys unlocked.'});await settle();assert.equal(f.button('Unlock travel rooms').disabled,false);
 f.button('Unlock travel rooms').fire('click');assert.deepEqual(f.calls.at(-1),['cheat',{action:'unlock-rooms'}]);finish({ready:false,reason:'Wait for this action.',pets:[],inventory:{}});await settle();assert.equal(f.button('Unlock supported toys').disabled,true);assert.equal(f.button('Unlock travel rooms').disabled,true);f.api.dispose();
});


test('Pet cheats require selection, send exact IDs and values, and respect age and pregnancy eligibility',async()=>{
 const f=fixture(),rows=[{id:'a',name:'Pouncer',age:12,dependent:false,pregnant:false,canSetAge:true,canFinishPregnancy:false},{id:'b',name:'Lass',age:3,dependent:true,pregnant:true,canSetAge:false,canFinishPregnancy:true}];
 f.cheats.snapshot=async()=>({ready:true,pets:rows,inventory:{}});await f.api.open('cheat');for(const label of ['Satisfy needs','Heal pet','Set age','Finish current pregnancy'])assert.equal(f.button(label).disabled,true);
 f.input('Pet').value='a';f.input('Pet').fire('change');assert.equal(f.input('Age / growth (0\u2013100)').value,'12');assert.equal(f.button('Finish current pregnancy').disabled,true);
 f.button('Satisfy needs').fire('click');await settle();f.button('Heal pet').fire('click');await settle();assert.deepEqual(f.calls,[['cheat',{action:'satisfy-needs',petId:'a'}],['cheat',{action:'heal',petId:'a'}]]);
 for(const invalid of ['', '-1', '1.5', '101', 'NaN', 'Infinity']){f.input('Age / growth (0\u2013100)').value=invalid;f.input('Age / growth (0\u2013100)').fire('input');assert.equal(f.button('Set age').disabled,true);}
 f.input('Age / growth (0\u2013100)').value='21';f.input('Age / growth (0\u2013100)').fire('input');f.button('Set age').fire('click');await settle();assert.deepEqual(f.calls.at(-1),['cheat',{action:'set-age',petId:'a',value:21}]);
 f.input('Pet').value='b';f.input('Pet').fire('change');assert.equal(f.input('Age / growth (0\u2013100)').disabled,true);assert.equal(f.button('Set age').disabled,true);assert.equal(f.button('Finish current pregnancy').disabled,false);f.button('Finish current pregnancy').fire('click');await settle();assert.deepEqual(f.calls.at(-1),['cheat',{action:'finish-pregnancy',petId:'b'}]);f.api.dispose();
});

test('Pending pet changes retain their requested identity and closed panels ignore their completion',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:true,pets:[{id:'a',name:'Pouncer',age:12,canSetAge:true}],inventory:{}});let finish;f.cheats.apply=request=>{f.calls.push(request);return new Promise(resolve=>{finish=resolve;});};await f.api.open('cheat');f.input('Pet').value='a';f.input('Pet').fire('change');f.button('Heal pet').fire('click');
 assert.equal(f.input('Pet').disabled,true);assert.equal(f.input('Age / growth (0\u2013100)').disabled,true);assert.equal(f.button('Satisfy needs').disabled,true);assert.deepEqual(f.calls,[{action:'heal',petId:'a'}]);f.button('Close').fire('click');await f.api.open('debug');const panel=f.overlay();finish({ready:true,pets:[],inventory:{}});await settle();assert.equal(f.overlay(),panel);f.api.dispose();
});


test('Cheat travel unlock is disabled when every supported room is already available',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{toys:{available:8,total:30},rooms:{available:17,total:17}}});await f.api.open('cheat');assert.equal(f.button('Unlock travel rooms').disabled,true);assert.equal(f.button('Unlock supported toys').disabled,false);f.button('Unlock travel rooms').fire('click');assert.deepEqual(f.calls,[]);
 const inventory=f.overlay().children[0].children[1].children.find(e=>e.tag==='fieldset');assert.ok(inventory.children.some(e=>e.textContent.includes('All supported travel rooms are already available.')));f.api.dispose();
});


test('Cheat inventory readiness disables unlock controls and explains the unavailable native Case',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{ready:false,reason:'The native toy Case is not ready.',toys:{available:0,total:0},rooms:{available:17,total:17}}});await f.api.open('cheat');assert.equal(f.button('Unlock supported toys').disabled,true);assert.equal(f.button('Unlock travel rooms').disabled,true);
 const inventory=f.overlay().children[0].children[1].children.find(e=>e.tag==='fieldset');assert.ok(inventory.children.some(e=>e.textContent==='The native toy Case is not ready.'));f.button('Unlock supported toys').fire('click');assert.deepEqual(f.calls,[]);f.api.dispose();
});
