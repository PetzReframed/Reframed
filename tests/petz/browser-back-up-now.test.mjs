import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BROWSER_SAVE_NOW,browserSaveNowKeys,browserSaveNowState,BROWSER_BACK_UP_NOW,browserBackUpNowKeys,browserBackUpNowState,applyBrowserFileIcon,browserBackupSize,startBrowserBackupDownload,BROWSER_BACK_UP_NOW_GLYPHS} from '../../web/shared/browser-back-up-now.js';
import {createBrowserApplicationMenuPlatform,browserPlayerFileKeys} from '../../web/shared/browser-application-menu-platform.js';
import {createBrowserPlayerTransferPanel} from '../../web/petz/browser-player-transfer-panel.js';
import {createBrowserMobileControls} from '../../web/petz/browser-mobile-controls.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const {t}=createBrowserI18n(),SAVE=['menu.file','menu.file.save_petz','toolbar.save_pets','command.61402'],BACK_UP=['menu.file','menu.file.back_up','toolbar.back_up','command.61400'];
const state=(values={},config={})=>browserBackUpNowState({policy:createUiAvailability(config),phase:'playing',...values});
const saveState=(values={},config={})=>browserSaveNowState({policy:createUiAvailability(config),phase:'playing',...values});

test('each icon\'s keys are every key of its File action and its own',()=>{
 assert.deepEqual(browserPlayerFileKeys('save'),SAVE);assert.deepEqual(browserSaveNowKeys(),[...SAVE,'menu.save_now']);assert.deepEqual(BROWSER_SAVE_NOW,{kind:'save-now',key:'menu.save_now'});
 assert.deepEqual(browserPlayerFileKeys('backup'),BACK_UP);assert.deepEqual(browserBackUpNowKeys(),[...BACK_UP,'menu.back_up_now']);assert.deepEqual(BROWSER_BACK_UP_NOW,{kind:'back-up-now',key:'menu.back_up_now'});
});

test('shown only while the game runs, in the menu bar or in phone mode the touch bar',()=>{
 for(const [read,phases]of [[state,['playing','stopped']],[saveState,['playing']]])for(const phase of phases){
  assert.deepEqual(read({phase}),{hidden:false,disabled:false,busy:false,allowed:true});
  assert.deepEqual(read({phase,place:'touchbar'}),{hidden:true,disabled:false,busy:false,allowed:true},'no touch bar button outside phone mode');
  assert.equal(read({phase,phone:true}).hidden,true,'phone mode: the menu bar keeps its height and loses the icon');assert.deepEqual(read({phase,phone:true,place:'touchbar'}),{hidden:false,disabled:false,busy:false,allowed:true});
 }
 assert.deepEqual(saveState({phase:'stopped'}),{hidden:false,disabled:true,busy:false,allowed:false},'a stopped game shows the save icon greyed, as File > Save Petz is');
 for(const read of [state,saveState])for(const phase of ['idle','awaiting-audio','loading','initializing','closing','closed','failed'])for(const phone of [false,true])for(const place of ['menubar','touchbar']){const s=read({phase,phone,place});assert.equal(s.hidden,true,phase);assert.equal(s.allowed,false,phase);}
});

test('each key of an icon\'s File action and its own key hide it or disable it; the other icon\'s keys do neither',()=>{
 for(const [read,keys,others]of [[state,[...BACK_UP,'menu.back_up_now'],['menu.file.restore','menu.file.save_petz','toolbar.save_pets','command.61402','menu.save_now','command.61401','menu.options']],[saveState,[...SAVE,'menu.save_now'],['menu.file.restore','menu.file.back_up','toolbar.back_up','command.61400','menu.back_up_now','command.61401','menu.options']]]){
  for(const key of [...keys,'menu','toolbar']){
   for(const place of ['menubar','touchbar']){const hidden=read({place,phone:place==='touchbar'},{hidden:[key]});assert.equal(hidden.hidden,true,key);assert.equal(hidden.allowed,false,key);}
   assert.deepEqual(read({},{disabled:[key]}),{hidden:false,disabled:true,busy:false,allowed:false},key);
  }
  for(const key of others)assert.deepEqual(read({},{hidden:[key],disabled:[key]}),{hidden:false,disabled:false,busy:false,allowed:true},key);
 }
 assert.deepEqual(state({saving:true}),{hidden:false,disabled:true,busy:false,allowed:false},'a save under way');
 for(const read of [state,saveState])assert.deepEqual(read({importing:true}),{hidden:false,disabled:true,busy:false,allowed:false},'a transfer under way');
});

test('while its work runs an icon is disabled and busy, and a press is not allowed',()=>{
 assert.deepEqual(state({busy:true,importing:true}),{hidden:false,disabled:true,busy:true,allowed:false});
 assert.deepEqual(state({busy:true,phone:true,place:'touchbar'}),{hidden:false,disabled:true,busy:true,allowed:false});
 assert.equal(state({busy:true,phase:'closing'}).busy,false,'a hidden icon shows no progress');
 assert.deepEqual(saveState({saving:true}),{hidden:false,disabled:true,busy:true,allowed:false},'the save icon is busy while a save runs');
 assert.deepEqual(saveState({saving:true,phone:true,place:'touchbar'}),{hidden:false,disabled:true,busy:true,allowed:false});
 assert.deepEqual(saveState({busy:true}),{hidden:false,disabled:false,busy:false,allowed:true},'a backup under way is not a save');
 assert.equal(saveState({saving:true,phase:'closing'}).busy,false);
});

test('a state is written to an icon only where it changed; its name follows its kind; showing or hiding is reported',()=>{
 const make=()=>({hidden:true,disabled:false,title:'',attributes:{},writes:[],getAttribute(k){return this.attributes[k]??null;},setAttribute(k,v){this.writes.push(k);this.attributes[k]=v;}});
 for(const [kind,rest,busy]of [[BROWSER_BACK_UP_NOW.kind,'Download a backup of your Petz','Backing up…'],[BROWSER_SAVE_NOW.kind,'Save Petz','Saving…']]){
  const node=make();assert.equal(applyBrowserFileIcon(node,kind,{hidden:false,disabled:false,busy:false},t),true);
  assert.deepEqual({hidden:node.hidden,disabled:node.disabled,title:node.title,label:node.attributes['aria-label'],busy:node.attributes['aria-busy']},{hidden:false,disabled:false,title:rest,label:rest,busy:'false'},kind);
  node.writes.length=0;assert.equal(applyBrowserFileIcon(node,kind,{hidden:false,disabled:false,busy:false},t),false);assert.deepEqual(node.writes,[]);
  assert.equal(applyBrowserFileIcon(node,kind,{hidden:false,disabled:true,busy:true},t),false);assert.deepEqual([node.disabled,node.title,node.attributes['aria-label'],node.attributes['aria-busy']],[true,busy,busy,'true'],kind);
  assert.equal(applyBrowserFileIcon(node,kind,{hidden:true,disabled:true,busy:false},t),true);assert.equal(node.hidden,true);
 }
});

test('the size said after a download',()=>{
 assert.deepEqual([1,1536,62435,1048575,1048576,5767168].map(n=>browserBackupSize(n,t)),['1 KB','2 KB','61 KB','1024 KB','1.0 MB','5.5 MB']);
 assert.equal(t('backup.downloaded',{size:'61 KB',items:'1 pet',savedNote:t('backup.savedNote')}),'Backup downloaded (61 KB): 1 pet. Pets are included as last saved.');
});

test('the download starts only while the press\'s user activation lasts',()=>{
 const run=(activation,pressed)=>{const made=[],clicked=[],timers=[],revoked=[],view={navigator:activation===undefined?{}:{userActivation:{isActive:activation}},URL:{createObjectURL:file=>{made.push(file);return 'blob:zip';},revokeObjectURL:url=>revoked.push(url)},setTimeout:(fn,ms)=>timers.push([fn,ms]),document:{createElement:tag=>({tag,click(){clicked.push({tag,href:this.href,download:this.download});}})}};
  const file={name:'petz-player-backup-20261112T000000.000Z.zip'},started=startBrowserBackupDownload(view,file,pressed);for(const [fn]of timers)fn();return{started,made,clicked,timers:timers.map(([,ms])=>ms),revoked};};
 assert.deepEqual(run(true),{started:true,made:[{name:'petz-player-backup-20261112T000000.000Z.zip'}],clicked:[{tag:'a',href:'blob:zip',download:'petz-player-backup-20261112T000000.000Z.zip'}],timers:[60000],revoked:['blob:zip']});
 assert.equal(run(undefined).started,true,'a browser without navigator.userActivation is taken at its word');
 assert.deepEqual(run(false),{started:false,made:[],clicked:[],timers:[],revoked:[]});
 // In the press itself (the Backup window's Download with a made file) nothing is asked: the press is the activation.
 assert.deepEqual(run(false,true),run(true));assert.deepEqual(run(false,false),run(false));
});

test('the pictures are 16 by 16 and use the 16-colour palette; each disabled picture is grey and white',()=>{
 const palette=new Set(['#000000','#800000','#008000','#808000','#000080','#800080','#008080','#c0c0c0','#808080','#ff0000','#00ff00','#ffff00','#0000ff','#ff00ff','#00ffff','#ffffff']);
 assert.deepEqual(Object.keys(BROWSER_BACK_UP_NOW_GLYPHS),['disk','diskDisabled','download','downloadDisabled','full','windowed','busy']);
 for(const [name,svg]of Object.entries(BROWSER_BACK_UP_NOW_GLYPHS)){
  assert.match(svg,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="16" height="16" shape-rendering="crispEdges">/,name);
  const colours=[...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m=>m[1]);assert.ok(colours.length&&colours.every(c=>palette.has(c)),name);
  for(const m of svg.matchAll(/M(\d+) (\d+)h(\d+)/g))assert.ok(+m[1]+ +m[3]<=16&&+m[2]<16,name+' '+m[0]);
 }
 for(const name of ['diskDisabled','downloadDisabled'])assert.deepEqual([...new Set([...BROWSER_BACK_UP_NOW_GLYPHS[name].matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m=>m[1]))].sort(),['#808080','#ffffff'],name);
 assert.ok(BROWSER_BACK_UP_NOW_GLYPHS.download.includes('fill="#008000"')&&!BROWSER_BACK_UP_NOW_GLYPHS.download.includes('fill="#000080"'),'a green arrow, not the disk\'s navy');
 assert.equal(new Set(Object.values(BROWSER_BACK_UP_NOW_GLYPHS)).size,7,'seven different pictures');
});

// The page's saveNow (native-application-page.js), run as the page has it: File > Save Petz's own savePets, once, only
// when the icon's state allows a press, and the focus given back to the icon when the save took it (a disabled button loses it).
test('the page save icon press runs the save of File > Save Petz once, gated by the icon state, and gives the focus back',async()=>{
 const source=readFileSync(new URL('../../web/petz/native-application-page.js',import.meta.url),'utf8'),body=source.slice(source.indexOf(' const refocus=('),source.indexOf(' let backingUp=false;'));assert.ok(body.includes('async function saveNow(){'));
 const run=async({phase='playing',config={},lose=false}={})=>{let saves=0,focused=0;const icon={dataset:{portCommand:'save-now'},isConnected:true,focus(){focused++;}},doc={activeElement:icon,body:{}};
  const saveNow=Function('doc','browserSaveNowState','availability','BROWSER_SAVE_NOW','savePets','phase',`let saving=false,importing=false;${body};return saveNow;`)(doc,browserSaveNowState,createUiAvailability(config),BROWSER_SAVE_NOW,async()=>{saves++;if(lose)doc.activeElement=doc.body;},phase);
  await saveNow();return{saves,focused};};
 assert.deepEqual(await run(),{saves:1,focused:0});
 assert.deepEqual(await run({lose:true}),{saves:1,focused:1},'the focus the save took comes back to the icon');
 for(const [phase,config]of [['stopped',{}],['playing',{disabled:['menu.save_now']}],['playing',{hidden:['toolbar.save_pets']}]])assert.deepEqual(await run({phase,config}),{saves:0,focused:0},phase+' '+JSON.stringify(config));
});

// The menu platform's fake DOM (as browser-application-menu-platform.test.mjs).
function target(){const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};}
function bar({main=true,nativeMenuLoop=false,playerFiles=()=>{},uiConfiguration={}}={}){
 const doc={...target(),defaultView:target()},sent=[],calls=[];
 doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],disabled:false,offsetLeft:0,setAttribute(k,v){this.attributes[k]=v;},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},contains(node){return node===this||this.children.some(c=>c.contains?.(node));},querySelector(){return null;},focus(){}});
 const root=doc.createElement('div');root.parentElement={clientHeight:500};const menu={},file={},help={},hwnd={},rows=new Map([[menu,[{text:'&File',children:file,flags:0},{text:'&Help',children:help,flags:0}]],[file,[{text:'E&xit',id:20003,flags:0}]],[help,[{text:'&About...',id:20024,flags:0}]]]);
 const binding=createBrowserApplicationMenuPlatform({menuItems:h=>rows.get(h)},{sendMessage:(...a)=>sent.push(a),uiConfiguration,playerFiles:playerFiles&&(kind=>{calls.push(kind);playerFiles(kind);})}).attachMenu(menu,root,hwnd,{main,nativeMenuLoop});
 const icon=kind=>root.children.find(n=>n.dataset.portCommand===kind),panel=()=>root.children.find(n=>n.attributes.role==='menu');
 const fileRows=()=>{root.children[0].fire('click');const rows=panel().children.filter(n=>n.tag==='button');root.children[0].fire('click');return rows;};
 return{root,binding,calls,sent,icon,panel,fileRows,save:icon(BROWSER_SAVE_NOW.kind),download:icon(BROWSER_BACK_UP_NOW.kind)};
}
test('the main window\'s menu bar ends with the download icon, then the save icon at its end; a press asks the page and closes an open menu',()=>{
 const f=bar();assert.deepEqual(f.root.children.map(n=>n.textContent??''),['File','Help','','']);assert.deepEqual(f.root.children.slice(-2),[f.download,f.save]);
 for(const [node,key,name]of [[f.download,'menu.back_up_now','Download a backup of your Petz'],[f.save,'menu.save_now','Save Petz']])
  assert.deepEqual({role:node.attributes.role,control:node.dataset.uiControl,title:node.title,label:node.attributes['aria-label'],type:node.type,disabled:node.disabled,picture:node.children.map(n=>[n.tag,n.attributes['aria-hidden']])},{role:'menuitem',control:key,title:name,label:name,type:'button',disabled:false,picture:[['span','true']]});
 for(const [node,kind]of [[f.download,'back-up-now'],[f.save,'save-now']]){
  f.root.children[0].fire('click');assert.ok(f.panel(),'File is open');f.calls.length=0;node.fire('click');assert.deepEqual(f.calls,[kind]);assert.equal(f.panel(),undefined,'the press closed it');
 }
 assert.ok(!f.sent.some(([,m])=>m===0x111),'no native command');
 f.binding.dispose();assert.deepEqual(f.root.children,[]);
});
test('the save icon takes File > Save Petz\'s place; the row is back wherever the icon cannot be used',()=>{
 const rows=f=>f.fileRows().map(n=>[n.textContent,n.disabled]),BACKUP=t('action.backup')+'...';assert.equal(BACKUP,'Backup...');
 assert.deepEqual(rows(bar()),[[BACKUP,false],['Restore...',false],['Exit',false]],'Backup... and Restore... stay');
 for(const config of [{hidden:['menu.save_now']},{disabled:['menu.save_now']}]){
  const f=bar({uiConfiguration:config});assert.deepEqual(rows(f),[['Save Petz',false],[BACKUP,false],['Restore...',false],['Exit',false]],JSON.stringify(config));
  const row=f.fileRows().find(n=>n.dataset.portCommand==='save');f.root.children[0].fire('click');f.panel().children.find(n=>n.dataset.portCommand==='save').fire('click');assert.deepEqual(f.calls,['save'],'the row saves: '+JSON.stringify(config));assert.equal(row.dataset.uiCommand,'61402');
 }
 for(const key of ['menu.file.save_petz','toolbar.save_pets','command.61402']){
  const disabled=bar({uiConfiguration:{disabled:[key]}});assert.equal(disabled.save.disabled,true,key);assert.deepEqual(rows(disabled),[['Save Petz',true],[BACKUP,false],['Restore...',false],['Exit',false]],key);
  const hidden=bar({uiConfiguration:{hidden:[key]}});assert.equal(hidden.save,undefined,key);assert.deepEqual(rows(hidden),[[BACKUP,false],['Restore...',false],['Exit',false]],'Save Petz itself hidden: '+key);
 }
 for(const options of [{main:false},{main:false,nativeMenuLoop:true}])assert.deepEqual(rows(bar(options)),[['Save Petz',false],[BACKUP,false],['Restore...',false],['Exit',false]],'a bar without the icon keeps the row');
 assert.deepEqual(rows(bar({uiConfiguration:{hidden:['menu.back_up_now'],disabled:['menu.back_up_now']}})),[[BACKUP,false],['Restore...',false],['Exit',false]],'the download icon\'s key leaves Save Petz to the save icon');
});
test('no icons on a bar other than the main window\'s or without the page; policy hides or disables each icon on its own',()=>{
 for(const options of [{main:false},{main:false,nativeMenuLoop:true},{playerFiles:null}]){const f=bar(options);assert.equal(f.save,undefined);assert.equal(f.download,undefined);}
 for(const [kind,keys,other]of [[BROWSER_SAVE_NOW.kind,[...SAVE.slice(1),'menu.save_now'],BROWSER_BACK_UP_NOW.kind],[BROWSER_BACK_UP_NOW.kind,[...BACK_UP.slice(1),'menu.back_up_now'],BROWSER_SAVE_NOW.kind]]){
  for(const key of keys){
   const hidden=bar({uiConfiguration:{hidden:[key]}});assert.equal(hidden.icon(kind),undefined,key);assert.equal(hidden.icon(other).disabled,false,'the other icon stays: '+key);assert.equal(hidden.root.children.at(-1),hidden.icon(other));
   const f=bar({uiConfiguration:{disabled:[key]}});assert.equal(f.icon(kind).disabled,true,key);assert.equal(f.icon(other).disabled,false,key);f.icon(kind).disabled=false;f.icon(kind).fire('click');assert.deepEqual(f.calls,[],'a disabled key refuses the press: '+key);
  }
 }
 for(const key of ['menu.file','menu']){const f=bar({uiConfiguration:{hidden:[key]}});assert.equal(f.save,undefined,key);assert.equal(f.download,undefined,key);}
});

test('File > Backup...\'s window offers a backup already made: a press of its Download button downloads it, without making another',async()=>{
 // The icon's press could not start the download (its user activation was over); the window's press is a new one.
 let made=0;const created=[],clicked=[],doc={activeElement:null,adoptedStyleSheets:[]};
 doc.defaultView={document:doc,navigator:{userActivation:{isActive:false}},setTimeout(){},CSSStyleSheet:class{replaceSync(){}},URL:{createObjectURL:file=>{created.push(file);return 'blob:made';},revokeObjectURL(){}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),append(...c){for(const x of c)this.appendChild(x);},appendChild(c){c.parentElement=this;this.children.push(c);return c;},setAttribute(k,v){this.attributes[k]=v;},addEventListener(k,fn){this.listeners.set(k,fn);},showModal(){this.open=true;},close(){this.open=false;},remove(){},focus(){doc.activeElement=this;},click(){clicked.push([this.tag,this.href,this.download]);}});
 const container=doc.createElement('main'),panel=createBrowserPlayerTransferPanel({container,backup:async()=>{made++;return null;},restore:async()=>false,i18n:{t:k=>k}}),file={name:'petz-player-backup-made.zip'};
 panel.open('backup',{file});await new Promise(resolve=>setImmediate(resolve));
 const [,body,buttons]=container.children[0].children,get=buttons.children.find(n=>n.textContent==='transfer.download'),status=body.children[1];
 assert.deepEqual([made,created,get.tag,get.className,get.disabled,status.textContent,doc.activeElement===get],[0,[],'button','nd-push',undefined,'transfer.ready',true]);
 get.listeners.get('click')();
 assert.deepEqual([made,created,clicked,status.textContent],[0,[file],[['a','blob:made','petz-player-backup-made.zip']],'transfer.started']);
});

test('the touch bar\'s two buttons wait hidden on a line of their own, download then save, 44-pixel targets 12 pixels apart, and a press goes to the page',()=>{
 const doc=new EventTarget(),make=()=>{const e=new EventTarget();return Object.assign(e,{ownerDocument:doc,style:{},dataset:{},attrs:new Map(),children:[],setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},appendChild(c){this.children.push(c);c.parent=this;},remove(){},contains(){return false;},closest(){return null;}});};doc.createElement=make;
 const presses=[],controls=make(),api=createBrowserMobileControls({container:make(),controls,onSave:()=>presses.push('save'),onBackUp:()=>presses.push('backup')}),line=api.save.parent,group=controls.children[0];
 assert.equal(line,api.backUp.parent);assert.deepEqual(line.children,[api.backUp,api.save]);assert.equal(line.dataset.mobileFiles,'true');assert.equal(line.style.gap,'12px');assert.ok(group.children.includes(line));
 for(const button of [api.save,api.backUp]){assert.equal(button.hidden,true);assert.equal(button.textContent,'');assert.deepEqual([button.style.minWidth,button.style.minHeight],['44px','44px']);assert.equal(button.children[0].attrs.get('aria-hidden'),'true');}
 assert.deepEqual([line.hidden,line.style.display],[true,'none'],'the line waits hidden too');
 api.save.hidden=false;api.showFiles();assert.deepEqual([line.hidden,line.style.display],[false,'flex']);
 api.save.hidden=true;api.backUp.hidden=false;api.showFiles();assert.equal(line.hidden,false,'one shown button keeps its line');
 api.backUp.hidden=true;api.showFiles();assert.deepEqual([line.hidden,line.style.display],[true,'none']);
 api.save.dispatchEvent(new Event('click'));api.backUp.dispatchEvent(new Event('click'));assert.deepEqual(presses,['save','backup']);
 const none=createBrowserMobileControls({container:make(),controls:make()});assert.deepEqual([none.save,none.backUp],[null,null],'no buttons unless the page asks for them');none.showFiles();
 const one=createBrowserMobileControls({container:make(),controls:make(),onBackUp:()=>{}});assert.equal(one.save,null);assert.deepEqual(one.backUp.parent.children,[one.backUp]);
});
test('while the Arrow keys pad is open the touch bar\'s file line steps aside, and it is back when the pad closes',()=>{
 const doc=new EventTarget(),make=()=>{const e=new EventTarget();return Object.assign(e,{ownerDocument:doc,style:{},dataset:{},attrs:new Map(),children:[],setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},appendChild(c){this.children.push(c);c.parent=this;},remove(){},contains(){return false;},closest(){return null;}});};doc.createElement=make;
 const controls=make(),api=createBrowserMobileControls({container:make(),controls,onSave:()=>{},onBackUp:()=>{},onArrow:()=>{}}),line=api.save.parent,toggle=controls.children[0].children.find(n=>n.textContent==='Arrow keys');
 api.save.hidden=false;api.backUp.hidden=false;api.showFiles();assert.deepEqual([line.hidden,line.style.display],[false,'flex']);
 toggle.dispatchEvent(new Event('click'));assert.deepEqual([line.hidden,line.style.display],[true,'none'],'the pad is open');
 api.showFiles();assert.equal(line.hidden,true,'the page'+"'"+'s own sync keeps it aside');
 toggle.dispatchEvent(new Event('click'));assert.deepEqual([line.hidden,line.style.display],[false,'flex'],'the pad closed');
 toggle.dispatchEvent(new Event('click'));api.setArrows(false);assert.equal(line.hidden,false,'no car, no pad: the line is back');
});
