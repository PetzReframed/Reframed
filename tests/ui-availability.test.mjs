import test from 'node:test';import assert from 'node:assert/strict';
import {createUiAvailability,menuControlKey,loadUiConfiguration,guardUiCommands} from '../web/ui-availability.js';
import {createBrowserApplicationMenuPlatform} from '../web/browser-application-menu-platform.js';
import {mountNativeApplicationPage} from '../web/native-application-page.js';
function dom(view={}){
 const doc={defaultView:{addEventListener(){},console:{error(){}},AudioContext:class{constructor(){throw Error('audio unavailable');}},...view},createElement(tag){const e={tag,ownerDocument:doc,style:{},dataset:{},children:[],listeners:{},disabled:false,hidden:false,offsetLeft:0,clientHeight:500,setAttribute(k,v){this[k]=v;},addEventListener(k,f){this.listeners[k]=f;},removeEventListener(k){delete this.listeners[k];},appendChild(child){child.parentElement=this;this.children.push(child);return child;},append(...children){children.forEach(c=>this.appendChild(c));},replaceChildren(...children){this.children=[];this.append(...children);},remove(){const p=this.parentElement;if(p)p.children.splice(p.children.indexOf(this),1);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children.splice(p.children.indexOf(this),1,other);},focus(){doc.activeElement=this;},querySelector(){return this.children.find(x=>x.tag==='button'&&!x.disabled);}};return e;}};
 const root=doc.createElement('div');root.parentElement={clientHeight:500};return{doc,root};
}
function menu(config={}){
 const {root}=dom(),sent=[],handle={},file={},web={},nested={},hwnd={},trees=new Map([[handle,[{text:'&File',id:null,flags:0,children:file},{text:'&Web',id:null,flags:0,children:web}]],[file,[{text:'&Import From',id:null,flags:0,children:nested},{text:'',id:0,flags:0},{text:'E&xit',id:20003,flags:0},{text:'Native disabled',id:9,flags:3}]],[web,[{text:'Website',id:8,flags:0}]],[nested,[{text:'Saved pet',id:7,flags:0}]]]);
 const resources={menuItems:h=>trees.get(h)},platform=createBrowserApplicationMenuPlatform(resources,{uiConfiguration:config,sendMessage:(...a)=>sent.push(a)}),binding=platform.attachMenu(handle,root,hwnd);return{root,sent,hwnd,platform,binding,trees,file};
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
test('page restrictions guard public toolbar methods before audio or file I/O',async()=>{
 const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:{hidden:['toolbar.import_pet'],disabled:['toolbar.start','toolbar.save_pets','toolbar.close_game']}}),controls=root.children[0].children.filter(x=>x.tag==='button');assert.equal(controls.find(x=>x.textContent==='Import pet').hidden,true);assert.equal(controls.find(x=>x.textContent==='Start game').disabled,true);
 await session.start();await session.importPet({arrayBuffer(){assert.fail('restricted file read');}});await session.savePets();assert.equal(await session.close(),false);assert.equal(session.snapshot().phase,'idle');
});
test('page failure retains hidden import and disables all visible toolbar actions',async()=>{
 const {root}=dom(),session=mountNativeApplicationPage(root,{uiConfiguration:{hidden:['toolbar.import_pet']}});await session.start();assert.equal(session.snapshot().phase,'failed');const controls=root.children[0].children.filter(x=>x.tag==='button');assert.ok(controls.every(x=>x.disabled));assert.equal(controls.find(x=>x.textContent==='Import pet').hidden,true);
});
test('configuration loads once without caching and fails closed on HTTP or schema error',async()=>{
 const config={hidden:[],disabled:[],allowPrototype:false};assert.equal(await loadUiConfiguration(async(url,opts)=>{assert.equal(url,'/api/runtime-config');assert.equal(opts.cache,'no-store');return{ok:true,json:async()=>config};}),config);
 await assert.rejects(loadUiConfiguration(async()=>({ok:false})),/Cannot load/);await assert.rejects(loadUiConfiguration(async()=>({ok:true,json:async()=>({hidden:'menu'})})),/Invalid/);
});
function audioView(){
 const audio={contexts:[],listeners:[]};
 return{audio,view:{addEventListener(type,fn,options){if(type!=='error')audio.listeners.push({type,fn,options});},AudioContext:class{constructor(){this.state='suspended';this.resumed=0;audio.contexts.push(this);}resume(){this.resumed++;this.state='running';return Promise.resolve();}}}};
}
test('PETZ_SKIP_PREGAME unset leaves the page waiting for Start game',()=>{
 for(const uiConfiguration of [{},{skipPregame:false}]){
  const {audio,view}=audioView(),{root}=dom(view),session=mountNativeApplicationPage(root,{uiConfiguration});
  assert.equal(session.snapshot().phase,'idle');assert.equal(audio.contexts.length,0);assert.deepEqual(audio.listeners,[]);
  assert.equal(root.children[0].children.find(x=>x.textContent==='Start game').disabled,false);
 }
});
test('PETZ_SKIP_PREGAME launches on mount and resumes audio on the first input instead of awaiting activation',async()=>{
 const {audio,view}=audioView(),{root}=dom(view),session=mountNativeApplicationPage(root,{uiConfiguration:{skipPregame:true}});
 assert.equal(session.snapshot().phase,'loading');assert.equal(audio.contexts.length,1);assert.equal(audio.contexts[0].resumed,0);
 assert.equal(root.children[0].children.find(x=>x.textContent==='Start game').disabled,true);
 assert.deepEqual(audio.listeners.map(x=>[x.type,x.options]),[['pointerdown',{once:true,capture:true}],['keydown',{once:true,capture:true}]]);
 audio.listeners[0].fn();audio.listeners[1].fn();assert.equal(audio.contexts[0].resumed,1);
 await session.start();assert.equal(audio.contexts.length,1);
});
test('PETZ_SKIP_PREGAME respects a restricted Start game control',()=>{
 const {audio,view}=audioView(),{root}=dom(view),session=mountNativeApplicationPage(root,{uiConfiguration:{skipPregame:true,disabled:['toolbar.start']}});
 assert.equal(session.snapshot().phase,'idle');assert.equal(audio.contexts.length,0);
});
test('configuration accepts an absent or boolean pre-game skip and rejects other values',async()=>{
 const load=config=>loadUiConfiguration(async()=>({ok:true,json:async()=>config}));
 assert.equal((await load({hidden:[],disabled:[],allowPrototype:true,skipPregame:true})).skipPregame,true);
 assert.equal((await load({hidden:[],disabled:[],allowPrototype:true})).skipPregame,undefined);
 await assert.rejects(load({hidden:[],disabled:[],allowPrototype:true,skipPregame:'true'}),/pre-game skip/);
});
