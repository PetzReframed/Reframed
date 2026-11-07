import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../web/browser-options-panels.js';
import {BROWSER_SOUND_CHANNELS} from '../web/browser-sound-options.js';
const categoryDefaults=Object.fromEntries(BROWSER_SOUND_CHANNELS.map(({key})=>[key,100]));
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
function fixture(){
 const f=dom(),calls=[];let running=true,tick=5,settings={volume:72,...categoryDefaults,muted:false,soundEffects:true,areaSounds:true,onlyWhenActive:false};
 const status=()=>({ready:true,running,paused:!running,canPause:running,canResume:!running,canStep:!running,runtime:{tick}});
 const debug={status:async()=>status(),pause:async()=>{calls.push('pause');running=false;},resume:async()=>{calls.push('resume');running=true;},step:async()=>{calls.push('step');tick++;},diagnosticsText:async()=>JSON.stringify(status())};
 const cheats={snapshot:async()=>({ready:true,pets:[],inventory:{}}),apply:async value=>{calls.push(['cheat',value]);return cheats.snapshot();}};
 const sound={snapshot:async()=>({...settings}),apply:async value=>{calls.push(['apply',value]);settings={...value};return{...settings};}};
 const api=createBrowserOptionsPanels({container:f.container,debug,sound,cheats,reset:async scope=>calls.push(['reset',scope]),onError:error=>calls.push(['error',error.message])});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea')??[],button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 return{...f,api,calls,debug,sound,cheats,overlay,all,button,input};
}

test('Sound reads live settings, Cancel discards all category edits, and Apply alone writes independent volumes and Mute',async()=>{
 const f=fixture();await f.api.open('sound');assert.equal(f.input('Master volume').value,'72');assert.equal(f.input('Petz 5 Sounds On'),undefined,'the original Sound Effects options are not shown');
 for(const {label}of BROWSER_SOUND_CHANNELS){assert.equal(f.input(label).value,'100');f.input(label).value='0';}f.input('Master volume').value='12';f.input('Mute').checked=true;f.button('Cancel').fire('click');assert.deepEqual(f.calls,[]);assert.equal(f.doc.activeElement,f.prior);
 await f.api.open('sound');assert.equal(f.input('Master volume').value,'72');f.input('Master volume').value='33';f.input('Mute').checked=true;f.button('Apply').fire('click');await settle();
 assert.deepEqual(f.calls,[['apply',{volume:33,...categoryDefaults,muted:true}]]);f.api.close();await f.api.open('sound');assert.equal(f.input('Master volume').value,'33');for(const {label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).value,'100');f.api.dispose();
});

test('every category has a distinct labeled range, percentage feedback and Apply mapping',async()=>{
 const f=fixture();await f.api.open('sound');const values={};for(const [index,{key,label}]of BROWSER_SOUND_CHANNELS.entries()){const e=f.input(label),value=index*20;assert.deepEqual([e.type,e.min,e.max,e.step],['range','0','100','1']);e.value=String(value);e.fire('input');assert.equal(e.parentElement.children.at(-1).textContent,`${value}%`);values[key]=value;}
 assert.deepEqual(f.calls,[]);f.button('Apply').fire('click');await settle();assert.deepEqual(f.calls[0],['apply',{volume:72,...values,muted:false}]);f.api.close();await f.api.open('sound');for(const {key,label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).value,String(values[key]));f.api.dispose();
});

test('the wheel over a volume slider moves only it one step a notch, as a trackbar does, and Apply stores it',async()=>{
 const f=fixture();await f.api.open('sound');const master=f.input('Master volume'),pets=f.input(BROWSER_SOUND_CHANNELS[0].label),level=e=>e.parentElement.children.at(-1).textContent;
 const away=master.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(away.prevented,true,'the page does not scroll');
 assert.equal(master.value,'71','a notch away from the user moves toward the start of the range');assert.equal(level(master),'71%');
 master.fire('wheel',{wheelDeltaY:-240,deltaY:200,deltaMode:0});assert.equal(master.value,'73');assert.equal(level(master),'73%');
 master.fire('wheel',{wheelDeltaY:0,deltaY:50,deltaMode:0});assert.equal(master.value,'73','60 of 120 moves nothing yet');master.fire('wheel',{wheelDeltaY:0,deltaY:50,deltaMode:0});assert.equal(master.value,'74','the two halves make a notch');
 master.fire('wheel',{wheelDeltaY:0,deltaY:-1,deltaMode:1});master.fire('wheel',{wheelDeltaY:0,deltaY:-2,deltaMode:1});assert.equal(master.value,'73','3 lines make a notch');
 for(let i=0;i<5;i++)pets.fire('wheel',{wheelDeltaY:-120,deltaY:100,deltaMode:0});assert.equal(pets.value,'100','clamped to the range');assert.equal(level(pets),'100%');
 pets.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(pets.value,'99');
 f.overlay().fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(master.value,'73','the wheel off the sliders moves none');assert.equal(pets.value,'99');
 assert.deepEqual(f.calls,[],'the setting is stored on Apply, as for a drag or an arrow key');f.button('Apply').fire('click');await settle();
 assert.deepEqual(f.calls,[['apply',{volume:73,...categoryDefaults,[BROWSER_SOUND_CHANNELS[0].key]:99,muted:false}]]);f.api.dispose();
});

test('a disabled volume slider ignores the wheel',async()=>{
 const f=fixture();let finish;f.sound.snapshot=()=>new Promise(resolve=>{finish=resolve;});const opening=f.api.open('sound'),master=f.input('Master volume');master.value='50';
 const event=master.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(master.value,'50');assert.equal(event.prevented,undefined);finish({volume:72,...categoryDefaults,muted:false});await opening;f.api.dispose();
});

test('Debug uses service gates and real actions without resuming on close; presentation FPS is in General Options',async()=>{
 const f=fixture();await f.api.open('debug');assert.equal(f.button('Pause').disabled,false);assert.equal(f.button('Resume').disabled,true);assert.equal(f.button('Step one tick').disabled,true);
 f.button('Pause').fire('click');await settle();assert.equal(f.button('Pause').disabled,true);assert.equal(f.button('Step one tick').disabled,false);
 f.button('Step one tick').fire('click');await settle();assert.match(f.input('Diagnostics').value,/"tick":6/);
 assert.equal(f.input('Presentation FPS'),undefined);f.api.close();assert.deepEqual(f.calls,['pause','step']);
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
 const f=fixture();await f.api.open('sound');const panel=f.overlay(),dialog=panel.children.find(e=>e.getAttribute('role')==='dialog'),first=f.all().find(e=>e.tabIndex!==-1),last=f.all().at(-1);last.focus();const tab=panel.fire('keydown',{key:'Tab'});assert.equal(tab.prevented,true);assert.equal(tab.stopped,true);assert.equal(f.doc.activeElement,first);
 first.focus();panel.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,last);const pointer=panel.fire('pointerdown');assert.equal(pointer.stopped,true);panel.fire('keydown',{key:'Escape'});assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);assert.deepEqual(f.calls,[]);f.api.dispose();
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

test('every panel is a classic dialog like General Options: frame, caption with close button, dialog font and classic controls',async()=>{
 for(const kind of ['sound','debug','cheat']){
  const f=fixture();await f.api.open(kind);const dialog=f.overlay().children.find(e=>e.getAttribute('role')==='dialog'),[caption,body]=dialog.children;
  assert.equal(dialog.className,'nd-window nd-frame3');assert.equal(dialog.style.padding,'3px');assert.match(dialog.style.font,/^400 11px "MS Sans Serif","Microsoft Sans Serif"/);assert.equal(dialog.style.letterSpacing,'-0.25px');
  assert.equal(caption.className,'nd-caption nd-has-close');assert.equal(caption.textContent,{sound:'Sound Options',debug:'Debug Options',cheat:'Cheat Options'}[kind]);
  const close=caption.children[0];assert.equal(close.className,'nd-close');assert.equal(close.tabIndex,-1);assert.equal(close.getAttribute('aria-label'),'Close window');
  assert.equal(f.overlay().style.background,'transparent');assert.equal(f.overlay().style.position,'absolute','centred in its container, the game area');
  const all=f.all();assert.ok(all.filter(e=>e.tag==='button'&&e!==close).every(e=>e.className==='nd-push'&&e.style.height==='23px'&&e.style.minWidth==='75px'));
  assert.ok(all.filter(e=>e.tag==='select').every(e=>e.className==='nd-combo'));assert.ok(all.filter(e=>e.tag==='textarea').every(e=>e.className==='nd-edit nd-sunken nd-scroll'));
  assert.equal(f.doc.adoptedStyleSheets.length,1,'the shared classic dialog sheet');assert.match(f.doc.adoptedStyleSheets[0].text,/select\.nd-combo/);
  close.fire('click');assert.equal(f.overlay(),undefined,'the caption close button closes the panel');assert.equal(f.doc.activeElement,f.prior);
 }
});


test('Sound Options has Mute when the game is in the background in place of the original Sound Effects options, applied with Apply',async()=>{
 const f=fixture();let enabled=false,allowed=true;const sets=[];f.sound.backgroundMute={enabled:()=>enabled,set:v=>{sets.push(v);enabled=v;},allowed:()=>allowed};
 await f.api.open('sound');const box=f.input('Mute when the game is in the background');assert.equal(box.type,'checkbox');assert.equal(box.checked,false,'off by default');
 for(const label of ['Petz 5 Sounds On','Play Environment Sounds','Play Sound Effects Only if Front Window','Sound effects','Area sounds','Only sound when active'])assert.equal(f.input(label),undefined,label);
 box.checked=true;f.button('Cancel').fire('click');assert.deepEqual(sets,[],'Cancel discards it');
 await f.api.open('sound');f.input('Mute when the game is in the background').checked=true;f.button('Apply').fire('click');await settle();assert.deepEqual(sets,[true]);
 assert.deepEqual(f.calls.at(-1),['apply',{volume:72,...categoryDefaults,muted:false}],'the native sound service gets only volumes and Mute');
 f.api.close();await f.api.open('sound');assert.equal(f.input('Mute when the game is in the background').checked,true);
 allowed=false;f.api.close();await f.api.open('sound');const locked=f.input('Mute when the game is in the background');assert.equal(locked.disabled,true);locked.checked=false;f.button('Apply').fire('click');await settle();assert.deepEqual(sets,[true],'a disabled control cannot change');
 f.sound.backgroundMute=null;f.api.close();await f.api.open('sound');assert.equal(f.input('Mute when the game is in the background'),undefined,'hidden by PETZ_UI_HIDDEN');f.api.dispose();
});
