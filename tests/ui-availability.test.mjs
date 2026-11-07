import test from 'node:test';import assert from 'node:assert/strict';
import {createUiAvailability,menuControlKey,loadUiConfiguration,guardUiCommands} from '../web/ui-availability.js';
import {createBrowserApplicationMenuPlatform} from '../web/browser-application-menu-platform.js';
import {mountNativeApplicationPage} from '../web/native-application-page.js';
function dom(view={}){
 const doc={addEventListener(){},removeEventListener(){},defaultView:{addEventListener(){},removeEventListener(){},console:{error(){}},AudioContext:class{constructor(){throw Error('audio unavailable');}},...view},createElement(tag){const e={tag,ownerDocument:doc,style:{},dataset:{},children:[],listeners:{},disabled:false,hidden:false,offsetLeft:0,clientHeight:500,setAttribute(k,v){this[k]=v;},addEventListener(k,f){this.listeners[k]=f;},removeEventListener(k){delete this.listeners[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},append(...children){children.forEach(c=>this.appendChild(c));},replaceChildren(...children){this.children=[];this.append(...children);},remove(){const p=this.parentElement;if(p)p.children.splice(p.children.indexOf(this),1);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children.splice(p.children.indexOf(this),1,other);},focus(){doc.activeElement=this;},querySelector(){return this.children.find(x=>x.tag==='button'&&!x.disabled);}};return e;}};
 const root=doc.createElement('div');root.parentElement={clientHeight:500};doc.body=doc.createElement('body');return{doc,root};
}
// Every button under an element, including the Run overlay inside the game frame.
const buttons=e=>(e.children??[]).flatMap(c=>c.tag==='button'?[c,...buttons(c)]:buttons(c));
function menu(config={},importPet=undefined){
 const {root}=dom(),sent=[],handle={},file={},web={},nested={},hwnd={},trees=new Map([[handle,[{text:'&File',id:null,flags:0,children:file},{text:'&Web',id:null,flags:0,children:web}]],[file,[{text:'&Import From',id:null,flags:0,children:nested},{text:'',id:0,flags:0},{text:'E&xit',id:20003,flags:0},{text:'Native disabled',id:9,flags:3}]],[web,[{text:'Website',id:8,flags:0}]],[nested,[{text:'Saved pet',id:7,flags:0}]]]);
 const resources={menuItems:h=>trees.get(h)},platform=createBrowserApplicationMenuPlatform(resources,{uiConfiguration:config,importPet,sendMessage:(...a)=>sent.push(a)}),binding=platform.attachMenu(handle,root,hwnd);return{root,sent,hwnd,platform,binding,trees,file};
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
// Run lives in an overlay inside the game frame, which is the page's first child; the page has no title or Import pet button.
test('page restrictions guard public toolbar methods before audio or file I/O',async()=>{
 const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:{hidden:['toolbar.import_pet'],disabled:['toolbar.start','toolbar.save_pets','toolbar.close_game']}}),controls=buttons(root);
 assert.deepEqual(controls.map(x=>x.textContent),['Run','Save pets','Close game','Back up','Restore','Copy error report']);assert.equal(controls.find(x=>x.textContent==='Copy error report').parentElement.hidden,true);assert.equal(root.children[0].children.some(x=>x.tag==='h1'),false);
 const run=controls.find(x=>x.textContent==='Run');assert.equal(run.disabled,true);assert.equal(run.hidden,false);assert.equal(run.parentElement.style.position,'absolute');assert.equal(run.parentElement.style.display,'flex');assert.equal(root.children[0].children[0],run.parentElement.parentElement,'the game area comes first, the page controls below it');
 await session.start();await session.importPet({arrayBuffer(){assert.fail('restricted file read');}});await session.savePets();assert.equal(await session.close(),false);assert.equal(session.snapshot().phase,'idle');
});
test('Back up and Restore follow toolbar.back_up, toolbar.restore and toolbar; both are available before Run',()=>{
 const state=config=>{const {root}=dom();mountNativeApplicationPage(root,{uiConfiguration:config});return buttons(root).filter(x=>['Back up','Restore'].includes(x.textContent)).map(x=>[x.textContent,x.dataset.uiControl,x.hidden,x.disabled]);};
 assert.deepEqual(state({}),[['Back up','toolbar.back_up',false,false],['Restore','toolbar.restore',false,false]]);
 assert.deepEqual(state({disabled:['toolbar.back_up'],hidden:['toolbar.restore']}),[['Back up','toolbar.back_up',false,true],['Restore','toolbar.restore',true,true]]);
 assert.deepEqual(state({hidden:['toolbar']}).map(x=>x[2]),[true,true]);
});
// The ring is the loading line's first child: it is seen exactly while the line is, unless its key hides it.
test('the loading indicator shows with the loading text, hides on failure and follows toolbar.loading_indicator',async()=>{
 const mount=(config,resume)=>{const {doc,root}=dom({AudioContext:class{resume(){return resume();}}}),session=mountNativeApplicationPage(root,{uiConfiguration:config}),find=e=>e.role==='status'&&e['aria-live']?e:(e.children??[]).map(find).find(Boolean),progress=find(root.children[0].children[0]),[ring,label]=progress.children;return{session,progress,ring,label,seen:()=>!progress.hidden&&!ring.hidden};};
 const loading=mount({},()=>new Promise(()=>{}));assert.equal(loading.ring.className,'petz-loading-indicator');assert.equal(loading.ring['aria-hidden'],'true');assert.equal(loading.ring.dataset.uiControl,'toolbar.loading_indicator');assert.equal(loading.seen(),false,'nothing loads before Run');
 void loading.session.start();assert.equal(loading.seen(),true);assert.equal(loading.label.textContent,'Loading game engine and files…');assert.equal(loading.session.snapshot().loading,'Loading game engine and files…');
 const failing=mount({},()=>Promise.reject(Error('audio blocked')));await failing.session.start();assert.equal(failing.session.snapshot().phase,'failed');assert.equal(failing.seen(),false);assert.equal(failing.session.snapshot().loading,null);
 for(const hidden of [['toolbar.loading_indicator'],['toolbar']]){const h=mount({hidden},()=>new Promise(()=>{}));void h.session.start();assert.equal(h.ring.hidden,true,String(hidden));assert.equal(h.progress.hidden,hidden[0]==='toolbar'?true:false,'the text stays unless Run itself is hidden');}
 const disabled=mount({disabled:['toolbar.loading_indicator']},()=>new Promise(()=>{}));void disabled.session.start();assert.equal(disabled.seen(),true,'disabling has no effect on a display-only control');
});
test('the import menu keys and the toolbar.import_pet alias all restrict page import',async()=>{
 for(const config of [{hidden:['command.61100']},{disabled:['menu.file.import_from.petz_5']},{disabled:['toolbar.import_pet']},{disabled:['toolbar']},{hidden:['menu.file']}]){
  const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:config});assert.equal(await session.importPet({arrayBuffer(){assert.fail('restricted file read');}}),undefined,JSON.stringify(config));
 }
});
test('page failure disables game actions while retaining the error-copy action',async()=>{
 const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:{hidden:['toolbar.import_pet']}});await session.start();assert.equal(session.snapshot().phase,'failed');const controls=buttons(root);assert.ok(controls.filter(x=>x.textContent!=='Copy error report').every(x=>x.disabled));const copy=controls.find(x=>x.textContent==='Copy error report');assert.equal(copy.disabled,false);assert.equal(copy.parentElement.hidden,false);
 const run=controls.find(x=>x.textContent==='Run');assert.equal(run.hidden,true);assert.equal(session.snapshot().loading,null);assert.equal(run.parentElement.style.display,'none');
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
  assert.equal(session.snapshot().phase,'idle');assert.equal(audio.contexts.length,0);assert.deepEqual(audio.listeners.filter(x=>x.type!=='blur'&&x.type!=='focus'),[],'no audio-resume listeners (blur/focus belong to the Sound Options background mute)');
  const run=buttons(root).find(x=>x.textContent==='Run');assert.equal(run.disabled,false);assert.equal(run.hidden,false);assert.equal(session.snapshot().loading,null);
 }
});
test('PETZ_SKIP_PREGAME launches on mount and resumes audio on the first input instead of awaiting activation',async()=>{
 const {audio,view}=audioView(),{root}=dom(view),session=mountNativeApplicationPage(root,{uiConfiguration:{skipPregame:true}});
 assert.equal(session.snapshot().phase,'loading');assert.equal(audio.contexts.length,1);assert.equal(audio.contexts[0].resumed,0);
 const run=buttons(root).find(x=>x.textContent==='Run');assert.equal(run.disabled,true);assert.equal(run.hidden,true);assert.equal(session.snapshot().loading,'Loading game engine and files…');
 const resume=audio.listeners.filter(x=>x.type!=='blur'&&x.type!=='focus'); //blur/focus: Sound Options' background mute
 assert.deepEqual(resume.map(x=>[x.type,x.options]),[['pointerdown',{once:true,capture:true}],['keydown',{once:true,capture:true}]]);
 resume[0].fn();resume[1].fn();assert.equal(audio.contexts[0].resumed,1);
 await session.start();assert.equal(audio.contexts.length,1);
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
// Port key PETZ_MAX_PETS (native-case-slots.js): an integer 2..10, absent meaning the original 2.
test('configuration accepts an absent or 2..10 most pets out and rejects other values',async()=>{
 const load=config=>loadUiConfiguration(async()=>({ok:true,json:async()=>config}));
 assert.equal((await load({hidden:[],disabled:[]})).maxPets,undefined);
 for(const maxPets of[2,4,10])assert.equal((await load({hidden:[],disabled:[],maxPets})).maxPets,maxPets);
 for(const maxPets of[1,11,'4',4.5,null])await assert.rejects(load({hidden:[],disabled:[],maxPets}),/most pets out/);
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
