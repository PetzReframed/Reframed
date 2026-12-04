import test from 'node:test';import assert from 'node:assert/strict';
import {createUiAvailability,menuControlKey,loadUiConfiguration,guardUiCommands} from '../../web/shared/ui-availability.js';
import {createBrowserApplicationMenuPlatform} from '../../web/shared/browser-application-menu-platform.js';
import {mountNativeApplicationPage} from '../../web/petz/native-application-page.js';
function dom(view={}){
 const doc={documentElement:{lang:''},addEventListener(){},removeEventListener(){},defaultView:{MutationObserver:class{observe(){}disconnect(){}},innerWidth:1200,innerHeight:900,addEventListener(){},removeEventListener(){},console:{error(){}},AudioContext:class{constructor(){throw Error('audio unavailable');}},...view},createElement(tag){const e={tag,ownerDocument:doc,style:{},dataset:{},children:[],listeners:{},disabled:false,hidden:false,offsetLeft:0,clientHeight:500,setAttribute(k,v){this[k]=v;},addEventListener(k,f){this.listeners[k]=f;},removeEventListener(k){delete this.listeners[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},append(...children){children.forEach(c=>this.appendChild(c));},replaceChildren(...children){this.children=[];this.append(...children);},remove(){const p=this.parentElement;if(p)p.children.splice(p.children.indexOf(this),1);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children.splice(p.children.indexOf(this),1,other);},showModal(){this.open=true;},close(){this.open=false;},focus(){doc.activeElement=this;},getBoundingClientRect(){return{left:0,top:0,width:1024,height:768,right:1024,bottom:768};},querySelectorAll(){return[];},getAttribute(k){return this[k]??null;},removeAttribute(k){delete this[k];},select(){},querySelector(){return this.children.find(x=>x.tag==='button'&&!x.disabled);}};return e;}};
 const root=doc.createElement('div');root.parentElement={clientHeight:500};doc.body=doc.createElement('body');return{doc,root};
}
// Every button under an element, including the Run overlay inside the game frame.
const buttons=e=>(e.children??[]).flatMap(c=>c.tag==='button'?[c,...buttons(c)]:buttons(c));
function menu(config={},importPet=undefined,playerFiles=null){
 const {root}=dom(),sent=[],handle={},file={},web={},nested={},hwnd={},trees=new Map([[handle,[{text:'&File',id:null,flags:0,children:file},{text:'&Web',id:null,flags:0,children:web}]],[file,[{text:'&Import From',id:null,flags:0,children:nested},{text:'',id:0,flags:0},{text:'E&xit',id:20003,flags:0},{text:'Native disabled',id:9,flags:3}]],[web,[{text:'Website',id:8,flags:0}]],[nested,[{text:'Saved pet',id:7,flags:0}]]]);
 const resources={menuItems:h=>trees.get(h)},platform=createBrowserApplicationMenuPlatform(resources,{uiConfiguration:config,importPet,playerFiles,sendMessage:(...a)=>sent.push(a)}),binding=platform.attachMenu(handle,root,hwnd);return{root,sent,hwnd,platform,binding,trees,file};
}
test('containers inherit restrictions and deployment cannot undo runtime disabled state',()=>{
 const p=createUiAvailability({hidden:['menu.web'],disabled:['toolbar']});assert.equal(p.allowed('menu.website'),true);assert.equal(p.allowed('menu.web.links'),false);const e={dataset:{}};p.apply(e,'toolbar.start');assert.equal(e.disabled,true);assert.equal(e.hidden,false);p.apply(e,'menu.file',{disabled:true});assert.equal(e.disabled,true);assert.equal(menuControlKey('menu.file','&Import From...\tCtrl+I'),'menu.file.import_from');
});
test('hidden menu preserves original indices while blocking all descendant shortcuts',()=>{
 const f=menu({hidden:['menu.file']});assert.equal(f.root.children.length,1);assert.equal(f.root.children[0].textContent,'Web');f.root.children[0].listeners.click();assert.equal(f.sent[0][3],1);assert.equal(f.platform.allowsCommand(f.hwnd,7),false);assert.equal(f.platform.allowsCommand(f.hwnd,20003),false);assert.equal(f.platform.allowsCommand(f.hwnd,8),true);
});
test('disabled menu stays visible and cannot open even through a synthetic click',()=>{
 const f=menu({disabled:['menu.file']});assert.equal(f.root.children[0].disabled,true);f.root.children[0].listeners.click();assert.deepEqual(f.sent,[]);assert.equal(f.platform.allowsCommand(f.hwnd,7),false);
});
test('nested and command restrictions survive native menu preparation and reopening',()=>{
 const f=menu({hidden:['command.20003'],disabled:['menu.file.import_from']});const anchor=f.root.children[0];anchor.listeners.click();let panel=f.root.children.at(-1);const buttons=panel.children.filter(x=>x.tag==='button');assert.deepEqual(buttons.map(x=>x.textContent),['Import From','Native disabled']);assert.ok(buttons.every(x=>x.disabled));panel.children[0].listeners.click();assert.equal(f.sent.length,1);f.trees.get(f.file)[2].flags=0;anchor.listeners.click();panel=f.root.children.at(-1);assert.equal(panel.children.some(x=>x.textContent==='Exit'),false);assert.equal(f.platform.allowsCommand(f.hwnd,20003),false);
});
test('native command click and accelerator share the same policy, unrelated messages pass through',()=>{
 const config={disabled:['command.20003','window.close'],hidden:['menu.web']},f=menu(config),calls=[],dispatch=guardUiCommands((...a)=>{calls.push(a);return 9;},f.platform,config);
 for(const wp of[20003,0x10000+20003,8])assert.equal(dispatch(f.hwnd,0x111,wp,0),0);
 assert.equal(dispatch(f.hwnd,0x112,0xf061,0),0);assert.equal(dispatch(f.hwnd,0x111,7,0),9);assert.equal(dispatch(f.hwnd,5,0,0),9);assert.equal(calls.length,2);
});
test('enabled command dispatches original ID and native-disabled command cannot dispatch',()=>{
 const f=menu();f.root.children[0].listeners.click();const panel=f.root.children.at(-1),disabled=panel.children.find(x=>x.textContent==='Native disabled');disabled.listeners.click();assert.equal(f.sent.length,1);panel.children.find(x=>x.textContent==='Exit').listeners.click();assert.equal(f.sent.at(-1)[1],0x111);assert.equal(f.sent.at(-1)[2],20003);f.binding.dispose();assert.equal(f.root.children.length,0);
});
// Run lives in the game overlay; File actions use real menu rows, never hidden toolbar proxies.
test('page restrictions guard File save and toolbar methods before audio or file I/O',async()=>{
 const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:{hidden:['toolbar.import_pet'],disabled:['toolbar.start','toolbar.save_pets','toolbar.close_game']}}),controls=buttons(root);
 assert.equal(controls.some(x=>x.textContent==='Save pets'||x.textContent==='Save Petz'),false,'no external or hidden Save button');
 const run=controls.find(x=>x.textContent==='Run');assert.equal(run.disabled,true);assert.equal(run.hidden,false);assert.equal(run.parentElement.style.position,'absolute');assert.equal(run.parentElement.style.display,'flex');
 // Before Run there is nothing to save: the page's File menu (attachBrowserIdleFileMenu) leaves Save Petz out and keeps
 // Back Up and Restore. The row itself and its policy keys are checked on the game's menu, below ('File Save Petz dispatches...').
 controls.find(x=>x.textContent==='File').listeners.click();const rows=buttons(root).filter(x=>x.dataset.portCommand);assert.equal(rows.some(x=>x.dataset.portCommand==='save'||x.textContent==='Save Petz'),false,'no Save Petz row before Run');assert.deepEqual(rows.filter(x=>['backup','restore'].includes(x.dataset.portCommand)).map(x=>x.textContent),['Backup...','Restore...']);
 await session.start();await session.importPet({arrayBuffer(){assert.fail('restricted file read');}});await session.savePets();assert.equal(await session.close(),false);assert.equal(session.snapshot().phase,'idle');
});
test('File Back Up and Restore preserve toolbar aliases and command/menu policies before Run',()=>{
 const state=config=>{const {root}=dom();mountNativeApplicationPage(root,{uiConfiguration:config});buttons(root).find(x=>x.textContent==='File')?.listeners.click();return buttons(root).filter(x=>['backup','restore'].includes(x.dataset.portCommand));};
 assert.deepEqual(state({}).map(x=>[x.textContent,x.dataset.uiControl,x.disabled]),[['Backup...','menu.file.back_up',false],['Restore...','menu.file.restore',false]]);
 for(const key of ['toolbar.back_up','menu.file.back_up','command.61400']){const rows=state({disabled:[key]});const backup=rows.find(x=>x.dataset.portCommand==='backup');assert.equal(backup.disabled,true,key);backup.listeners.click();assert.equal(state({hidden:[key]}).some(x=>x.dataset.portCommand==='backup'),false,key);}
 for(const key of ['toolbar.restore','menu.file.restore','command.61401']){const row=state({disabled:[key]}).find(x=>x.dataset.portCommand==='restore');assert.equal(row.disabled,true,key);row.listeners.click();assert.equal(state({hidden:[key]}).some(x=>x.dataset.portCommand==='restore'),false,key);}
 assert.deepEqual(state({hidden:['toolbar']}),[]);assert.deepEqual(state({hidden:['menu.file']}),[]);
});
// The ring is the loading line's first child: it is seen exactly while the line is, unless its key hides it.
test('File Save Petz dispatches the page callback once and all policy aliases block it',()=>{
 const open=(config,callback)=>{const f=menu(config,undefined,callback);f.root.children[0].listeners.click();return{f,row:buttons(f.root).find(x=>x.dataset.portCommand==='save')};};
 const calls=[],{f,row}=open({},kind=>calls.push(kind));const sent=f.sent.length;row.listeners.click();assert.deepEqual(calls,['save']);assert.ok(f.sent.slice(sent).every(([,message])=>message!==0x111),'port save never enters the native WM_COMMAND dispatcher');
 for(const key of ['menu.file.save_petz','command.61402','toolbar.save_pets','toolbar']){
  assert.equal(open({hidden:[key]},()=>assert.fail('hidden save')).row,undefined,key);
  const blocked=open({disabled:[key]},()=>assert.fail('disabled save'));assert.equal(blocked.row.disabled,true,key);blocked.row.listeners.click();
 }
 const expected=Error('page save failure'),failed=open({},()=>{throw expected;});assert.throws(()=>failed.row.listeners.click(),e=>e===expected,'menu does not swallow its owner callback error');
});

test('the loading indicator follows policy during resource loading and hides on startup failure',async()=>{
 const mount=config=>{const {view}=audioView(),{root}=dom(view),session=mountNativeApplicationPage(root,{uiConfiguration:config}),find=e=>e.role==='status'&&e['aria-live']?e:(e.children??[]).map(find).find(Boolean),progress=find(root),[ring,label]=progress.children;return{session,progress,ring,label};};
 for(const config of [{},{hidden:['toolbar.loading_indicator']},{disabled:['toolbar.loading_indicator']}]){
  const f=mount(config);assert.equal(f.progress.hidden,true);const pending=f.session.start();assert.equal(f.session.snapshot().phase,'loading');assert.equal(f.progress.hidden,false);assert.equal(f.label.textContent,'Loading game engine and files…');assert.equal(f.ring.hidden,Boolean(config.hidden));assert.equal(f.ring.dataset.uiControl,'toolbar.loading_indicator');
  await pending;assert.equal(f.session.snapshot().phase,'failed','this unit has no IndexedDB/native engine owner');assert.equal(f.progress.hidden,true);assert.equal(f.session.snapshot().loading,null);
 }
 const restricted=mount({hidden:['toolbar']});await restricted.session.start();assert.equal(restricted.session.snapshot().phase,'idle');assert.equal(restricted.progress.hidden,true);
});
test('the import menu keys and the toolbar.import_pet alias all restrict page import',async()=>{
 for(const config of [{hidden:['command.61100']},{disabled:['menu.file.import_from.petz_5']},{disabled:['toolbar.import_pet']},{disabled:['toolbar']},{hidden:['menu.file']}]){
  const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:config});assert.equal(await session.importPet({arrayBuffer(){assert.fail('restricted file read');}}),undefined,JSON.stringify(config));
 }
});
test('page failure disables game actions while retaining modal error copy and retry access',async()=>{
 let reloads=0;const {doc,root}=dom({location:{reload(){reloads++;}}}),session=mountNativeApplicationPage(root,{uiConfiguration:{hidden:['toolbar.import_pet']}});await session.start();assert.equal(session.snapshot().phase,'failed');
 const run=buttons(root).find(x=>x.textContent==='Run');assert.equal(run.disabled,true);assert.equal(buttons(root).some(x=>['Close game','View error report'].includes(x.textContent)),false);assert.equal(run.hidden,true);assert.equal(session.snapshot().loading,null);assert.equal(run.parentElement.style.display,'none');
 const findStatus=e=>e.dataset?.gameStatus==='true'?e:(e.children??[]).map(findStatus).find(Boolean);assert.equal(findStatus(root).hidden,true,'fatal crash uses the modal, not a duplicate game notice');
 const dialog=doc.body.children.find(x=>x.tag==='dialog');assert.equal(dialog.open,true);const copy=buttons(dialog).find(x=>x.textContent==='Copy error report');assert.equal(copy.disabled,false);assert.equal(await session.close(),false);await session.savePets();assert.equal(session.snapshot().phase,'failed');
 let prevented=false;dialog.listeners.cancel({preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(dialog.open,true);
 const reload=buttons(dialog).find(x=>x.textContent==='Reload game');assert.equal(reload.disabled,false);reload.listeners.click();reload.listeners.click();assert.equal(reloads,1);assert.equal(reload.disabled,true);assert.equal(session.snapshot().phase,'failed');
});
test('File > Import From gains port-only Petz 4 and Petz 5 rows in one even column; Petz 5 asks the page for a file',()=>{
 let requests=0;const f=menu({},()=>requests++);f.root.children[0].listeners.click();const panel=f.root.children.at(-1);panel.children[0].listeners.click();
 const items=panel.children.find(x=>x.role==='menu').children,row=items.at(-1);
 assert.deepEqual(items.map(x=>[x.tag,x.textContent]),[['button','Saved pet'],['button','Petz 4...'],['button','Petz 5...']]);
 assert.equal(row.dataset.uiCommand,'61100');assert.equal(row.dataset.uiControl,'menu.file.import_from.petz_5');assert.equal(row.dataset.portCommand,'import-pet');
 const sent=f.sent.length;row.listeners.click();assert.equal(requests,1);assert.ok(f.sent.slice(sent).every(([,message])=>message!==0x111),'no WM_COMMAND for the port command');
 assert.equal(f.root.children.includes(panel),false,'the menu closes');
});
test('the import item follows its menu key, command.61100 and the toolbar.import_pet alias',()=>{
 const item=(config,importPet=()=>assert.fail('restricted import'))=>{const f=menu(config,importPet);f.root.children[0].listeners.click();const panel=f.root.children.at(-1);panel.children[0].listeners.click();return panel.children.find(x=>x.role==='menu').children.find(x=>x.dataset.portCommand==='import-pet');};
 for(const key of ['menu.file.import_from.petz_5','command.61100','toolbar.import_pet','toolbar'])assert.equal(item({hidden:[key]}),undefined,key);
 for(const key of ['menu.file.import_from.petz_5','command.61100','toolbar.import_pet','toolbar']){const row=item({disabled:[key]});assert.equal(row.disabled,true,key);row.listeners.click();}
 assert.equal(item({},null),undefined,'no row without a page import owner');
});
test('File > Import From > Petz 4... is WM_COMMAND 61101 and follows its menu key and command key',()=>{
 const open=config=>{const f=menu(config,()=>{});f.root.children[0].listeners.click();const panel=f.root.children.at(-1);panel.children[0].listeners.click();return{f,panel,row:panel.children.find(x=>x.role==='menu').children.find(x=>x.dataset.uiCommand==='61101')};};
 const {f,panel,row}=open({});assert.equal(row.textContent,'Petz 4...');assert.equal(row.dataset.uiControl,'menu.file.import_from.petz_4');assert.equal(row.role,'menuitem');
 row.listeners.click();assert.deepEqual(f.sent.at(-1),[f.hwnd,0x111,61101,0]);assert.equal(f.root.children.includes(panel),false,'the menu closes');
 for(const key of ['menu.file.import_from.petz_4','command.61101'])assert.equal(open({hidden:[key]}).row,undefined,key);
 for(const key of ['menu.file.import_from.petz_4','command.61101']){const blocked=open({disabled:[key]}),sent=blocked.f.sent.length;assert.equal(blocked.row.disabled,true,key);blocked.row.listeners.click();assert.equal(blocked.f.sent.length,sent,key);}
 assert.equal(open({hidden:['toolbar.import_pet']}).row.textContent,'Petz 4...','toolbar.import_pet is the Petz 5 row alone');
});
test('menu separators fill the row: an unstyled hr in a flex column collapses to a dot in a tall gap',()=>{
 const f=menu();f.root.children[0].listeners.click();const separator=f.root.children.at(-1).children.find(x=>x.tag==='hr');
 assert.equal(separator.style.alignSelf,'stretch');assert.equal(separator.style.margin,'3px 1px');
});
test('configuration loads once without caching and fails closed on HTTP or schema error',async()=>{
 const config={hidden:[],disabled:[]};assert.equal(await loadUiConfiguration(async(url,opts)=>{assert.equal(url,'/api/runtime-config');assert.equal(opts.cache,'no-store');return{ok:true,json:async()=>config};}),config);
 await assert.rejects(loadUiConfiguration(async()=>({ok:false})),/Cannot load/);await assert.rejects(loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:'menu'})})),/Invalid/);
});
function audioView(){
 const audio={contexts:[],listeners:[]};
 return{audio,view:{addEventListener(type,fn,options){if(type!=='error')audio.listeners.push({type,fn,options});},AudioContext:class{constructor(){this.state='suspended';this.resumed=0;this.destination={};audio.contexts.push(this);}createGain(){return{gain:{value:1},connect(){}};}resume(){this.resumed++;this.state='running';return Promise.resolve();}}}};
}
test('PETZ_SKIP_PREGAME unset leaves the page waiting for Run',()=>{
 for(const uiConfiguration of [{},{skipPregame:false}]){
  const {audio,view}=audioView(),{root}=dom(view),session=mountNativeApplicationPage(root,{uiConfiguration});
  assert.equal(session.snapshot().phase,'idle');assert.equal(audio.contexts.length,0);assert.deepEqual(audio.listeners.filter(x=>['pointerdown','pointerup','keydown'].includes(x.type)),[],'no audio-resume listeners (blur/focus belong to the Sound Options background mute)');
  const run=buttons(root).find(x=>x.textContent==='Run');assert.equal(run.disabled,false);assert.equal(run.hidden,false);assert.equal(session.snapshot().loading,null);
 }
});
test('packaged Petz begins loading while the audio device awaits its first gesture',()=>{
 const {audio,view}=audioView();view.__REFRAMED_DESKTOP__=true;
 view.AudioContext.prototype.resume=function(){this.resumed++;return new Promise(()=>{});};
 const {root}=dom(view),session=mountNativeApplicationPage(root,{});
 assert.equal(session.snapshot().phase,'loading');assert.equal(audio.contexts.length,1);
 assert.equal(audio.contexts[0].resumed,1);assert.ok(buttons(root).find(button=>button.textContent==='Run').disabled);
});
test('PETZ_SKIP_PREGAME waits for audio and retries a rejected activation without duplicate startup',async()=>{
 const {audio,view}=audioView(),{root}=dom(view);let rejected=true;view.AudioContext.prototype.resume=function(){this.resumed++;if(rejected)return Promise.reject(Error('activation denied'));this.state='running';return Promise.resolve();};
 const session=mountNativeApplicationPage(root,{uiConfiguration:{skipPregame:true}});assert.equal(session.snapshot().phase,'awaiting-audio');assert.equal(audio.contexts.length,1);assert.equal(audio.contexts[0].resumed,0);
 const run=buttons(root).find(x=>x.textContent==='Start game');assert.equal(run.disabled,false);assert.equal(run.hidden,false);
 const resume=audio.listeners.filter(x=>['pointerdown','pointerup','keydown'].includes(x.type));assert.deepEqual(resume.map(x=>[x.type,x.options]),[['pointerdown',{capture:true}],['pointerup',{capture:true}],['keydown',{capture:true}]]);
 await session.start();await new Promise(resolve=>setImmediate(resolve));assert.equal(session.snapshot().phase,'awaiting-audio');assert.equal(audio.contexts[0].resumed,1);
 rejected=false;resume.find(x=>x.type==='pointerup').fn();await new Promise(resolve=>setImmediate(resolve));assert.equal(audio.contexts[0].resumed,2);assert.equal(audio.contexts.length,1);assert.notEqual(session.snapshot().phase,'awaiting-audio');
});
test('PETZ_SKIP_PREGAME respects a restricted Run control',()=>{
 const {audio,view}=audioView(),{root}=dom(view),session=mountNativeApplicationPage(root,{uiConfiguration:{skipPregame:true,disabled:['toolbar.start']}});
 assert.equal(session.snapshot().phase,'idle');assert.equal(audio.contexts.length,0);
});
test('configuration accepts an absent or boolean pre-game skip and rejects other values',async()=>{
 const load=config=>loadUiConfiguration(async()=>({ok:true,json:async()=>config}));
 assert.equal((await load({hidden:[],disabled:[],skipPregame:true})).skipPregame,true);
 assert.equal((await load({hidden:[],disabled:[]})).skipPregame,undefined);
 await assert.rejects(load({hidden:[],disabled:[],skipPregame:'true'}),/pre-game skip/);
});
// Port keys PETZ_MAX_PETS and PETZ_MAX_PETS_CAP (browser-pet-limit-setting.js): the cap an integer 2..100 (absent: 100),
// the default an integer 2..cap (absent: 50 or the lower cap).
test('configuration accepts an absent or 2..cap most pets out and a 2..100 cap, and rejects other values',async()=>{
 const load=config=>loadUiConfiguration(async()=>({ok:true,json:async()=>config}));
 assert.equal((await load({hidden:[],disabled:[]})).maxPets,undefined);
 for(const maxPets of[2,4,50,100])assert.equal((await load({hidden:[],disabled:[],maxPets})).maxPets,maxPets);
 for(const maxPets of[1,101,'4',4.5,null])await assert.rejects(load({hidden:[],disabled:[],maxPets}),/most pets out/);
 for(const [maxPets,maxPetsCap] of[[2,2],[2,50],[50,50],[4,80],[80,80],[100,100]])assert.deepEqual(await load({hidden:[],disabled:[],maxPets,maxPetsCap}),{hidden:[],disabled:[],maxPets,maxPetsCap});
 for(const [maxPets,maxPetsCap] of[[2,1],[2,101],[2,1000],[2,'50'],[2,null],[2,49.5],[51,50],[20,19]])await assert.rejects(load({hidden:[],disabled:[],maxPets,maxPetsCap}),/most pets out/,`${maxPets} ${maxPetsCap}`);
 await assert.rejects(load({hidden:[],disabled:[],maxPetsCap:101}),/most pets out/);
 assert.equal((await load({hidden:[],disabled:[],oddballzMaxCreatures:80})).oddballzMaxCreatures,80);
 await assert.rejects(load({hidden:[],disabled:[],oddballzMaxCreatures:81}),/Oddballz creatures/);
 const desktop={hidden:[],disabled:[],desktopStorage:true};
 assert.equal((await load({...desktop,oddballzMaxCreatures:100})).oddballzMaxCreatures,100);
 await assert.rejects(load({...desktop,oddballzMaxCreatures:101}),/Oddballz creatures/);
});
// Port keys: Go To rows (browser-native-popup-platform.js) and the General Options FPS / TPS overlay switch.
test('Go To website rows and the FPS / TPS overlay switch have label keys under their containers',()=>{
 assert.equal(menuControlKey('goto','www.petz.com'),'goto.www_petz_com');assert.equal(menuControlKey('goto','Petz Publisher'),'goto.petz_publisher');assert.equal(menuControlKey('menu.options','General Options...'),'menu.options.general_options');
 const p=createUiAvailability({hidden:['goto.www_petz_com','goto.petz_publisher'],disabled:['menu.options.general_options']});
 assert.equal(p.hidden('goto.www_petz_com'),true);assert.equal(p.hidden('goto.petz_publisher'),true);assert.equal(p.hidden('goto.exit'),false);assert.equal(p.hidden('menu.web'),false);
 assert.equal(p.allowed('menu.options.general_options.fps_overlay'),false);assert.equal(p.hidden('menu.options.general_options.fps_overlay'),false);
 const all=createUiAvailability({hidden:['goto','menu.options']});assert.equal(all.hidden('goto.www_petz_com'),true);assert.equal(all.hidden('menu.options.general_options.fps_overlay'),true);
});
// A pet file picked while another pet import runs is imported after it, not dropped. Node has no
// IndexedDB, so each import ends in the page's existing failure message (resolving false); the
// second must wait for the first and then run, instead of returning at once with nothing done.
test('a second pet import waits for the running one, then runs',async()=>{
 const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:{}}),order=[];
 const first=session.importPet({name:'a.pet'}).then(r=>order.push(['a',r])),second=session.importPet({name:'b.pet'}).then(r=>order.push(['b',r]));
 await Promise.all([first,second]);assert.deepEqual(order,[['a',false],['b',false]]);
 assert.equal(await session.importPet({name:'c.pet'}),false,'the queue is empty again');
});

test('configuration accepts independent optional boolean neglect protections and rejects invalid types',async()=>{
 const load=(key,value)=>loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:[],disabled:[],[key]:value})}));
 for(const key of ['preventOfflineNeglect','preventPutAwayNeglect']){
  for(const value of[undefined,true,false])assert.equal((await load(key,value))[key],value);
  for(const value of['true',null,1])await assert.rejects(load(key,value),/away neglect setting/);
 }
});
// Port keys PETZ_LOCAL_FILES_MAX_MB and PETZ_LOCAL_FILES_MAX_FILES (File > Local Files...): the most the player's own
// files may take together, an integer 16..4096 MiB, and the most files, 16..10000; absent, the Local Files modules
// keep their 1024 MiB and 1000 files.
test('configuration accepts absent or bounded local files limits and rejects other values',async()=>{
 const load=(key,value)=>loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:[],disabled:[],[key]:value})}));
 for(const [key,most] of [['localFilesMaxMb',4096],['localFilesMaxFiles',10000]]){
  for(const value of[undefined,16,1000,most])assert.equal((await load(key,value))[key],value);
  for(const value of[15,most+1,0,-16,64.5,'128',null,true,Infinity,NaN])await assert.rejects(load(key,value),/local files limit setting/,key+' '+value);
 }
});
