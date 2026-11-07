import {createBrowserHostSettings} from '../web/browser-host-options.js';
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
 const hosts={...createBrowserHostSettings()};
 const api=createBrowserOptionsPanels({container:f.container,debug,sound,cheats,hosts,reset:async scope=>calls.push(['reset',scope]),onError:error=>calls.push(['error',error.message])});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea')??[],button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 return{...f,api,calls,debug,sound,cheats,hosts,overlay,all,button,input};
}

test('Sound changes take effect immediately; Cancel restores the opening values and Close keeps edits',async()=>{
 const f=fixture();await f.api.open('sound');assert.equal(f.button('Apply'),undefined);
 const initial={volume:72,...categoryDefaults,muted:false};
 f.input('Master volume').value='33';f.input('Master volume').fire('input');await settle();assert.deepEqual(f.calls.at(-1),['apply',{...initial,volume:33}]);
 f.input('Mute').checked=true;f.input('Mute').fire('change');await settle();assert.equal((await f.sound.snapshot()).muted,true);
 f.button('Cancel').fire('click');await settle();assert.deepEqual(await f.sound.snapshot(),initial);assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);
 await f.api.open('sound');f.input('Master volume').value='48';f.input('Master volume').fire('input');f.button('Close').fire('click');await settle();
 await f.api.open('sound');assert.equal(f.input('Master volume').value,'48');f.input('Master volume').value='12';f.input('Master volume').fire('input');await settle();
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal((await f.sound.snapshot()).volume,48,'Escape restores this opening, not defaults');f.api.dispose();
});


test('every category has immediate independent feedback and a matching sound gain request',async()=>{
 const f=fixture();await f.api.open('sound');const values={};for(const [index,{key,label}]of BROWSER_SOUND_CHANNELS.entries()){const e=f.input(label),value=index*17;assert.deepEqual([e.type,e.min,e.max,e.step],['range','0','100','1']);e.value=String(value);e.fire('input');await settle();assert.equal(e.parentElement.children.at(-1).textContent,`${value}%`);values[key]=value;assert.equal((await f.sound.snapshot())[key],value);}
 assert.deepEqual(f.calls.at(-1),['apply',{volume:72,...values,muted:false}]);f.button('Close').fire('click');await settle();await f.api.open('sound');for(const {key,label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).value,String(values[key]));f.api.dispose();
});


test('wheel input previews only its slider and Cancel reverses the preview',async()=>{
 const f=fixture();await f.api.open('sound');const master=f.input('Master volume'),pets=f.input(BROWSER_SOUND_CHANNELS[0].label),level=e=>e.parentElement.children.at(-1).textContent;
 const away=master.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(away.prevented,true);assert.equal(master.value,'71');assert.equal(level(master),'71%');await settle();assert.equal((await f.sound.snapshot()).volume,71);
 master.fire('wheel',{wheelDeltaY:-240,deltaY:200,deltaMode:0});assert.equal(master.value,'73');
 master.fire('wheel',{wheelDeltaY:0,deltaY:50,deltaMode:0});assert.equal(master.value,'73');master.fire('wheel',{wheelDeltaY:0,deltaY:50,deltaMode:0});assert.equal(master.value,'74');
 master.fire('wheel',{wheelDeltaY:0,deltaY:-1,deltaMode:1});master.fire('wheel',{wheelDeltaY:0,deltaY:-2,deltaMode:1});assert.equal(master.value,'73');
 for(let i=0;i<5;i++)pets.fire('wheel',{wheelDeltaY:-120,deltaY:100,deltaMode:0});assert.equal(pets.value,'100');pets.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(pets.value,'99');
 f.overlay().fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(master.value,'73');await settle();assert.deepEqual(f.calls.at(-1),['apply',{volume:73,...categoryDefaults,[BROWSER_SOUND_CHANNELS[0].key]:99,muted:false}]);
 f.button('Cancel').fire('click');await settle();assert.deepEqual(await f.sound.snapshot(),{volume:72,...categoryDefaults,muted:false});f.api.dispose();
});


test('a disabled volume slider ignores the wheel',async()=>{
 const f=fixture();let finish;f.sound.snapshot=()=>new Promise(resolve=>{finish=resolve;});const opening=f.api.open('sound'),master=f.input('Master volume');master.value='50';await settle();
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
 const f=fixture();let finish;f.sound.snapshot=()=>new Promise(resolve=>{finish=resolve;});const opening=f.api.open('sound');assert.equal(f.button('Apply'),undefined);assert.equal(f.input('Master volume').disabled,true);await settle();
 for(const {label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).disabled,true);
 f.button('Close').fire('click');await f.api.open('debug');const current=f.overlay();finish({volume:9,muted:true,soundEffects:false,areaSounds:false,onlyWhenActive:true});await opening;assert.equal(f.overlay(),current);assert.equal(current.dataset.browserOptions,'debug');
 let complete;f.debug.pause=()=>new Promise(resolve=>{complete=resolve;});f.button('Pause').fire('click');assert.equal(f.button('Pause').disabled,true);f.button('Pause').fire('click');f.api.dispose();complete();await settle();assert.equal(f.overlay(),undefined);await f.api.open('sound');assert.equal(f.overlay(),undefined);
});

test('Failures stay local, failed Sound read cannot Apply, and denied clipboard selects diagnostics',async()=>{
 const f=fixture();f.sound.snapshot=async()=>{throw Error('Worker unavailable');};await f.api.open('sound');assert.equal(f.button('Apply'),undefined);assert.equal(f.input('Master volume').disabled,true);const body=f.overlay().children.find(e=>e.getAttribute('role')==='dialog').children[1];assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'Worker unavailable');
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
 const inventory=f.overlay().querySelectorAll('fieldset').find(e=>e.children.some(n=>n.tag==='legend'&&n.textContent==='Room access'));assert.ok(inventory.children.some(e=>e.textContent.includes('All supported travel rooms are already available.')));f.api.dispose();
});


test('Cheat inventory readiness disables unlock controls and explains the unavailable native Case',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{ready:false,reason:'The native toy Case is not ready.',toys:{available:0,total:0},rooms:{available:17,total:17}}});await f.api.open('cheat');assert.equal(f.button('Unlock supported toys').disabled,true);assert.equal(f.button('Unlock travel rooms').disabled,true);
 const inventory=f.overlay().querySelectorAll('fieldset').find(e=>e.children.some(n=>n.tag==='legend'&&n.textContent==='Toy Case'));assert.ok(inventory.children.some(e=>e.textContent==='The native toy Case is not ready.'));f.button('Unlock supported toys').fire('click');assert.deepEqual(f.calls,[]);f.api.dispose();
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


test('background mute previews immediately and Cancel restores its opening state; policy is retained',async()=>{
 const f=fixture();let enabled=false,allowed=true;const sets=[];f.sound.backgroundMute={enabled:()=>enabled,set:v=>{sets.push(v);enabled=v;},allowed:()=>allowed};
 await f.api.open('sound');const box=f.input('Mute when the game is in the background');assert.equal(box.checked,false);box.checked=true;box.fire('change');assert.equal(enabled,true);f.button('Cancel').fire('click');await settle();assert.deepEqual(sets,[true,false]);
 await f.api.open('sound');f.input('Mute when the game is in the background').checked=true;f.input('Mute when the game is in the background').fire('change');f.button('Close').fire('click');await settle();assert.equal(enabled,true);
 allowed=false;await f.api.open('sound');const locked=f.input('Mute when the game is in the background');assert.equal(locked.disabled,true);locked.checked=false;locked.fire('change');assert.equal(enabled,true);f.api.dispose();
});

test('rapid input coalesces behind a pending write and Cancel waits before restoring',async()=>{
 const f=fixture();let finish;const writes=[];f.sound.apply=value=>{writes.push({...value});return new Promise(resolve=>{finish=()=>resolve(value);});};await f.api.open('sound');const slider=f.input('Master volume');
 slider.value='20';slider.fire('input');await settle();assert.equal(writes.length,1);assert.equal(slider.disabled,false);
 slider.value='30';slider.fire('input');slider.value='40';slider.fire('input');assert.equal(writes.length,1);assert.equal(slider.value,'40');
 f.button('Cancel').fire('click');assert.equal(slider.disabled,true);finish();await settle();assert.equal(writes[1].volume,40);assert.ok(f.overlay());finish();await settle();assert.equal(writes[2].volume,72);assert.ok(f.overlay());finish();await settle();assert.equal(f.overlay(),undefined);f.api.dispose();
});

test('a failed preview remains visible and Cancel can restore after the failure',async()=>{
 const f=fixture();await f.api.open('sound');const apply=f.sound.apply;f.sound.apply=async()=>{throw Error('Write failed');};f.input('Master volume').value='9';f.input('Master volume').fire('input');await settle();
 const body=f.overlay().children[0].children[1];assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'Write failed');assert.equal(f.input('Master volume').disabled,false);
 f.sound.apply=apply;f.button('Cancel').fire('click');await settle();assert.equal((await f.sound.snapshot()).volume,72);assert.equal(f.overlay(),undefined);f.api.dispose();
});

test('reopening waits for a previous live write before taking its cancellation baseline',async()=>{
 const f=fixture();const apply=f.sound.apply;let finish;f.sound.apply=value=>new Promise(resolve=>{finish=async()=>resolve(await apply(value));});await f.api.open('sound');f.input('Master volume').value='60';f.input('Master volume').fire('input');await settle();
 f.api.close();const opening=f.api.open('sound');assert.equal(f.input('Master volume').disabled,true);finish();await opening;assert.equal(f.input('Master volume').value,'60');f.api.dispose();
});

test('Close retries a failed preview and keeps the displayed settings only after a successful write',async()=>{
 const f=fixture(),apply=f.sound.apply;await f.api.open('sound');
 f.sound.apply=async()=>{throw Error('Write failed');};f.input('Master volume').value='9';f.input('Master volume').fire('input');await settle();
 f.button('Close').fire('click');await settle();assert.ok(f.overlay(),'a failed retry keeps the panel open');assert.equal((await f.sound.snapshot()).volume,72);
 f.sound.apply=apply;f.button('Close').fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal((await f.sound.snapshot()).volume,9);
 await f.api.open('sound');assert.equal(f.input('Master volume').value,'9');f.api.dispose();
});

test('Close recovers the latest coalesced values after an earlier preview rejects',async()=>{
 const f=fixture(),apply=f.sound.apply,writes=[];let reject;
 f.sound.apply=value=>{writes.push({...value});return new Promise((_resolve,fail)=>{reject=fail;});};await f.api.open('sound');
 const master=f.input('Master volume');master.value='20';master.fire('input');await settle();
 master.value='30';master.fire('input');master.value='40';master.fire('input');f.input('Mute').checked=true;f.input('Mute').fire('change');
 assert.equal(writes.length,1);reject(Error('First preview failed'));await settle();
 f.sound.apply=async value=>{writes.push({...value});return apply(value);};f.button('Close').fire('click');await settle();
 assert.deepEqual(writes.map(v=>[v.volume,v.muted]),[[20,false],[40,true]]);assert.equal(f.overlay(),undefined);
 assert.deepEqual(await f.sound.snapshot(),{volume:40,...categoryDefaults,muted:true});f.api.dispose();
});

test('Cancel rollback completes before a concurrent reopen captures its baseline',async()=>{
 const f=fixture(),apply=f.sound.apply,finish=[];
 f.sound.apply=value=>new Promise(resolve=>finish.push(async()=>resolve(await apply(value))));
 await f.api.open('sound');f.input('Master volume').value='60';f.input('Master volume').fire('input');await settle();
 f.button('Cancel').fire('click');const opening=f.api.open('sound');
 await finish.shift()();await settle();
 assert.equal(f.input('Master volume').disabled,true,'new panel must still await rollback');
 await finish.shift()();await opening;assert.equal(f.input('Master volume').value,'72');f.api.dispose();
});


test('Hosts preview per room and restore on Cancel, Escape and panel replacement; OK persists',async()=>{
 const f=fixture();await f.api.open('hosts');assert.equal(f.all().filter(e=>e.tag==='select').length,10);assert.equal(f.input('Wild West').children.find(e=>e.value==='modded').disabled,true);
 f.input('Wild West').value='all';f.input('Wild West').fire('change');await settle();assert.equal(f.hosts.get('wildWest'),'all');assert.equal(f.hosts.get('southSeas'),'original');
 f.button('Cancel').fire('click');await settle();assert.equal(f.hosts.get('wildWest'),'original');assert.equal(f.overlay(),undefined);
 await f.api.open('hosts');f.input('South Seas').value='none';f.input('South Seas').fire('change');f.button('OK').fire('click');await settle();assert.equal(f.hosts.get('southSeas'),'none');
 await f.api.open('hosts');f.input('South Seas').value='original';f.input('South Seas').fire('change');f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.hosts.get('southSeas'),'none');
 await f.api.open('hosts');f.input('South Seas').value='all';f.input('South Seas').fire('change');await f.api.open('debug');assert.equal(f.hosts.get('southSeas'),'none');f.api.dispose();
});


test('Hosts Cancel drains pending worker previews before rollback and a concurrent reopen',async()=>{
 const f=fixture(),apply=f.hosts.apply,pending=[];f.hosts.apply=value=>new Promise(resolve=>pending.push(()=>resolve(apply(value))));
 await f.api.open('hosts');f.input('Wild West').value='none';f.input('Wild West').fire('change');await settle();
 f.button('Cancel').fire('click');const reopen=f.api.open('hosts');assert.equal(pending.length,1);
 pending.shift()();await settle();assert.equal(pending.length,1,'rollback queued after live preview');assert.equal(f.input('Wild West').disabled,true);f.input('Wild West').value='all';f.input('Wild West').fire('change');assert.equal(pending.length,1,'closing dialog cannot append a late preview');pending.shift()();await reopen;
 assert.equal(f.input('Wild West').value,'original');assert.equal(f.hosts.get('wildWest'),'original');
 f.hosts.apply=apply;f.api.dispose();await settle();
});

test('Hosts failed initial read leaves controls disabled and can close and reopen',async()=>{
 const f=fixture(),snapshot=f.hosts.snapshot;f.hosts.snapshot=async()=>{throw Error('read unavailable');};await f.api.open('hosts');assert.equal(f.input('Wild West').disabled,true);
 f.button('Cancel').fire('click');await settle();assert.equal(f.overlay(),undefined);f.hosts.snapshot=snapshot;await f.api.open('hosts');assert.equal(f.input('Wild West').disabled,false);f.api.dispose();await settle();
});

for(const dismissal of ['Cancel','Escape'])test(`Hosts failed OK followed by ${dismissal} restores opening policy`,async()=>{
 const f=fixture(),apply=f.hosts.apply;await f.api.open('hosts');
 f.input('Wild West').value='none';f.input('Wild West').fire('change');await settle();assert.equal(f.hosts.get('wildWest'),'none');
 f.hosts.apply=async()=>{throw Error('storage quota');};f.button('OK').fire('click');await settle();
 assert.ok(f.overlay(),'failed OK keeps the dialog open');assert.equal(f.input('Wild West').disabled,false);
 f.hosts.apply=apply;if(dismissal==='Escape')f.overlay().fire('keydown',{key:'Escape'});else f.button('Cancel').fire('click');await settle();
 assert.equal(f.overlay(),undefined);assert.equal(f.hosts.get('wildWest'),'original','dismissal must roll back even after a failed OK');f.api.dispose();
});

test('Hosts pending rollback cannot reopen a panel after disposal',async()=>{
 const f=fixture(),apply=f.hosts.apply;await f.api.open('hosts');
 f.input('Wild West').value='none';f.input('Wild West').fire('change');await settle();
 let finish;f.hosts.apply=value=>new Promise(resolve=>{finish=()=>resolve(apply(value));});
 const opening=f.api.open('debug');await settle();assert.equal(typeof finish,'function','replacement awaits rollback');
 f.api.dispose();finish();await opening;await settle();
 assert.equal(f.hosts.get('wildWest'),'original');assert.equal(Boolean(f.overlay()),false,'a disposed panel manager must not create the queued replacement');
});


test('Hosts visible previews and OK retain hidden room settings, and Cancel restores the full snapshot',async()=>{
 const f=fixture();for(const key of ['adoptionCenter','familyRoom','nursery','kitchen','salon'])f.hosts.set(key,'none');const initial=f.hosts.snapshot();
 await f.api.open('hosts');f.input('Wild West').value='all';f.input('Wild West').fire('change');await settle();
 for(const key of ['adoptionCenter','familyRoom','nursery','kitchen','salon'])assert.equal(f.hosts.get(key),'none');
 f.button('OK').fire('click');await settle();assert.deepEqual(f.hosts.snapshot(),{...initial,wildWest:'all'});
 await f.api.open('hosts');f.input('South Seas').value='none';f.input('South Seas').fire('change');await settle();f.button('Cancel').fire('click');await settle();assert.deepEqual(f.hosts.snapshot(),{...initial,wildWest:'all'});f.api.dispose();
});

test('empty visible rooms expose only No hosts and omit explanatory rows',async()=>{
 const f=fixture();await f.api.open('hosts');for(const label of ['Beach','Asian Temple','Fantasy Castle','Haunted Mansion']){const select=f.input(label);assert.equal(select.value,'none');assert.deepEqual(select.children.filter(e=>e.disabled).map(e=>e.value),['original','modded','all']);}
 assert.equal(f.all().some(e=>e.textContent==='No hosts are assigned to this room.'),false);f.api.dispose();await settle();
});
