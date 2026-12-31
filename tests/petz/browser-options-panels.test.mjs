import {createBrowserRehomeSetting,createBrowserReportSetting,createBrowserOnlineOptions,REPORTS_KEY,REPORTS_SERVER_KEY} from '../../web/shared/browser-online-options.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserHostSettings} from '../../web/petz/browser-host-options.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionsPanels} from '../../web/petz/browser-options-panels.js';
import {browserLatestWrites} from '../../web/shared/browser-options-panels.js';
import {BROWSER_SOUND_CHANNELS} from '../../web/petz/browser-sound-options.js';
import {createBrowserKeybindSettings,BROWSER_KEYBIND_DEFAULTS} from '../../web/petz/browser-keybind-settings.js';
import {TEST_PETS} from './test-pets.js';
// The cheat rows name the test male cat and the test female dog.
const CAT=TEST_PETS.maleCat.name,DOG=TEST_PETS.femaleDog.name;
const categoryDefaults=Object.fromEntries(BROWSER_SOUND_CHANNELS.map(({key})=>[key,100]));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('Keybind Options previews changes, rejects duplicates, restores defaults, Cancel restores its opening snapshot, and the caption X and Escape keep the change',async()=>{
 const f=fixture();await f.api.open('keybind');const photo=()=>f.input('Take A Photo / Open Camera');
 assert.equal(photo().value,'Space');assert.equal(f.button('Apply'),undefined);
 photo().value='KeyP';photo().fire('change');await settle();assert.equal(f.keybinds.snapshot().photo,'KeyP');
 const up=f.input('Drive Toy Forward');up.value='KeyP';up.fire('change');assert.equal(up.value,'ArrowUp');assert.equal(f.keybinds.snapshot().up,'ArrowUp');
 const alerts=[];const visit=n=>{if(n.getAttribute('role')==='alert')alerts.push(n);for(const child of n.children)visit(child);};visit(f.overlay());assert.match(alerts[0].textContent,/P is already assigned/);
 // No Close button: the caption's X keeps the chosen keys and closes, as Escape does.
 assert.equal(f.button('Close'),undefined);f.x().fire('click');await settle();assert.equal(f.overlay(),undefined);
 await f.api.open('keybind');assert.equal(photo().value,'KeyP');f.button('Reset Defaults').fire('click');await settle();assert.deepEqual(f.keybinds.snapshot(),BROWSER_KEYBIND_DEFAULTS);
 f.button('Cancel').fire('click');await settle();assert.equal(f.keybinds.snapshot().photo,'KeyP');assert.equal(f.overlay(),undefined);
 await f.api.open('keybind');photo().value='';photo().fire('change');await settle();assert.equal(f.keybinds.snapshot().photo,null);
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.keybinds.snapshot().photo,null,'Escape keeps the change, as the caption X does');assert.equal(f.overlay(),undefined);f.api.dispose();
});

test('Keybind Options reassigns the menu shortcut, rejects conflicts and resets M',async()=>{
 const f=fixture();await f.api.open('keybind');
 const menu=f.input('Show Or Hide The Menu Bar');
 assert.equal(menu.value,'KeyM');
 menu.value='Space';menu.fire('change');assert.equal(menu.value,'KeyM');
 menu.value='KeyG';menu.fire('change');await settle();assert.equal(f.keybinds.snapshot().menu,'KeyG');
 f.button('Reset Defaults').fire('click');await settle();assert.equal(menu.value,'KeyM');
 assert.equal(f.keybinds.snapshot().menu,'KeyM');f.api.dispose();await settle();
});

// X and Escape keep changes. Only Cancel puts the opening values back.
test('Keybind Escape and the caption X keep the change, and wait for a pending preview',async()=>{
 const f=fixture(),apply=f.keybinds.apply,pending=[];f.keybinds.apply=value=>new Promise(resolve=>pending.push(()=>resolve(apply(value))));
 await f.api.open('keybind');const photo=f.input('Take A Photo / Open Camera');photo.value='KeyP';photo.fire('change');await settle();assert.equal(pending.length,1);
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.ok(f.overlay(),'not while the write is under way');assert.equal(pending.length,1,'no rollback is queued');
 pending.shift()();await settle();assert.equal(f.keybinds.snapshot().photo,'KeyP');
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.equal(f.keybinds.snapshot().photo,'KeyP');
 await f.api.open('keybind');const again=f.input('Take A Photo / Open Camera');again.value='KeyZ';again.fire('change');await settle();pending.shift()();await settle();
 f.all().find(e=>e.className==='nd-close').fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal(f.keybinds.snapshot().photo,'KeyZ');f.api.dispose();await settle();
});

for(const dismissal of ['Cancel'])test(`Keybind ${dismissal} drains a pending preview before restoring its snapshot`,async()=>{
 const f=fixture(),apply=f.keybinds.apply,pending=[];f.keybinds.apply=value=>new Promise(resolve=>pending.push(()=>resolve(apply(value))));
 await f.api.open('keybind');const photo=f.input('Take A Photo / Open Camera');photo.value='KeyP';photo.fire('change');await settle();assert.equal(pending.length,1);
 f.button('Cancel').fire('click');
 const reopening=f.api.open('keybind');pending.shift()();await settle();assert.equal(pending.length,1,'rollback follows the preview');assert.equal(photo.disabled,true);
 photo.value='KeyZ';photo.fire('change');assert.equal(pending.length,1,'dismissal blocks additional changes');
 pending.shift()();await reopening;assert.deepEqual(f.keybinds.snapshot(),BROWSER_KEYBIND_DEFAULTS);assert.equal(f.input('Take A Photo / Open Camera').value,'Space');f.api.dispose();await settle();
});

test('Keybind Options uses localized labels and keeps the panel usable after storage failure',async()=>{
 const f=fixture({i18n:createBrowserI18n({messages:{'keybinds.title':'Controls','keybinds.action.photo':'Camera key','keybinds.reset':'Original controls'}})});
 const apply=f.keybinds.apply;f.keybinds.apply=()=>{throw Error('storage full');};
 await f.api.open('keybind');assert.equal(f.overlay().children[0].getAttribute('aria-label'),'Controls');const control=f.input('Camera key');assert.equal(control.value,'Space');assert.ok(f.button('Original controls'));
 control.value='KeyP';control.fire('change');await settle();assert.equal(control.value,'Space');assert.equal(control.disabled,false);assert.deepEqual(f.calls.at(-1),['error','storage full']);
 f.keybinds.apply=apply;control.value='KeyP';control.fire('change');await settle();assert.equal(f.keybinds.snapshot().photo,'KeyP');f.api.dispose();await settle();
});
test('Sound translated chrome preserves all stable numeric channel keys and Cancel snapshot',async()=>{
 const messages={'soundOptions.title':'Audio controls','soundOptions.master':'Main level','soundOptions.levels':'Levels','soundOptions.mute':'Silence','soundOptions.cancel':'Undo changes','soundOptions.percent':'{value} percent'};
 for(const {id}of BROWSER_SOUND_CHANNELS)messages['soundOptions.channel.'+id]='Channel '+id;
 const f=fixture({i18n:createBrowserI18n({messages})});await f.api.open('sound');
 const dialog=f.overlay().children.find(e=>e.getAttribute('role')==='dialog');assert.equal(dialog.getAttribute('aria-label'),'Audio controls');
 const initial={volume:72,...categoryDefaults,muted:false},expected={...initial};
 const sliders=[['volume','Main level'],...BROWSER_SOUND_CHANNELS.map(({id,key})=>[key,'Channel '+id])];
 for(let i=0;i<sliders.length;i++){
  const [key,label]=sliders[i],control=f.input(label);assert.equal(control.type,'range');control.value=String(20+i);control.fire('input');expected[key]=20+i;await settle();
  assert.deepEqual(f.calls.at(-1),['apply',{[key]:20+i}],'a write carries the moved level alone');assert.deepEqual(await f.sound.snapshot(),expected);assert.equal(control.parentElement.children.find(e=>e.tag==='output').textContent,`${20+i} percent`);
 }
 f.input('Silence').checked=true;f.input('Silence').fire('change');await settle();assert.equal((await f.sound.snapshot()).muted,true);
 f.button('Undo changes').fire('click');await settle();assert.deepEqual(await f.sound.snapshot(),initial);assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);f.api.dispose();
});

test('Sound partial catalog fallback, wheel format and the translated caption X keep exact edits',async()=>{
 const f=fixture({i18n:createBrowserI18n({messages:{'dialog.closeWindow':'Keep audio','soundOptions.percent':'Level {value}'}})});await f.api.open('sound');
 const control=f.input('Master Volume'),output=control.parentElement.children.find(e=>e.tag==='output');assert.equal(output.textContent,'Level 72');assert.ok(f.input('Pets Volume'));assert.ok(f.button('Cancel'));
 control.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});await settle();assert.equal(output.textContent,`Level ${control.value}`);const edited=Number(control.value);assert.notEqual(edited,72);
 assert.equal(f.button('Close'),undefined);f.input('Keep audio').fire('click');await settle();await f.api.open('sound');assert.equal(f.input('Master Volume').value,String(edited));f.api.dispose();await settle();
});

test('Sound translated background mute rolls back and backend errors remain literal',async()=>{
 const messages={'soundOptions.backgroundMute':'Silence background','soundOptions.cancel':'Restore audio'};
 const f=fixture({i18n:createBrowserI18n({messages})});let muted=false;const writes=[];f.sound.backgroundMute={enabled:()=>muted,set:value=>{muted=value;writes.push(value);},allowed:()=>true};
 await f.api.open('sound');const box=f.input('Silence background');box.checked=true;box.fire('change');assert.equal(muted,true);f.button('Restore audio').fire('click');await settle();assert.deepEqual(writes,[true,false]);
 f.sound.apply=async()=>{throw Error('literal {value} <device>');};await f.api.open('sound');f.input('Master Volume').value='11';f.input('Master Volume').fire('input');await settle();assert.deepEqual(f.calls.at(-1),['error','literal {value} <device>']);
 f.api.dispose();await settle();
});
function dom(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{navigator:{clipboard:{writeText:async()=>{}}},CSSStyleSheet:class{replaceSync(text){this.text=text;}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,checked:false,tabIndex:0,value:'',textContent:'',parentElement:null,
  setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};event.stopPropagation??=()=>{event.stopped=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;},select(){this.selected=true;},querySelectorAll(selector){const tags=selector.split(','),out=[];const visit=n=>{for(const c of n.children){if(tags.includes(c.tag))out.push(c);visit(c);}};visit(this);return out;}});
 doc.root=doc.createElement('main');const prior=doc.createElement('button');doc.root.appendChild(prior);prior.focus();return{doc,container:doc.root,prior};
}
function fixture({i18n,help=null,editor,breed}={}){
 // The levels as both games keep them: a write may name any part, the rest stays.
 const f=dom(),calls=[];let running=true,tick=5,settings={volume:72,...categoryDefaults,muted:false};
 const status=()=>({ready:true,running,paused:!running,canPause:running,canResume:!running,canStep:!running,runtime:{tick}});
 const debug={status:async()=>status(),pause:async()=>{calls.push('pause');running=false;},resume:async()=>{calls.push('resume');running=true;},step:async()=>{calls.push('step');tick++;},diagnosticsText:async()=>JSON.stringify(status())};
 const cheats={snapshot:async()=>({ready:true,pets:[],inventory:{}}),apply:async value=>{calls.push(['cheat',value]);return cheats.snapshot();}};
 const sound={snapshot:async()=>({...settings}),apply:async value=>{calls.push(['apply',value]);settings={...settings,...value};return{...settings};}};
 const hosts={...createBrowserHostSettings()},keybinds={...createBrowserKeybindSettings()};
 const api=createBrowserOptionsPanels({container:f.container,i18n,debug,sound,cheats,hosts,keybinds,editor,breed,help,reset:async scope=>calls.push(['reset',scope]),onError:error=>calls.push(['error',error.message])});
 const overlay=()=>f.container.children.find(e=>e.dataset.browserOptions),all=()=>overlay()?.children.find(e=>e.getAttribute('role')==='dialog').querySelectorAll('button,input,select,textarea')??[],button=name=>all().find(e=>e.tag==='button'&&e.textContent===name),input=name=>all().find(e=>e.getAttribute('aria-label')===name);
 // x(): the caption's close box.
 return{...f,api,calls,debug,sound,cheats,hosts,keybinds,overlay,all,button,input,x:()=>all().find(e=>e.className==='nd-close')};
}

test('The options footer orders the keep action, optional rollback and Help, with the same result as X',async()=>{
 const pages=[],f=fixture({help:name=>pages.push(name)});
 for(const [kind,page,rollback]of [['sound','sound-and-general-options',true],['keybind','keybind-options',true],['hosts','hosts-options',false],['debug','debug-options',false]]){
  await f.api.open(kind);
  const row=f.button('Help').parentElement;
  assert.deepEqual(row.children.map(b=>b.textContent),rollback?['OK','Cancel','Help']:['Close','Help']);
  f.button('Help').fire('click');assert.equal(pages.at(-1),page);assert.ok(f.overlay());
  if(kind==='sound'){const slider=f.input('Master Volume');slider.value='41';slider.fire('input');}
  row.children[0].fire('click');await settle();assert.ok(!f.overlay());
  if(kind==='sound')assert.equal((await f.sound.snapshot()).volume,41);
 }
 f.api.dispose();
});

test('Sound changes take effect immediately; Cancel restores the opening values, and the caption X and Escape keep edits',async()=>{
 const f=fixture();await f.api.open('sound');assert.equal(f.button('Apply'),undefined);
 const initial={volume:72,...categoryDefaults,muted:false};
 f.input('Master Volume').value='33';f.input('Master Volume').fire('input');await settle();assert.deepEqual(f.calls.at(-1),['apply',{volume:33}]);
 f.input('Mute').checked=true;f.input('Mute').fire('change');await settle();assert.deepEqual(f.calls.at(-1),['apply',{muted:true}],'Mute alone');assert.equal((await f.sound.snapshot()).muted,true);
 f.button('Cancel').fire('click');await settle();assert.deepEqual(f.calls.at(-1),['apply',{volume:72,muted:false}],'Cancel puts back what was changed here, nothing else');assert.deepEqual(await f.sound.snapshot(),initial);assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);
 await f.api.open('sound');f.input('Master Volume').value='48';f.input('Master Volume').fire('input');assert.equal(f.button('Close'),undefined);f.x().fire('click');await settle();
 await f.api.open('sound');assert.equal(f.input('Master Volume').value,'48');f.input('Master Volume').value='12';f.input('Master Volume').fire('input');await settle();
 f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal((await f.sound.snapshot()).volume,12,'Escape keeps the edit, as the caption X does');assert.equal(f.overlay(),undefined);f.api.dispose();
});


test('every category has immediate independent feedback and a matching sound gain request',async()=>{
 const f=fixture();await f.api.open('sound');const values={};for(const [index,{key,label}]of BROWSER_SOUND_CHANNELS.entries()){const e=f.input(label),value=index*17;assert.deepEqual([e.type,e.min,e.max,e.step],['range','0','100','1']);e.value=String(value);e.fire('input');await settle();assert.equal(e.parentElement.children.at(-1).textContent,`${value}%`);values[key]=value;assert.equal((await f.sound.snapshot())[key],value);}
 const last=BROWSER_SOUND_CHANNELS.at(-1).key;assert.deepEqual(f.calls.at(-1),['apply',{[last]:values[last]}]);assert.equal(f.calls.length,BROWSER_SOUND_CHANNELS.length,'one write a move');assert.deepEqual(await f.sound.snapshot(),{volume:72,...values,muted:false});f.x().fire('click');await settle();await f.api.open('sound');for(const {key,label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).value,String(values[key]));f.api.dispose();
});


test('wheel input previews only its slider and Cancel reverses the preview',async()=>{
 const f=fixture();await f.api.open('sound');const master=f.input('Master Volume'),pets=f.input(BROWSER_SOUND_CHANNELS[0].label),level=e=>e.parentElement.children.at(-1).textContent;
 const away=master.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(away.prevented,true);assert.equal(master.value,'71');assert.equal(level(master),'71%');await settle();assert.equal((await f.sound.snapshot()).volume,71);
 master.fire('wheel',{wheelDeltaY:-240,deltaY:200,deltaMode:0});assert.equal(master.value,'73');
 master.fire('wheel',{wheelDeltaY:0,deltaY:50,deltaMode:0});assert.equal(master.value,'73');master.fire('wheel',{wheelDeltaY:0,deltaY:50,deltaMode:0});assert.equal(master.value,'74');
 master.fire('wheel',{wheelDeltaY:0,deltaY:-1,deltaMode:1});master.fire('wheel',{wheelDeltaY:0,deltaY:-2,deltaMode:1});assert.equal(master.value,'73');
 for(let i=0;i<5;i++)pets.fire('wheel',{wheelDeltaY:-120,deltaY:100,deltaMode:0});assert.equal(pets.value,'100');pets.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(pets.value,'99');
 f.overlay().fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(master.value,'73');await settle();assert.deepEqual(f.calls.at(-1),['apply',{volume:73,[BROWSER_SOUND_CHANNELS[0].key]:99}],'two sliders moved while a write waits: both land in the next one');assert.deepEqual(await f.sound.snapshot(),{volume:73,...categoryDefaults,[BROWSER_SOUND_CHANNELS[0].key]:99,muted:false});
 f.button('Cancel').fire('click');await settle();assert.deepEqual(await f.sound.snapshot(),{volume:72,...categoryDefaults,muted:false});f.api.dispose();
});


test('a disabled volume slider ignores the wheel',async()=>{
 const f=fixture();let finish;f.sound.snapshot=()=>new Promise(resolve=>{finish=resolve;});const opening=f.api.open('sound'),master=f.input('Master Volume');master.value='50';await settle();
 const event=master.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});assert.equal(master.value,'50');assert.equal(event.prevented,undefined);finish({volume:72,...categoryDefaults,muted:false});await opening;f.api.dispose();
});

test('Debug uses service gates and real actions without resuming on close; presentation FPS is in General Options',async()=>{
 const f=fixture();await f.api.open('debug');assert.equal(f.button('Pause').disabled,false);assert.equal(f.button('Resume').disabled,true);assert.equal(f.button('Step One Tick').disabled,true);
 f.button('Pause').fire('click');await settle();assert.equal(f.button('Pause').disabled,true);assert.equal(f.button('Step One Tick').disabled,false);
 f.button('Step One Tick').fire('click');await settle();assert.match(f.input('Diagnostics').value,/"tick":6/);
 assert.equal(f.input('Presentation FPS'),undefined);f.api.close();assert.deepEqual(f.calls,['pause','step']);
 await f.api.open('debug');f.button('Resume').fire('click');await settle();assert.equal(f.button('Step One Tick').disabled,true);assert.equal(f.calls.at(-1),'resume');f.api.dispose();
});

test('Debug room geometry checkbox waits for its command and keeps visibility when closed while paused',async()=>{
 const plain=fixture();await plain.api.open('debug');assert.equal(plain.input('Show Room Boundaries And Hitboxes'),undefined);plain.api.dispose();
 const f=fixture({i18n:createBrowserI18n({messages:{'debug.geometry':'Outline interactions'}})}),status=f.debug.status;let shown=false,finish;
 f.debug.status=async()=>({...await status(),geometry:shown,canSetGeometry:true});
 f.debug.setGeometry=value=>new Promise(resolve=>{f.calls.push(['geometry',value]);finish=()=>{shown=value;resolve();};});
 await f.api.open('debug');const box=f.input('Outline interactions');assert.equal(box.checked,false);assert.equal(box.disabled,false);
 f.button('Pause').fire('click');await settle();box.checked=true;box.fire('change');assert.equal(box.disabled,true);assert.equal(f.button('Resume').disabled,true);
 box.fire('change');assert.deepEqual(f.calls,['pause',['geometry',true]]);finish();await settle();assert.equal(box.checked,true);assert.equal(box.disabled,false);
 f.x().fire('click');await settle();assert.equal(f.overlay(),undefined);assert.deepEqual(f.calls,['pause',['geometry',true]]);
 await f.api.open('debug');assert.equal(f.input('Outline interactions').checked,true);assert.equal(f.button('Resume').disabled,false);
 f.input('Outline interactions').checked=false;f.input('Outline interactions').fire('change');finish();await settle();assert.equal(f.input('Outline interactions').checked,false);f.api.dispose();
});

test('Debug room geometry checkbox respects runtime gates and restores state after a failed command',async()=>{
 const f=fixture(),status=f.debug.status;let allowed=false;
 f.debug.status=async()=>({...await status(),geometry:true,canSetGeometry:allowed});
 f.debug.setGeometry=async value=>{f.calls.push(['geometry',value]);throw Error('geometry write failed');};
 await f.api.open('debug');const box=f.input('Show Room Boundaries And Hitboxes');assert.equal(box.checked,true);assert.equal(box.disabled,true);
 box.checked=false;box.fire('change');assert.deepEqual(f.calls,[]);
 allowed=true;f.button('Refresh Diagnostics').fire('click');await settle();assert.equal(box.disabled,false);assert.equal(box.checked,true);
 box.checked=false;box.fire('change');await settle();assert.equal(box.checked,true);assert.equal(box.disabled,false);assert.deepEqual(f.calls,[['geometry',false],['error','geometry write failed']]);f.api.dispose();
});

test('Reset requires an explicit impact choice and forwards exactly that scope',async()=>{
 const f=fixture();await f.api.open('debug');const reset=f.button('Reset Game');assert.equal(reset.disabled,true);reset.fire('click');assert.deepEqual(f.calls,[]);
 f.input('Reset Scope').value='rooms';f.input('Reset Scope').fire('change');assert.equal(reset.disabled,false);reset.fire('click');await settle();assert.deepEqual(f.calls,[['reset','rooms']]);
 f.api.close();await f.api.open('debug');assert.equal(f.input('Reset Scope').value,'');assert.equal(f.button('Reset Game').disabled,true);assert.deepEqual(f.input('Reset Scope').children.map(e=>e.value),['','rooms','all']);f.input('Reset Scope').value='invalid';f.input('Reset Scope').fire('change');assert.equal(f.button('Reset Game').disabled,true);f.button('Reset Game').fire('click');await settle();assert.deepEqual(f.calls,[['reset','rooms']]);f.input('Reset Scope').value='all';f.input('Reset Scope').fire('change');assert.equal(f.button('Reset Game').disabled,false);f.button('Reset Game').fire('click');await settle();assert.deepEqual(f.calls.at(-1),['reset','all']);f.api.dispose();
});

test('Pending reads disable actions; closed and replaced panels ignore stale completion',async()=>{
 const f=fixture();let finish;f.sound.snapshot=()=>new Promise(resolve=>{finish=resolve;});const opening=f.api.open('sound');assert.equal(f.button('Apply'),undefined);assert.equal(f.input('Master Volume').disabled,true);await settle();
 for(const {label}of BROWSER_SOUND_CHANNELS)assert.equal(f.input(label).disabled,true);
 f.x().fire('click');await f.api.open('debug');const current=f.overlay();finish({volume:9,muted:true,soundEffects:false,areaSounds:false,onlyWhenActive:true});await opening;assert.equal(f.overlay(),current);assert.equal(current.dataset.browserOptions,'debug');
 let complete;f.debug.pause=()=>new Promise(resolve=>{complete=resolve;});f.button('Pause').fire('click');assert.equal(f.button('Pause').disabled,true);f.button('Pause').fire('click');f.api.dispose();complete();await settle();assert.equal(f.overlay(),undefined);await f.api.open('sound');assert.equal(f.overlay(),undefined);
});

test('Failures stay local, failed Sound read cannot Apply, and denied clipboard selects diagnostics',async()=>{
 const f=fixture();f.sound.snapshot=async()=>{throw Error('Worker unavailable');};await f.api.open('sound');assert.equal(f.button('Apply'),undefined);assert.equal(f.input('Master Volume').disabled,true);const body=f.overlay().children.find(e=>e.getAttribute('role')==='dialog').children[1];assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'Worker unavailable');
 await f.api.open('debug');f.doc.defaultView.navigator.clipboard.writeText=async()=>{throw Error('Denied');};f.button('Copy Diagnostics').fire('click');await settle();assert.equal(f.input('Diagnostics').selected,true);assert.equal(f.doc.activeElement,f.input('Diagnostics'));assert.ok(f.input('Diagnostics').value.includes('"tick":5'));
 let copied;f.doc.defaultView.navigator.clipboard.writeText=async text=>{copied=text;};f.button('Copy Diagnostics').fire('click');await settle();assert.equal(copied,f.input('Diagnostics').value);f.api.dispose();
});

test('Escape restores focus and Tab is contained without sending gameplay events',async()=>{
 const f=fixture();await f.api.open('sound');const panel=f.overlay(),dialog=panel.children.find(e=>e.getAttribute('role')==='dialog'),first=f.all().find(e=>e.tabIndex!==-1),last=f.all().at(-1);last.focus();const tab=panel.fire('keydown',{key:'Tab'});assert.equal(tab.prevented,true);assert.equal(tab.stopped,true);assert.equal(f.doc.activeElement,first);
 first.focus();panel.fire('keydown',{key:'Tab',shiftKey:true});assert.equal(f.doc.activeElement,last);const pointer=panel.fire('pointerdown');assert.equal(pointer.stopped,true);panel.fire('keydown',{key:'Escape'});assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);assert.deepEqual(f.calls,[]);f.api.dispose();
});


test('Pet Manager retains an explicit pet selection until the pet disappears',async()=>{
 const kind='pet-manager',title='Pet Manager';
 const f=fixture();f.cheats.snapshot=async()=>({ready:false,reason:'Wait for the current action to finish.',pets:[],inventory:{}});await f.api.open(kind);
 assert.equal(f.overlay().dataset.browserOptions,kind);assert.equal(f.overlay().children[0].getAttribute('aria-label'),title);assert.equal(f.input('Pet').disabled,true);assert.equal(f.input('Pet').children[0].textContent,'No Pets Available');
 f.cheats.snapshot=async()=>({ready:true,pets:[{id:'one',name:CAT},{id:'two',name:DOG}],inventory:{}});f.button('Refresh').fire('click');await settle();assert.equal(f.input('Pet').value,'');assert.equal(f.input('Pet').disabled,false);
 f.input('Pet').value='two';f.input('Pet').fire('change');f.button('Refresh').fire('click');await settle();assert.equal(f.input('Pet').value,'two');
 f.cheats.snapshot=async()=>({ready:true,pets:[{id:'one',name:CAT}],inventory:{}});f.button('Refresh').fire('click');await settle();assert.equal(f.input('Pet').value,'');assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('Cheat snapshot failures stay visible and late completion cannot replace a closed panel',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>{throw Error('Cheat service unavailable');};await f.api.open('cheat');assert.equal(f.button('Unlock All').disabled,true);assert.equal(f.button('Lock All').disabled,true);
 const body=f.overlay().children[0].children[1];assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'Cheat service unavailable');
 let finish;f.cheats.snapshot=()=>new Promise(resolve=>{finish=resolve;});f.button('Refresh').fire('click');assert.equal(f.button('Refresh').disabled,true);f.overlay().fire('keydown',{key:'Escape'});assert.equal(f.doc.activeElement,f.prior);await f.api.open('sound');const current=f.overlay();finish({ready:true,pets:[{id:'one',name:CAT}],inventory:{}});await settle();assert.equal(f.overlay(),current);f.api.dispose();
});


test('Toy Case blocks overlapping bulk actions and shows the refreshed count for each',async()=>{
 const f=fixture();let finish;f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{toys:{available:8,total:30}}});
 f.cheats.apply=value=>{f.calls.push(['cheat',value]);return new Promise(resolve=>{finish=resolve;});};await f.api.open('cheat');
 const unlock=f.button('Unlock All'),lock=f.button('Lock All');
 unlock.fire('click');assert.equal(unlock.disabled,true);assert.equal(lock.disabled,true);unlock.fire('click');lock.fire('click');
 assert.deepEqual(f.calls,[['cheat',{action:'unlock-toys'}]]);
 finish({ready:true,pets:[],inventory:{toys:{available:30,total:30}},message:'Supported toys unlocked.'});await settle();
 const summary=unlock.parentElement.parentElement.children.find(e=>e.tag==='p');
 assert.equal(summary.textContent,'Toys: 30 of 30 available');assert.equal(lock.disabled,false);
 lock.fire('click');assert.deepEqual(f.calls.at(-1),['cheat',{action:'lock-toys'}]);
 finish({ready:true,pets:[],inventory:{toys:{available:0,total:30}}});await settle();
 assert.equal(summary.textContent,'Toys: 0 of 30 available');assert.equal(unlock.disabled,false);f.api.dispose();
});


test('Pet Manager and the Pregnancy tab respect eligibility and send the selected IDs',async()=>{
 const f=fixture({breed:{snapshot:async()=>({ready:true,pets:[]})}}),rows=[{id:'a',name:CAT,age:12,dependent:false,pregnant:false,canSetAge:true,canFinishPregnancy:false},{id:'b',name:DOG,age:3,dependent:true,pregnant:true,canSetAge:false,canFinishPregnancy:true}];
 f.cheats.snapshot=async()=>({ready:true,pets:rows,inventory:{}});await f.api.open('pet-manager');for(const label of ['Satisfy Needs','Heal Pet','Set Age'])assert.equal(f.button(label).disabled,true);
 f.input('Pet').value='a';f.input('Pet').fire('change');assert.equal(f.input('Age / Growth (6\u2013100)').value,'12');assert.ok(!f.button('Finish Current Pregnancy'));
 f.button('Satisfy Needs').fire('click');await settle();f.button('Heal Pet').fire('click');await settle();assert.deepEqual(f.calls,[['cheat',{action:'satisfy-needs',petId:'a'}],['cheat',{action:'heal',petId:'a'}]]);
 for(const invalid of ['', '-1', '0', '5', '1.5', '101', 'NaN', 'Infinity']){f.input('Age / Growth (6\u2013100)').value=invalid;f.input('Age / Growth (6\u2013100)').fire('input');assert.equal(f.button('Set Age').disabled,true);}
 f.input('Age / Growth (6\u2013100)').value='6';f.input('Age / Growth (6\u2013100)').fire('input');assert.equal(f.button('Set Age').disabled,false);
 f.input('Age / Growth (6\u2013100)').value='21';f.input('Age / Growth (6\u2013100)').fire('input');f.button('Set Age').fire('click');await settle();assert.deepEqual(f.calls.at(-1),['cheat',{action:'set-age',petId:'a',value:21}]);
 f.input('Pet').value='b';f.input('Pet').fire('change');assert.equal(f.input('Age / Growth (6\u2013100)').disabled,true);assert.equal(f.button('Set Age').disabled,true);
 await f.api.open('breed');f.button('Pregnancy').fire('click');await settle();
 assert.equal(f.input('Pet').value,'');f.input('Pet').value='a';f.input('Pet').fire('change');assert.equal(f.button('Finish Current Pregnancy').disabled,true);
 f.input('Pet').value='b';f.input('Pet').fire('change');assert.equal(f.button('Finish Current Pregnancy').disabled,false);f.button('Finish Current Pregnancy').fire('click');await settle();assert.deepEqual(f.calls.at(-1),['cheat',{action:'finish-pregnancy',petId:'b'}]);f.api.dispose();
});

test('Pending pet changes retain their requested identity and closed panels ignore their completion',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:true,pets:[{id:'a',name:CAT,age:12,canSetAge:true}],inventory:{}});let finish;f.cheats.apply=request=>{f.calls.push(request);return new Promise(resolve=>{finish=resolve;});};await f.api.open('pet-manager');f.input('Pet').value='a';f.input('Pet').fire('change');f.button('Heal Pet').fire('click');
 assert.equal(f.input('Pet').disabled,true);assert.equal(f.input('Age / Growth (6\u2013100)').disabled,true);assert.equal(f.button('Satisfy Needs').disabled,true);assert.deepEqual(f.calls,[{action:'heal',petId:'a'}]);f.input('Close window').fire('click');await f.api.open('debug');const panel=f.overlay();finish({ready:true,pets:[],inventory:{}});await settle();assert.equal(f.overlay(),panel);f.api.dispose();
});


test('Toy Case leaves travel to Go To and keeps the toy unlock available',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{toys:{available:8,total:30}}});await f.api.open('cheat');
 assert.ok(!f.button('Unlock Travel Rooms'));
 assert.equal(f.button('Unlock All').disabled,false);f.api.dispose();
});


test('Cheat inventory readiness disables unlock controls and explains the unavailable native Case',async()=>{
 const f=fixture();f.cheats.snapshot=async()=>({ready:true,pets:[],inventory:{ready:false,reason:'The native toy Case is not ready.',toys:{available:0,total:0}}});await f.api.open('cheat');assert.equal(f.button('Unlock All').disabled,true);assert.equal(f.button('Lock All').disabled,true);
 const inventory=f.overlay().querySelectorAll('fieldset').find(e=>e.children.some(n=>n.tag==='legend'&&n.textContent==='Toy Case'));assert.ok(inventory.children.some(e=>e.textContent==='The native toy Case is not ready.'));f.button('Unlock All').fire('click');f.button('Lock All').fire('click');assert.deepEqual(f.calls,[]);f.api.dispose();
});

test('every panel is a classic dialog like General Options: frame, caption with close button, dialog font and classic controls',async()=>{
 for(const kind of ['sound','debug','cheat','pet-manager']){
  const f=fixture();await f.api.open(kind);const dialog=f.overlay().children.find(e=>e.getAttribute('role')==='dialog'),[caption,body]=dialog.children;
  assert.equal(dialog.className,'nd-window nd-frame3');assert.equal(dialog.style.padding,'3px');assert.match(dialog.style.font,/^400 11px "MS Sans Serif","Microsoft Sans Serif"/);assert.equal(dialog.style.letterSpacing,'-0.25px');
  assert.equal(caption.className,'nd-caption nd-has-close');assert.equal(caption.textContent,{sound:'Sound Options',debug:'Debug Options',cheat:'Toy Case','pet-manager':'Pet Manager'}[kind]);
  const close=caption.children[0];assert.equal(close.className,'nd-close');assert.equal(close.tabIndex,-1);assert.equal(close.getAttribute('aria-label'),'Close window');
  assert.equal(f.overlay().style.background,'transparent');assert.equal(f.overlay().style.position,'absolute','centred in its container, the game area');
  const all=f.all();assert.ok(all.filter(e=>e.tag==='button'&&e!==close).every(e=>e.className==='nd-push'&&e.style.height==='23px'&&e.style.minWidth==='75px'));
  assert.ok(all.filter(e=>e.tag==='select').every(e=>e.className==='nd-combo'));assert.ok(all.filter(e=>e.tag==='textarea').every(e=>e.className==='nd-edit nd-sunken nd-scroll'));
  assert.equal(f.doc.adoptedStyleSheets.length,1,'the shared classic dialog sheet');assert.match(f.doc.adoptedStyleSheets[0].text,/select\.nd-combo/);
  close.fire('click');assert.equal(f.overlay(),undefined,'the caption close button closes the panel');assert.equal(f.doc.activeElement,f.prior);
 }
});


test('background mute previews immediately; Cancel restores its opening state, Escape and the caption X keep it; policy is retained',async()=>{
 const f=fixture();let enabled=false,allowed=true;const sets=[];f.sound.backgroundMute={enabled:()=>enabled,set:v=>{sets.push(v);enabled=v;},allowed:()=>allowed};
 await f.api.open('sound');const box=f.input('Mute When The Game Is In The Background');assert.equal(box.checked,false);box.checked=true;box.fire('change');assert.equal(enabled,true);f.button('Cancel').fire('click');await settle();assert.deepEqual(sets,[true,false]);
 await f.api.open('sound');f.input('Mute When The Game Is In The Background').checked=true;f.input('Mute When The Game Is In The Background').fire('change');f.x().fire('click');await settle();assert.equal(enabled,true);
 await f.api.open('sound');f.input('Mute When The Game Is In The Background').checked=false;f.input('Mute When The Game Is In The Background').fire('change');f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.equal(enabled,false,'Escape keeps');
 await f.api.open('sound');f.input('Mute When The Game Is In The Background').checked=true;f.input('Mute When The Game Is In The Background').fire('change');f.all().find(e=>e.className==='nd-close').fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal(enabled,true,'the caption X keeps');
 assert.deepEqual(sets,[true,false,true,false,true],'nothing was put back after the Cancel');
 allowed=false;await f.api.open('sound');const locked=f.input('Mute When The Game Is In The Background');assert.equal(locked.disabled,true);locked.checked=false;locked.fire('change');assert.equal(enabled,true);f.api.dispose();
});

test('rapid input coalesces behind a pending write and Cancel waits before restoring',async()=>{
 const f=fixture();let finish;const writes=[];f.sound.apply=value=>{writes.push({...value});return new Promise(resolve=>{finish=()=>resolve(value);});};await f.api.open('sound');const slider=f.input('Master Volume');
 slider.value='20';slider.fire('input');await settle();assert.equal(writes.length,1);assert.equal(slider.disabled,false);
 slider.value='30';slider.fire('input');slider.value='40';slider.fire('input');assert.equal(writes.length,1);assert.equal(slider.value,'40');
 f.button('Cancel').fire('click');assert.equal(slider.disabled,true);finish();await settle();assert.equal(writes[1].volume,40);assert.ok(f.overlay());finish();await settle();assert.equal(writes[2].volume,72);assert.ok(f.overlay());finish();await settle();assert.equal(f.overlay(),undefined);f.api.dispose();
});

test('a failed preview remains visible and Cancel can restore after the failure',async()=>{
 const f=fixture();await f.api.open('sound');const apply=f.sound.apply;f.sound.apply=async()=>{throw Error('Write failed');};f.input('Master Volume').value='9';f.input('Master Volume').fire('input');await settle();
 const body=f.overlay().children[0].children[1];assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'Write failed');assert.equal(f.input('Master Volume').disabled,false);
 f.sound.apply=apply;f.button('Cancel').fire('click');await settle();assert.equal((await f.sound.snapshot()).volume,72);assert.equal(f.overlay(),undefined);f.api.dispose();
});

test('reopening waits for a previous live write before taking its cancellation baseline',async()=>{
 const f=fixture();const apply=f.sound.apply;let finish;f.sound.apply=value=>new Promise(resolve=>{finish=async()=>resolve(await apply(value));});await f.api.open('sound');f.input('Master Volume').value='60';f.input('Master Volume').fire('input');await settle();
 f.api.close();const opening=f.api.open('sound');assert.equal(f.input('Master Volume').disabled,true);finish();await opening;assert.equal(f.input('Master Volume').value,'60');f.api.dispose();
});

test('the caption X retries a failed preview and keeps the displayed settings only after a successful write',async()=>{
 const f=fixture(),apply=f.sound.apply;await f.api.open('sound');
 f.sound.apply=async()=>{throw Error('Write failed');};f.input('Master Volume').value='9';f.input('Master Volume').fire('input');await settle();
 f.x().fire('click');await settle();assert.ok(f.overlay(),'a failed retry keeps the panel open');assert.equal((await f.sound.snapshot()).volume,72);
 f.sound.apply=apply;f.x().fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal((await f.sound.snapshot()).volume,9);
 await f.api.open('sound');assert.equal(f.input('Master Volume').value,'9');f.api.dispose();
});

test('the caption X recovers the latest coalesced values after an earlier preview rejects',async()=>{
 const f=fixture(),apply=f.sound.apply,writes=[];let reject;
 f.sound.apply=value=>{writes.push({...value});return new Promise((_resolve,fail)=>{reject=fail;});};await f.api.open('sound');
 const master=f.input('Master Volume');master.value='20';master.fire('input');await settle();
 master.value='30';master.fire('input');master.value='40';master.fire('input');f.input('Mute').checked=true;f.input('Mute').fire('change');
 assert.equal(writes.length,1);reject(Error('First preview failed'));await settle();
 f.sound.apply=async value=>{writes.push({...value});return apply(value);};f.x().fire('click');await settle();
 assert.deepEqual(writes,[{volume:20},{volume:40,muted:true}]);assert.equal(f.overlay(),undefined);
 assert.deepEqual(await f.sound.snapshot(),{volume:40,...categoryDefaults,muted:true});f.api.dispose();
});

test('Cancel rollback completes before a concurrent reopen captures its baseline',async()=>{
 const f=fixture(),apply=f.sound.apply,finish=[];
 f.sound.apply=value=>new Promise(resolve=>finish.push(async()=>resolve(await apply(value))));
 await f.api.open('sound');f.input('Master Volume').value='60';f.input('Master Volume').fire('input');await settle();
 f.button('Cancel').fire('click');const opening=f.api.open('sound');
 await finish.shift()();await settle();
 assert.equal(f.input('Master Volume').disabled,true,'new panel must still await rollback');
 await finish.shift()();await opening;assert.equal(f.input('Master Volume').value,'72');f.api.dispose();
});


// One write at a time, the newest waiting: the queue behind Hosts, Behavior and Online Options.
test('browserLatestWrites: one write at a time, in order; a change made meanwhile takes the place of the one waiting; a failure stops nothing',async()=>{
 const written=[],finish=[],writes=browserLatestWrites(value=>{written.push(value);return new Promise((resolve,reject)=>finish.push([resolve,reject]));});
 const first=writes.write(1);await settle();assert.deepEqual(written,[1]);
 const second=writes.write(2),third=writes.write(3);assert.equal(second,third,'one write carries both');await settle();assert.deepEqual(written,[1],'they wait for the first');
 let flushed=false;void writes.flush().then(()=>{flushed=true;});
 finish.shift()[1](Error('refused'));await assert.rejects(first,/refused/);await settle();assert.deepEqual(written,[1,3],'the newest alone, after a failure too');assert.equal(flushed,false);
 finish.shift()[0]('kept');assert.equal(await third,'kept');await settle();assert.equal(flushed,true,'flush answers once no write is left');
 await writes.flush();assert.deepEqual(written,[1,3]);
});

test('Hosts applies each room at once and has no OK: Close, Escape, the caption X and another window opened over it keep',async()=>{
 const f=fixture();await f.api.open('hosts');assert.equal(f.all().filter(e=>e.tag==='select'&&e.dataset.hostRoom).length,10);assert.equal(f.input('Wild West').children.find(e=>e.value==='modded').disabled,true);
 assert.deepEqual([f.button('OK'),f.button('Cancel'),f.button('Close')?.className],[undefined,undefined,'nd-push']);
 f.input('Wild West').value='all';f.input('Wild West').fire('change');await settle();assert.equal(f.hosts.get('wildWest'),'all');assert.equal(f.hosts.get('southSeas'),'original');
 f.button('Close').fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal(f.hosts.get('wildWest'),'all','Close puts nothing back');
 await f.api.open('hosts');assert.equal(f.input('Wild West').value,'all');f.input('South Seas').value='none';f.input('South Seas').fire('change');f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.equal(f.hosts.get('southSeas'),'none','Escape keeps');
 await f.api.open('hosts');f.input('South Seas').value='all';f.input('South Seas').fire('change');f.x().fire('click');await settle();assert.equal(f.hosts.get('southSeas'),'all','the caption X keeps');
 await f.api.open('hosts');f.input('South Seas').value='original';f.input('South Seas').fire('change');await f.api.open('debug');assert.equal(f.overlay().dataset.browserOptions,'debug');assert.equal(f.hosts.get('southSeas'),'original','another window opened over it keeps too');f.api.dispose();
});

test('Hosts Close waits for a pending worker write and puts nothing back; a window opened meanwhile reads after it',async()=>{
 const f=fixture(),apply=f.hosts.apply,pending=[];f.hosts.apply=value=>new Promise(resolve=>pending.push(()=>resolve(apply(value))));
 await f.api.open('hosts');f.input('Wild West').value='none';f.input('Wild West').fire('change');await settle();assert.equal(pending.length,1);
 f.button('Close').fire('click');const reopen=f.api.open('hosts');await settle();assert.ok(f.overlay(),'closing waits for the write');assert.equal(f.input('Wild West').disabled,true);
 f.input('Wild West').value='all';f.input('Wild West').fire('change');await settle();assert.equal(pending.length,1,'a closing window starts no write');
 pending.shift()();await reopen;assert.equal(pending.length,0,'nothing is put back');
 assert.equal(f.input('Wild West').value,'none');assert.equal(f.hosts.get('wildWest'),'none');
 f.hosts.apply=apply;f.api.dispose();await settle();
});

test('Hosts changes made while a write is under way end in the last one, with one write more',async()=>{
 const f=fixture(),apply=f.hosts.apply,pending=[],written=[];f.hosts.apply=value=>{written.push(value.wildWest);return new Promise(resolve=>pending.push(()=>resolve(apply(value))));};
 await f.api.open('hosts');const room=f.input('Wild West');room.value='none';room.fire('change');await settle();
 for(const mode of ['all','original','none','all']){room.value=mode;room.fire('change');}
 await settle();assert.deepEqual(written,['none'],'the later changes wait');pending.shift()();await settle();
 assert.deepEqual(written,['none','all'],'one write more, with the last change');pending.shift()();await settle();
 assert.equal(f.hosts.get('wildWest'),'all');assert.equal(pending.length,0);f.hosts.apply=apply;f.api.dispose();await settle();
});

test('Hosts failed initial read leaves controls disabled and can close and reopen',async()=>{
 const f=fixture(),snapshot=f.hosts.snapshot;f.hosts.snapshot=async()=>{throw Error('read unavailable');};await f.api.open('hosts');assert.equal(f.input('Wild West').disabled,true);
 f.button('Close').fire('click');await settle();assert.equal(f.overlay(),undefined);f.hosts.snapshot=snapshot;await f.api.open('hosts');assert.equal(f.input('Wild West').disabled,false);f.api.dispose();await settle();
});

test('Hosts: a failed write says why until a later one succeeds; Close writes nothing and closes',async()=>{
 const f=fixture(),apply=f.hosts.apply;await f.api.open('hosts');const alert=()=>f.overlay().children[0].children[1].children.find(e=>e.getAttribute('role')==='alert');
 f.hosts.apply=async()=>{throw Error('storage quota');};f.input('Wild West').value='none';f.input('Wild West').fire('change');await settle();
 assert.equal(alert().textContent,'storage quota');assert.equal(f.hosts.get('wildWest'),'original','not applied');assert.equal(f.input('Wild West').disabled,false);
 f.hosts.apply=apply;f.input('South Seas').value='none';f.input('South Seas').fire('change');await settle();
 assert.equal(alert().textContent,'','a later write that succeeds clears it');assert.deepEqual([f.hosts.get('wildWest'),f.hosts.get('southSeas')],['none','none'],'each write carries the whole window');
 let calls=0;f.hosts.apply=value=>{calls++;return apply(value);};f.button('Close').fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal(calls,0,'Close writes nothing');f.api.dispose();
});

test('Hosts: a write under way when the panels are disposed opens no window afterwards',async()=>{
 const f=fixture(),apply=f.hosts.apply;let finish;f.hosts.apply=value=>new Promise(resolve=>{finish=()=>resolve(apply(value));});
 await f.api.open('hosts');f.input('Wild West').value='none';f.input('Wild West').fire('change');await settle();
 const opening=f.api.open('debug');await settle();assert.equal(typeof finish,'function','the next window waits for the write');
 f.api.dispose();finish();await opening;await settle();
 assert.equal(f.hosts.get('wildWest'),'none','the change is kept');assert.equal(Boolean(f.overlay()),false,'a disposed panel manager must not create the queued replacement');
});


test('Hosts changes keep the hidden rooms\' settings',async()=>{
 const f=fixture();for(const key of ['adoptionCenter','familyRoom','nursery','kitchen','salon'])f.hosts.set(key,'none');const initial=f.hosts.snapshot();
 await f.api.open('hosts');f.input('Wild West').value='all';f.input('Wild West').fire('change');await settle();
 for(const key of ['adoptionCenter','familyRoom','nursery','kitchen','salon'])assert.equal(f.hosts.get(key),'none');
 assert.deepEqual(f.hosts.snapshot(),{...initial,wildWest:'all'});f.button('Close').fire('click');await settle();assert.deepEqual(f.hosts.snapshot(),{...initial,wildWest:'all'});f.api.dispose();
});

test('empty visible rooms expose only No hosts and omit explanatory rows',async()=>{
 const f=fixture();await f.api.open('hosts');for(const label of ['Beach','Asian Temple','Fantasy Castle','Haunted Mansion']){const select=f.input(label);assert.equal(select.value,'none');assert.deepEqual(select.children.filter(e=>e.disabled).map(e=>e.value),['original','modded','all']);}
 assert.equal(f.all().some(e=>e.textContent==='No hosts are assigned to this room.'),false);f.api.dispose();await settle();
});

test('Hosts global disable follows Sound mute placement and applies at once without replacing room choices',async()=>{
 const f=fixture();await f.api.open('hosts');const box=f.input('Disable All Hosts'),room=f.input('Wild West');assert.equal(box.type,'checkbox');assert.equal(box.checked,false);assert.equal(box.parentElement.style.margin,'6px 0');assert.equal(box.parentElement.previousElementSibling?.className??box.parentElement.parentElement.children[1].className,'nd-scroll');
 room.value='all';room.fire('change');await settle();box.checked=true;box.fire('change');await settle();assert.equal(f.hosts.snapshot().wildWest,'all');assert.equal(f.hosts.get('wildWest'),'none');assert.equal(room.value,'all');assert.equal(f.hosts.snapshot().disableAll,true);
 f.button('Close').fire('click');await settle();await f.api.open('hosts');assert.equal(f.input('Disable All Hosts').checked,true);assert.equal(f.input('Wild West').value,'all');
 f.input('Disable All Hosts').checked=false;f.input('Disable All Hosts').fire('change');await settle();assert.equal(f.hosts.get('wildWest'),'all','cleared: the room choice applies again');f.api.dispose();await settle();
});

test('Debug test-crash control exists only for supplied callback and respects its availability',async()=>{
 const f=fixture();await f.api.open('debug');assert.equal(f.button('Test Crash Report'),undefined);f.api.close();let enabled=false;f.debug.testCrash=async()=>f.calls.push('intentional-crash');f.debug.canTestCrash=()=>enabled;await f.api.open('debug');assert.equal(f.button('Test Crash Report').disabled,true);enabled=true;f.button('Refresh Diagnostics').fire('click');await settle();assert.equal(f.button('Test Crash Report').disabled,false);f.button('Test Crash Report').fire('click');await settle();assert.ok(f.calls.includes('intentional-crash'));f.api.dispose();
});
// Show backup reminder now (shared/browser-backup-reminder.js): the page's callback closes this panel and opens the reminder.
test('Debug shows the backup reminder button only for a supplied callback, and a press calls it once',async()=>{
 const f=fixture();await f.api.open('debug');assert.equal(f.button('Show Backup Reminder Now'),undefined);f.api.close();
 f.debug.backupReminder=async()=>{f.calls.push('reminder');f.api.close();};await f.api.open('debug');
 const button=f.button('Show Backup Reminder Now');assert.deepEqual([button.tag,button.className,button.disabled],['button','nd-push',false]);
 assert.equal(button.parentElement,f.button('Copy Diagnostics').parentElement);assert.equal(f.all().filter(e=>e.tag==='button').at(-1).textContent,'Close');assert.ok(f.button('Reset Game'));
 button.fire('click');await settle();assert.deepEqual(f.calls,['reminder']);assert.equal(f.overlay(),undefined,'the callback closed the panel');f.api.dispose();
});

test('Debug translated actions preserve service gates, literal diagnostics and a paused game closed by the caption\'s X',async()=>{
 const messages={'debug.title':'Test controls','debug.diagnostics':'Raw report','debug.running':'Active','debug.paused':'Stopped','debug.stateTick':'{tick}: {state}','debug.pause':'Hold','debug.resume':'Continue','debug.step':'Advance','debug.refresh':'Read status','debug.copy':'Copy report','dialog.closeWindow':'Leave controls'};
 const f=fixture({i18n:createBrowserI18n({messages})});const report='{"pet":"<Pigo> {tick}","state":"running","path":"Saved Petz/Pigo.pet"}';f.debug.diagnosticsText=async()=>report;await f.api.open('debug');
 const dialog=f.overlay().children.find(e=>e.getAttribute('role')==='dialog'),summary=dialog.children[1].children[0];assert.equal(dialog.getAttribute('aria-label'),'Test controls');assert.equal(summary.textContent,'5: Active');assert.equal(f.input('Raw report').value,report);
 assert.equal(f.button('Continue').disabled,true);assert.equal(f.button('Advance').disabled,true);f.button('Hold').fire('click');await settle();assert.equal(summary.textContent,'5: Stopped');assert.equal(f.button('Hold').disabled,true);assert.equal(f.button('Advance').disabled,false);
 f.button('Advance').fire('click');await settle();assert.equal(summary.textContent,'6: Stopped');assert.equal(f.input('Raw report').value,report);f.all().find(e=>e.className==='nd-close'&&e.getAttribute('aria-label')==='Leave controls').fire('click');assert.deepEqual(f.calls,['pause','step']);assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);f.api.dispose();
});

test('Debug translated reset choices preserve exact scopes and explicit selection',async()=>{
 const messages={'debug.resetLabel':'Reset targets ','debug.resetScope':'Targets','debug.resetChoose':'Choose targets','debug.resetRooms':'Keep pets','debug.resetAll':'Remove saved pets too','debug.reset':'Reset selected'};
 const f=fixture({i18n:createBrowserI18n({messages})});await f.api.open('debug');const choices=f.input('Targets'),reset=f.button('Reset selected');assert.ok(f.button('Pause'),'missing translations fall back to English');assert.deepEqual(choices.children.map(e=>[e.value,e.textContent]),[['','Choose targets'],['rooms','Keep pets'],['all','Remove saved pets too']]);assert.equal(reset.disabled,true);reset.fire('click');assert.deepEqual(f.calls,[]);
 for(const scope of ['rooms','all']){choices.value=scope;choices.fire('change');assert.equal(reset.disabled,false);reset.fire('click');await settle();assert.deepEqual(f.calls.at(-1),['reset',scope]);}
 f.api.close();await f.api.open('debug');assert.equal(f.input('Targets').value,'');assert.equal(f.button('Reset selected').disabled,true);assert.deepEqual(f.calls,[['reset','rooms'],['reset','all']]);f.api.dispose();
});

test('Debug translated copy feedback preserves raw bytes, fallback selection and backend errors',async()=>{
 const messages={'debug.copy':'Copy report','debug.copied':'Copied report','debug.selected':'Select report to copy','debug.notReady':'Unavailable'};
 const f=fixture({i18n:createBrowserI18n({messages})}),literal='<raw> {tick}\n{"locale":"en","status":"running"}';f.debug.diagnosticsText=async()=>literal;f.debug.status=async()=>({ready:false});await f.api.open('debug');const dialog=f.overlay().children.find(e=>e.getAttribute('role')==='dialog'),body=dialog.children[1],summary=body.children[0];assert.equal(summary.textContent,'Unavailable');
 let copied;f.doc.defaultView.navigator.clipboard.writeText=async text=>{copied=text;};f.button('Copy report').fire('click');await settle();assert.equal(copied,literal);assert.equal(summary.textContent,'Copied report');
 f.doc.defaultView.navigator.clipboard.writeText=async()=>{throw Error('denied');};f.button('Copy report').fire('click');await settle();assert.equal(f.input('Diagnostics').value,literal);assert.equal(f.input('Diagnostics').selected,true);assert.equal(summary.textContent,'Select report to copy');
 f.debug.status=async()=>{throw Error('backend <literal> {tick}');};f.button('Refresh Diagnostics').fire('click');await settle();assert.equal(body.children.find(e=>e.getAttribute('role')==='alert').textContent,'backend <literal> {tick}');assert.deepEqual(f.calls.at(-1),['error','backend <literal> {tick}']);f.api.dispose();
});

test('caption label translates for each Options panel, and the caption X keeps a change as Close does',async()=>{
 for(const kind of ['sound','debug','cheat','pet-manager','hosts']){
  const f=fixture({i18n:createBrowserI18n({messages:{'dialog.closeWindow':'Dismiss <window>'}})});await f.api.open(kind);
  const close=f.all().find(e=>e.className==='nd-close');assert.equal(close.getAttribute('aria-label'),'Dismiss <window>');
  let original;if(kind==='sound'){original=f.sound.snapshot();f.input('Master Volume').value='11';f.input('Master Volume').fire('input');await settle();}
  close.fire('click');await settle();assert.equal(f.overlay(),undefined);assert.equal(f.doc.activeElement,f.prior);
  if(kind==='sound'){const actual=await f.sound.snapshot(),expected=await original;assert.equal(actual.volume,11,'kept');for(const key of [...Object.keys(categoryDefaults),'muted'])assert.equal(actual[key],expected[key]);}f.api.dispose();
 }
});
for(const kind of ['cheat','pet-manager'])test(kind+' caption follows the same service catalog precedence as its panel',async()=>{
 const f=fixture({i18n:createBrowserI18n({messages:{'dialog.closeWindow':'Page close'}})});
 f.cheats.i18n=createBrowserI18n({messages:{'dialog.closeWindow':'Cheat close'}});await f.api.open(kind);
 assert.equal(f.all().find(e=>e.className==='nd-close').getAttribute('aria-label'),'Cheat close');f.api.dispose();
});
test('Debug shows the phone controls check box only when the page offers it, and it follows and sets the bar',async()=>{
 const plain=fixture();await plain.api.open('debug');assert.equal(plain.input('Show Phone Controls'),undefined);plain.api.dispose();
 const f=fixture();let shown=true;f.debug.touchControls={shown:()=>shown,set:value=>{shown=value;f.calls.push(['touch',value]);}};await f.api.open('debug');const box=f.input('Show Phone Controls');
 assert.equal(box.type,'checkbox');assert.equal(box.checked,true);box.checked=false;box.fire('change');assert.deepEqual(f.calls,[['touch',false]]);
 f.api.close();await f.api.open('debug');assert.equal(f.input('Show Phone Controls').checked,false);f.api.dispose();
});
// Most hosts at once and Hosts visit even with many pets out (moved here from Cheat Options > Rooms > Hosts).
const memoryStorage=()=>{const values=new Map();return{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};};
test('Hosts: Most hosts at once and Hosts visit even with many pets out sit below Disable all hosts and apply at once; set back to what the window opened with, they are not chosen',async()=>{
 const f=fixture(),storage=memoryStorage();Object.assign(f.hosts,createBrowserHostSettings({storage,defaultVisits:{mostAtOnce:2,withManyPets:false}}));
 await f.api.open('hosts');const most=f.input('Most Hosts At Once'),many=f.input('Hosts Visit Even With Many Pets Out'),box=f.input('Disable All Hosts'),lines=box.parentElement.parentElement.children,at=e=>lines.indexOf(e.parentElement);
 assert.equal(most.tag,'select');assert.deepEqual(most.children.map(o=>[o.value,o.textContent]),[['1','1'],['2','2']]);assert.equal(most.value,'2','the deployment default');assert.equal(many.type,'checkbox');assert.equal(many.checked,false);assert.equal(most.disabled||many.disabled,false);
 assert.deepEqual([at(most),at(many)],[at(box)+1,at(box)+2],'a line each, right below Disable all hosts');
 for(const e of [most,many])assert.deepEqual([e.parentElement.tag,e.parentElement.style.display,e.parentElement.style.alignItems,e.parentElement.style.margin],['label','flex','center','6px 0'],'the label beside the control, as Disable all hosts');
 assert.equal(most.parentElement.children[0].textContent,'Most Hosts At Once');assert.equal(many.parentElement.children[1].textContent,'Hosts Visit Even With Many Pets Out');
 assert.ok(!lines.some(e=>/1 is the original game|lifts the original rule/.test(e.textContent??'')),'no explanation line under the two settings');
 most.value='1';most.fire('change');many.checked=true;many.fire('change');await settle();assert.deepEqual([f.hosts.snapshot().mostAtOnce,f.hosts.snapshot().withManyPets],[1,true],'applied at once');
 assert.deepEqual(f.hosts.snapshot().chosen,{mostAtOnce:1,withManyPets:true});const stored=JSON.parse(storage.getItem('petz-port.host-options'));assert.deepEqual([stored.mostAtOnce,stored.withManyPets],[1,true],'stored with the room choices');
 most.value='2';most.fire('change');many.checked=false;many.fire('change');await settle();assert.deepEqual([f.hosts.snapshot().mostAtOnce,f.hosts.snapshot().chosen],[2,{mostAtOnce:null,withManyPets:null}],'set back to the defaults the window opened with: not chosen');
 most.value='1';most.fire('change');await settle();f.overlay().fire('keydown',{key:'Escape'});await settle();assert.equal(f.overlay(),undefined);assert.deepEqual([f.hosts.snapshot().mostAtOnce,f.hosts.snapshot().chosen.mostAtOnce],[1,1],'Escape keeps');
 await f.api.open('hosts');assert.deepEqual([f.input('Most Hosts At Once').value,f.input('Hosts Visit Even With Many Pets Out').checked],['1',false],'reopened as kept');f.input('Most Hosts At Once').value='2';f.input('Most Hosts At Once').fire('change');await f.api.open('debug');assert.deepEqual([f.hosts.snapshot().mostAtOnce,f.hosts.snapshot().chosen.mostAtOnce],[2,2],'another window opened over it keeps too: a change from a chosen 1 is a choice');f.api.dispose();await settle();
});
test('Hosts: a deployment hides or disables Most hosts at once and Hosts visit even with many pets out by their keys',async()=>{
 const f=fixture(),asked=[];f.hosts.control=key=>{asked.push(key);return{hidden:key==='menu.options.hosts_options.most_hosts',allowed:false};};
 await f.api.open('hosts');assert.deepEqual(asked,['menu.options.hosts_options.most_hosts','menu.options.hosts_options.many_pets']);assert.equal(f.input('Most Hosts At Once'),undefined,'hidden');
 const many=f.input('Hosts Visit Even With Many Pets Out'),lines=many.parentElement.parentElement.children;assert.equal(many.disabled,true,'disabled');assert.equal(f.input('Wild West').disabled,false,'the rooms are not');
 assert.ok(!lines.some(e=>/lifts the original rule/.test(e.textContent??'')),'no explanation line');
 f.button('Close').fire('click');await settle();assert.deepEqual(f.hosts.snapshot().chosen,{mostAtOnce:null,withManyPets:null});f.api.dispose();await settle();
 const g=fixture();g.hosts.control=()=>({hidden:true,allowed:true});await g.api.open('hosts');assert.equal(g.input('Most Hosts At Once'),undefined);assert.equal(g.input('Hosts Visit Even With Many Pets Out'),undefined);
 const body=g.input('Disable All Hosts').parentElement.parentElement;assert.equal(body.children.some(e=>String(e.textContent).includes('more than two pets')),false,'no explanation without them');g.api.dispose();await settle();
});

test('Keybind Options and the Editor chooser keep one line and have a Help button, on a row they have, that opens their Help page; Debug has Close and Help',async()=>{
 const asked=[],editor={snapshot:async()=>({ready:true,busy:false,breeds:[],pets:[]}),open:async()=>({opened:false})};
 const f=fixture({help:(page,dialog)=>asked.push([page,dialog===f.overlay().children.find(e=>e.getAttribute('role')==='dialog')]),editor});
 const words=()=>{const out=[];const visit=n=>{out.push(n.textContent);for(const c of n.children)visit(c);};visit(f.overlay());return out;};
 await f.api.open('keybind');assert.ok(words().includes('Choose a single key for each control.'));
 // No Close button: the caption's X keeps the chosen keys, Cancel puts them back. Help comes last, in the footer
 // beside Cancel, both of the classic size.
 assert.deepEqual(f.button('Help').parentElement.children.map(e=>[e.textContent,e.style.height,e.style.minWidth]),[['OK','23px','75px'],['Cancel','23px','75px'],['Help','23px','75px']]);
 f.button('Help').fire('click');assert.deepEqual(asked,[['keybind-options',true]]);assert.ok(f.overlay(),'Help leaves the window open');await f.api.close();
 // The rest of each explanation is in the windows' Help pages (web/content/help/keybind-options.md and pet-editor.md).
 await f.api.open('editor');assert.ok(words().includes('Opens a copy of a pet in the editor, which pauses the game.'));assert.ok(!words().some(text=>text.startsWith('The game makes the pet as')));
 // The chooser's Help is at the right end of its Refresh row, the window's last row of buttons (its footer, after the
 // error line): no row of its own.
 const help=f.button('Help'),last=help.parentElement,rows=last.parentElement.children;
 assert.deepEqual(last.children.map(e=>e.textContent),['Refresh','Close','Help']);assert.deepEqual([last.style.display,f.button('Close').style.marginLeft,last.dataset.windowFooter],['flex','auto','true']);assert.deepEqual([rows.at(-1),rows.at(-2).getAttribute('role')],[last,'alert']);
 assert.ok(f.button('Close'));help.fire('click');assert.deepEqual(asked.at(-1),['pet-editor',true]);await f.api.close();
 await f.api.open('debug');assert.ok(f.button('Close'));assert.equal(f.button('Help').dataset.windowHelp,'debug-options');f.api.dispose();
});

// The chooser's line under Open says why the editor did not open: the refusal is a code (the game's, as
// browser-pet-editor-tool.js gives it for a template, or the page's) and its sentence the window's catalog's.
test('the Editor chooser says a refusal by its code in the window\'s words, English for one the catalog leaves out',async()=>{
 const breeds=[{index:0,name:TEST_PETS.newCalico.breed,kind:'cat'}];
 for(const [i18n,breed]of [[createBrowserI18n({messages:{'petEditor.refused.template.breed':'No such breed here.'}}),'No such breed here.'],[undefined,'That breed cannot be made in this game.']]){
  let code='template.breed';
  const editor={snapshot:async()=>({ready:true,busy:false,breeds,pets:[]}),open:async()=>({refused:{code,args:{}}})},f=fixture({i18n,editor});await f.api.open('editor');
  const status=()=>f.overlay().querySelectorAll('p').find(e=>e.dataset.petEditor==='status').textContent;
  f.button('Open in the editor').fire('click');await settle();assert.equal(status(),breed);
  code='saveCancelled';f.button('Open in the editor').fire('click');await settle();assert.equal(status(),'Not every pet could be saved, so the editor did not open.');
  f.api.dispose();
 }
});

test('Online Options applies each change at once and has no OK: a box as it is clicked, a server as it is committed or reset; Close only closes',async()=>{
 const {container}=dom(),rows=new Map(),storage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 const options={storage,defaultServer:'https://game.example'},rehome=createBrowserRehomeSetting(options);
 const requests=[],writes=[];let updates={server:'https://mirror.example/releases',autoUpdate:false};
 const desktopFetch=async(path,opts)=>{assert.equal(path,'/__desktop/update-settings');assert.equal(opts.headers['X-Reframed-Update-Settings'],'1');requests.push(opts.method);
  if(opts.method==='PUT'){updates=JSON.parse(opts.body);writes.push(updates);}return Response.json(updates);};
 const panels=createBrowserOnlineOptions({container,i18n:createBrowserI18n(),rehome,reports:createBrowserReportSetting(options),desktopFetch});
 const all=()=>container.querySelectorAll('button,input'),input=label=>all().find(e=>e.getAttribute('aria-label')===label),button=label=>all().find(e=>e.textContent===label);
 const seen=[];rehome.subscribe(value=>seen.push(['enabled',value]));rehome.subscribeServer(value=>seen.push(['server',value]));
 await panels.open('online');
 assert.deepEqual([button('OK'),button('Cancel'),button('Close')?.className],[undefined,undefined,'nd-push']);
 assert.equal(input('Enable Rehome').checked,true);assert.equal(input('Rehome Server').value,options.defaultServer);
 input('Enable Rehome').checked=false;input('Enable Rehome').fire('change');assert.equal(rehome.enabled,false,'a box applies as it is clicked');assert.equal(rows.get('petz-port.rehome-enabled'),'false');
 // A server applies when its field is committed, not while it is typed; Enter and the change that follows are one commit.
 input('Rehome Server').value='https://pool.example/';assert.equal(rehome.serverUrl,options.defaultServer,'not while it is typed');
 input('Rehome Server').fire('keydown',{key:'Enter'});input('Rehome Server').fire('change');assert.equal(rehome.serverUrl,'https://pool.example');assert.equal(rehome.usesCustomServer,true);
 assert.deepEqual(seen,[['enabled',false],['server','https://pool.example']],'one notice a change: the rehoming window and the worker are told once');
 // The installed game's update settings are written whole as each part changes.
 const reset=all().filter(e=>e.textContent==='Reset');reset[2].fire('click');await settle();
 assert.deepEqual(writes,[{autoUpdate:false,server:'https://github.com/PetzReframed/Reframed/releases/latest/download'}],'Reset applies at once');
 input('Check For Updates Automatically').checked=true;input('Check For Updates Automatically').fire('change');await settle();
 assert.deepEqual(writes.at(-1),{autoUpdate:true,server:'https://github.com/PetzReframed/Reframed/releases/latest/download'});
 // A server typed and not committed is not applied: Escape only closes.
 input('Rehome Server').value='https://typed.example';container.children.find(e=>e.dataset.browserOptions).fire('keydown',{key:'Escape'});assert.equal(input('Enable Rehome'),undefined,'Escape closes the window');
 assert.equal(rehome.serverUrl,'https://pool.example');assert.deepEqual(requests,['GET','PUT','PUT']);
 const reopened=createBrowserRehomeSetting(options);assert.equal(reopened.enabled,false);assert.equal(reopened.serverUrl,'https://pool.example');assert.equal(reopened.usesCustomServer,true);
 await panels.open('online');assert.deepEqual([input('Enable Rehome').checked,input('Rehome Server').value,input('Check For Updates Automatically').checked],[false,'https://pool.example',true],'reopened as applied');
 button('Reset').fire('click');await settle();assert.equal(rehome.serverUrl,options.defaultServer);assert.equal(rehome.usesCustomServer,false);assert.equal(rows.has('petz-port.rehome-server'),false,'the default server is not stored');
 button('Close').fire('click');assert.equal(input('Enable Rehome'),undefined,'Close closes the window');assert.equal(rehome.serverUrl,options.defaultServer,'and puts nothing back');
 for(const invalid of ['https://user@site.example','http://site.example','https://site.example/path','https://site.example/?','https://site.example/#'])assert.throws(()=>rehome.setServerUrl(invalid));
 const browser=createBrowserOnlineOptions({container,i18n:createBrowserI18n(),rehome});
 await browser.open('online');assert.equal(input('Update Server'),undefined);browser.close();
 const desktop=createBrowserOnlineOptions({container,i18n:createBrowserI18n(),desktopFetch});
 await desktop.open('online');assert.equal(input('Enable Rehome'),undefined);assert.ok(input('Update Server'));desktop.close();
});

test('Online Options says why a Rehome server is refused in the page catalog, applies nothing and keeps the typed text',async()=>{
 const {container}=dom(),rows=new Map(),storage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 const i18n=createBrowserI18n({messages:{'online.serverInvalid':'Origin test','online.serverIncompatible':'Compatible test'}});
 const rehome=createBrowserRehomeSetting({storage,defaultServer:'https://game.example',i18n}),panels=createBrowserOnlineOptions({container,i18n,rehome});
 const all=()=>container.querySelectorAll('button,input'),input=label=>all().find(e=>e.getAttribute('aria-label')===label),alert=()=>container.querySelectorAll('p').find(e=>e.getAttribute('role')==='alert');
 await panels.open('online');
 for(const [server,said]of [['https://site.example/path','Origin test'],['https://user@site.example','Origin test'],['http://site.example','Compatible test']]){
  input('Rehome Server').value=server;input('Rehome Server').fire('change');
  assert.equal(alert().textContent,said);assert.equal(input('Rehome Server').value,server,'the typed server stays as typed');
  assert.equal(rehome.serverUrl,'https://game.example');assert.equal(rows.size,0);
 }
 input('Rehome Server').value='https://pool.example';input('Rehome Server').fire('keydown',{key:'Enter'});
 assert.equal(alert().textContent,'','a server that applies clears the reason');assert.equal(rehome.serverUrl,'https://pool.example');
 panels.close();
 // Without the page's catalog the setting answers in the English catalog's words.
 const english=createBrowserRehomeSetting({defaultServer:'https://game.example'});
 assert.throws(()=>english.setServerUrl('https://site.example/path'),{message:'Enter an HTTP or HTTPS server origin.'});
 assert.throws(()=>english.setServerUrl('http://site.example'),{message:'Enter a compatible server origin without credentials.'});
 assert.equal(createBrowserRehomeSetting({defaultServer:'https://game.example',desktop:true}).normalize('http://site.example/'),'http://site.example');
});

// Crash and bug reports (Petz 5's Send report, web/shared/browser-report-server.js): a switch and a server of their own,
// on by default, kept under their own keys and checked as Rehome's are.
test('Online Options\' Disable online check box, left of Close, turns every online switch off and back at once',async()=>{
 const {container}=dom(),rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 const options={storage,defaultServer:'https://game.example'},rehome=createBrowserRehomeSetting(options),reports=createBrowserReportSetting(options);
 const panels=createBrowserOnlineOptions({container,i18n:createBrowserI18n(),rehome,reports});
 const all=()=>container.querySelectorAll('button,input'),input=label=>all().find(e=>e.getAttribute('aria-label')===label),button=label=>all().find(e=>e.textContent===label);
 const toggle=(e,value)=>{e.checked=value;e.fire('change');};
 await panels.open('online');
 const off=input('Disable Online'),slot=off.parentElement.parentElement,row=slot.parentElement;
 assert.equal(off.type,'checkbox');assert.equal(off.checked,false,'clear while a switch is on');
 assert.equal(row.dataset.windowFooter,'true');assert.equal(row.children[0],slot);assert.equal(row.children[1].style.marginLeft,'auto','at the row\'s left end');
 assert.deepEqual(row.children.filter(e=>e.tag==='button').map(e=>e.textContent),['Close','Help']);
 const hint=row.children.at(-1);assert.ok(hint.hidden);
 button('Help').fire('click');assert.equal(hint.hidden,false);assert.match(hint.textContent,/Disable Online/);
 button('Help').fire('click');assert.equal(hint.hidden,true);
 function checkOffline(value){
  for(const name of ['Enable Rehome','Allow Sending Reports','Rehome Server','Report Server'])assert.equal(input(name).disabled,value,name);
  for(const reset of all().filter(e=>e.textContent==='Reset'))assert.equal(reset.disabled,value);
  assert.equal(input('Enable Rehome').parentElement.parentElement.className==='nd-disabled',value);
  for(const control of [input('Disable Online'),button('Close'),button('Help')])assert.ok(!control.disabled);
 }
 checkOffline(false);
 // Ticked: every switch off at once; the servers stay.
 toggle(input('Allow Sending Reports'),false);assert.equal(off.checked,false,'one switch is still on');assert.equal(reports.enabled,false,'a switch applies at once');
 toggle(off,true);checkOffline(true);assert.deepEqual([input('Enable Rehome').checked,input('Allow Sending Reports').checked],[false,false]);
 assert.deepEqual([input('Rehome Server').value,input('Report Server').value],['https://game.example','https://game.example'],'the servers stay');
 assert.deepEqual([rehome.enabled,reports.enabled],[false,false]);assert.deepEqual(Object.fromEntries(rows),{'petz-port.rehome-enabled':'false',[REPORTS_KEY]:'false'});
 // Cleared: the switches as they were before it was ticked (Rehome on, reports off), at once.
 toggle(off,false);checkOffline(false);assert.deepEqual([input('Enable Rehome').checked,input('Allow Sending Reports').checked],[true,false]);assert.deepEqual([rehome.enabled,reports.enabled],[true,false]);
 // Turning off the last service locks the sections until the master switch is cleared.
 toggle(input('Enable Rehome'),false);assert.equal(off.checked,true);checkOffline(true);
 toggle(off,false);checkOffline(false);toggle(input('Allow Sending Reports'),false);
 button('Close').fire('click');assert.deepEqual([rehome.enabled,reports.enabled],[true,false],'Close puts nothing back');
 // Reopened with every switch off, the box shows ticked; cleared with nothing to put back, it turns every switch on.
 await panels.open('online');toggle(input('Disable Online'),true);button('Close').fire('click');assert.deepEqual([rehome.enabled,reports.enabled],[false,false]);
 await panels.open('online');assert.equal(input('Disable Online').checked,true);checkOffline(true);toggle(input('Disable Online'),false);checkOffline(false);
 assert.deepEqual([input('Enable Rehome').checked,input('Allow Sending Reports').checked],[true,true]);assert.deepEqual([rehome.enabled,reports.enabled],[true,true]);panels.close();
 // A window with no online switch (no Rehome, no reports, no desktop updates) has no such box.
 const none=createBrowserOnlineOptions({container,i18n:createBrowserI18n()});await none.open('online');assert.equal(input('Disable Online'),undefined);none.close();
});

test('Online Options keeps the report switch and server as Rehome\'s, under keys of their own',async()=>{
 const {container}=dom(),rows=new Map(),storage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 assert.deepEqual([REPORTS_KEY,REPORTS_SERVER_KEY],['petz-port.reports-enabled','petz-port.reports-server']);
 const options={storage,defaultServer:'https://game.example'},rehome=createBrowserRehomeSetting(options),reports=createBrowserReportSetting(options);
 assert.deepEqual([reports.enabled,reports.serverUrl,reports.usesCustomServer],[true,'https://game.example',false],'on, at the default server');
 const panels=createBrowserOnlineOptions({container,i18n:createBrowserI18n(),rehome,reports});
 const all=()=>container.querySelectorAll('button,input'),input=label=>all().find(e=>e.getAttribute('aria-label')===label);
 const resets=()=>all().filter(e=>e.textContent==='Reset'),alert=()=>container.querySelectorAll('p').find(e=>e.getAttribute('role')==='alert'),toggle=(e,value)=>{e.checked=value;e.fire('change');};
 await panels.open('online');
 assert.equal(input('Allow Sending Reports').checked,true);assert.equal(input('Report Server').value,'https://game.example');assert.equal(resets().length,2,'Rehome\'s and the reports\'');
 toggle(input('Allow Sending Reports'),false);input('Report Server').value='https://reports.example/';input('Report Server').fire('change');
 assert.deepEqual(Object.fromEntries(rows),{[REPORTS_KEY]:'false',[REPORTS_SERVER_KEY]:'https://reports.example'},'each applied at once');
 assert.deepEqual([rehome.enabled,rehome.serverUrl],[true,'https://game.example'],'Rehome keeps its own');
 const reopened=createBrowserReportSetting(options);assert.deepEqual([reopened.enabled,reopened.serverUrl,reopened.usesCustomServer],[false,'https://reports.example',true]);
 // Reset puts the default server back at once, which forgets the stored server.
 toggle(input('Allow Sending Reports'),true);resets()[1].fire('click');await settle();assert.equal(input('Report Server').value,'https://game.example');
 assert.deepEqual([reports.enabled,reports.serverUrl,reports.usesCustomServer],[true,'https://game.example',false]);assert.deepEqual(Object.fromEntries(rows),{[REPORTS_KEY]:'true'});
 // A refused report server says why and changes nothing, Rehome's included.
 for(const [server,said]of [['https://user@reports.example','Enter an HTTP or HTTPS server origin.'],['https://reports.example/send','Enter an HTTP or HTTPS server origin.'],['http://reports.example','Enter a compatible server origin without credentials.']]){
  input('Report Server').value=server;input('Report Server').fire('change');
  assert.equal(alert().textContent,said);assert.equal(input('Report Server').value,server);assert.equal(rehome.enabled,true);assert.deepEqual(Object.fromEntries(rows),{[REPORTS_KEY]:'true'});
 }
 panels.close();
 // Each setting reads its own keys only; the desktop game may name a plain HTTP server.
 const theirs=new Map([['petz-port.rehome-enabled','false'],['petz-port.rehome-server','https://pool.example']]);
 const apart=createBrowserReportSetting({storage:{getItem:k=>theirs.get(k)??null},defaultServer:'https://game.example'});assert.deepEqual([apart.enabled,apart.serverUrl],[true,'https://game.example']);
 assert.equal(createBrowserReportSetting({defaultServer:'https://reframed.petzonline.party',desktop:true}).normalize('http://127.0.0.1:8000/'),'http://127.0.0.1:8000');
 // Without a report setting the window has no such section.
 const other=createBrowserOnlineOptions({container,i18n:createBrowserI18n(),rehome});await other.open('online');assert.equal(input('Allow Sending Reports'),undefined);assert.equal(resets().length,1);other.close();
});

// The installed game's update settings go to its own server (desktop/src/update_settings.rs): a slower write than the
// browser's settings, so quick changes wait for it, and only the newest is written after it.
test('Online Options writes the installed game\'s update settings one at a time, the newest waiting; a window opened meanwhile reads after them',async()=>{
 const {container}=dom(),bodies=[],finish=[];let stored={autoUpdate:true,server:'https://mirror.example/releases'};
 const desktopFetch=(path,opts)=>{if(opts.method==='GET')return Promise.resolve(Response.json(stored));bodies.push(JSON.parse(opts.body));return new Promise(resolve=>finish.push(()=>{stored=JSON.parse(opts.body);resolve(Response.json(stored));}));};
 const panels=createBrowserOnlineOptions({container,i18n:createBrowserI18n(),desktopFetch});
 const all=()=>container.querySelectorAll('button,input'),input=label=>all().find(e=>e.getAttribute('aria-label')===label),button=label=>all().find(e=>e.textContent===label),toggle=(e,value)=>{e.checked=value;e.fire('change');};
 await panels.open('online');const box=input('Check For Updates Automatically');assert.equal(box.checked,true);
 toggle(box,false);await settle();assert.equal(bodies.length,1);
 assert.equal(box.disabled,true);assert.equal(input('Update Server').disabled,true);assert.equal(button('Reset').disabled,true);
 toggle(input('Disable Online'),false);input('Update Server').value='https://other.example/releases';input('Update Server').fire('change');toggle(box,false);await settle();
 assert.equal(bodies.length,1,'the later changes wait for the write under way');
 finish.shift()();await settle();assert.deepEqual(bodies,[{autoUpdate:false,server:'https://mirror.example/releases'},{autoUpdate:false,server:'https://other.example/releases'}],'then one write, with the newest');
 button('Close').fire('click');assert.equal(input('Update Server'),undefined,'Close does not wait for it');
 const opening=panels.open('online');await settle();assert.equal(input('Update Server').value,'','the new window reads after the write under way');
 finish.shift()();await opening;assert.deepEqual([input('Check For Updates Automatically').checked,input('Update Server').value],[false,'https://other.example/releases']);panels.close();
});
