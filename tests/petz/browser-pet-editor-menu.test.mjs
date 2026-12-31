import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createBrowserApplicationMenuPlatform,BROWSER_PET_EDITOR_COMMAND,browserPetEditorKeys,browserPetEditorState} from '../../web/shared/browser-application-menu-platform.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
// Tools > Basic Petz Editor: the menu row and its keys (browser-application-menu-platform.js), and the wiring from
// the row to the page, the game's service, the worker and the server's routes. The menu double is the one of
// browser-breed-panel.test.mjs.
const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
function target(){const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};}
// The main menu bar; tools: the windows the page gives ('breed', 'editor').
function bar(uiConfiguration={},{tools=['breed','editor']}={}){
 const doc={...target(),defaultView:target()};
 doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},children:[],disabled:false,offsetLeft:0,setAttribute(){},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children[p.children.indexOf(this)]=other;},contains(node){return node===this||this.children.some(c=>c.contains(node));},querySelector(){return null;},focus(){doc.fire('focusin',{target:this});}});
 const root=doc.createElement('div');root.parentElement={clientHeight:500};
 const menu={},handles=['File','Options','Help'].map(()=>({})),sent=[],opened=[],rows=new Map([[menu,['File','Options','Help'].map((text,i)=>({text,children:handles[i],flags:0}))],...handles.map((handle,i)=>[handle,[{text:'Row '+i,id:100+i,flags:0}]])]);
 const platform=createBrowserApplicationMenuPlatform({menuItems:h=>rows.get(h)},{uiConfiguration,optionsPanels:Object.fromEntries(tools.map(kind=>[kind,()=>opened.push(kind)])),sendMessage:(...args)=>sent.push(args)});platform.attachMenu(menu,root,{},{main:true});
 const header=text=>root.children.find(e=>e.tag==='button'&&e.textContent===text),panel=()=>root.children.find(e=>e.tag==='div');
 const toolRows=()=>{header('Tools').fire('click');return panel().children;};
 return{sent,opened,header,toolRows,names:()=>root.children.filter(e=>e.tag==='button').map(e=>e.textContent)};
}

test('Pet Manager opens from Tools and respects its own and the original action restrictions',()=>{
 const tools=['breed','petManager','cheat','editor'];
 const f=bar({},{tools}),rows=f.toolRows();
 assert.deepEqual(rows.map(row=>row.textContent),['Breed...','Pet Manager...','Toy Case...','Basic Petz Editor...']);
 assert.equal(rows[1].dataset.uiControl,'menu.tools.pet_manager');
 assert.equal(rows[1].dataset.uiCommand,'61230');
 rows[1].fire('click');
 assert.deepEqual(f.opened,['petManager']);
 assert.deepEqual(f.sent,[]);
 for(const key of ['menu.tools','menu.tools.pet_manager','command.61230','menu.options.cheat_options','command.61202']){
  const only={tools:['petManager']};
  assert.deepEqual(bar({hidden:[key]},only).names(),['File','Options','Help'],key);
  const blocked=bar({disabled:[key]},only);
  if(key==='menu.tools'){assert.equal(blocked.header('Tools').disabled,true);continue;}
  const [manager]=blocked.toolRows();
  assert.equal(manager.disabled,true,key);
  manager.fire('click');
  assert.deepEqual(blocked.opened,[],key);
 }
});

test('the asset editor needs the Petz desktop capability and a connected panel',()=>{
 const options={tools:['editor','assetEditor']};
 const rows=settings=>bar(settings,options).toolRows().map(row=>row.dataset.portCommand);
 assert.deepEqual(rows({}),['editor']);
 assert.deepEqual(rows({desktopBuild:true}),['editor']);
 assert.deepEqual(rows({desktopAssetEditor:true}),['editor']);
 const desktop={desktopBuild:true,desktopAssetEditor:true};
 assert.deepEqual(bar(desktop).toolRows().map(row=>row.dataset.portCommand),['breed','editor']);
 const made=bar(desktop,options),[basic,asset]=made.toolRows();
 assert.equal(basic.textContent,'Basic Petz Editor...');
 assert.equal(asset.textContent,'AI Asset Editor...');
 asset.fire('click');
 assert.deepEqual(made.opened,['assetEditor']);
});

test('Basic Petz Editor opens the chooser from Tools without sending a game command',()=>{
 assert.deepEqual(BROWSER_PET_EDITOR_COMMAND,{id:61209,text:'Editor...',parent:'menu.tools'});
 assert.deepEqual(browserPetEditorKeys(),['menu.tools','menu.tools.editor','command.61209']);
 const f=bar();assert.deepEqual(f.names(),['File','Options','Tools','Help']);
 const rows=f.toolRows();
 assert.deepEqual(rows.map(row=>[row.textContent,row.dataset.uiControl,row.dataset.uiCommand,row.dataset.portCommand,row.disabled]),
  [['Breed...','menu.tools.breed','61208','breed',false],['Basic Petz Editor...','menu.tools.editor','61209','editor',false]]);
 rows[1].fire('click');assert.deepEqual(f.opened,['editor']);assert.deepEqual(f.sent,[]);
 // A page that gives only one of the two windows shows only its row; one that gives neither has no Tools menu.
 assert.deepEqual(bar({},{tools:['editor']}).toolRows().map(row=>row.textContent),['Basic Petz Editor...']);
 assert.deepEqual(bar({},{tools:['breed']}).toolRows().map(row=>row.textContent),['Breed...']);
 assert.deepEqual(bar({},{tools:[]}).names(),['File','Options','Help']);
});

test('the Editor\'s own keys hide or disable it; the Save keys it depends on disable it; menu.tools covers both rows',()=>{
 const state=config=>browserPetEditorState(createUiAvailability(config));
 assert.deepEqual(state({}),{hidden:false,allowed:true});
 for(const key of browserPetEditorKeys()){
  assert.deepEqual(state({hidden:[key]}),{hidden:true,allowed:false},key);assert.deepEqual(state({disabled:[key]}),{hidden:false,allowed:false},key);
 }
 for(const key of ['menu.file','menu.file.save_petz','toolbar.save_pets','command.61402'])for(const list of ['hidden','disabled']){
  assert.deepEqual(state({[list]:[key]}),{hidden:false,allowed:false},list+' '+key);
  const f=bar({[list]:[key]}),editor=f.toolRows().find(row=>row.dataset.portCommand==='editor');
  assert.equal(editor.disabled,true,key);editor.fire('click');assert.deepEqual(f.opened,[],key);
 }
 assert.deepEqual(bar({hidden:['menu.tools.editor']}).toolRows().map(row=>row.textContent),['Breed...']);
 assert.deepEqual(bar({hidden:['menu.tools.editor']},{tools:['editor']}).names(),['File','Options','Help'],'its only row hidden: no Tools menu');
 assert.deepEqual(bar({hidden:['menu.tools']}).names(),['File','Options','Help']);
 // Breed's earlier Cheat Options keys do not restrict the Editor.
 assert.deepEqual(state({hidden:['menu.options.cheat_options.love'],disabled:['menu.options.cheat_options.make_pregnant']}),{hidden:false,allowed:true});
});

test('the Editor is wired: the page\'s gate and services, the game\'s service, the worker commands and the routes; the page loads no game code for it',()=>{
 const page=source('petz/native-application-page.js'),app=source('petz/browser-native-application.js'),worker=source('petz/browser-native-application-worker.js'),host=source('petz/browser-native-application-host.js');
 assert.match(page,/kind==='editor'\?!browserPetEditorState\(availability\)\.allowed:/);
 assert.match(page,/editor:\{snapshot:\(\)=>application\.petEditor\.snapshot\(\),open:request=>openPetEditor\(request\)\}/);
 assert.match(page,/createBrowserPetEditorSession\(\{application:\(\)=>application,save:\(\)=>savePets\(\),/);
 assert.match(page,/import\('\.\/editor\/pet-editor\.js'\)/,'the editor window loads at its first opening');
 assert.match(app,/editor:\(\)=>onOptionsRequest\('editor'\)/);assert.match(app,/allowed:\(\)=>browserPetEditorState\(cheatPolicy\)\.allowed/);
 assert.match(app,/const penBreeds=\(\)=>assetTrial\?\.active\?penBreedProviders\(breeds,uiConfiguration\.assetOverrides,trialOverrides\):null/);
 assert.match(app,/createBrowserPetEditorTool\(world,\{drive:cheatDrive,penBreeds\}\)/);
 assert.match(app,/const editorEnabled=uiConfiguration\?\.desktopBuild===true&&uiConfiguration\.desktopAssetEditor===true/);
 assert.match(app,/if\(editorEnabled\)\{\s*const \{createDesktopAssetTrial\}=await import\('\.\/browser-asset-trial\.js'\);\s*assetTrial=createDesktopAssetTrial\(/);
 assert.match(app,/tool:editorTool,makeDraft:assetTrial\?\.makeTemplate,pets:\(\)=>assetTrial\?\.active\?\[\]:localFilePets\('list'\)/);
 assert.match(app,/preview:createBrowserPetEditorPreview\(\{breeds,registry,penBreeds,localTexture:name=>\{if\(assetTrial\?\.active\)return null;const path=world\.localTexturePath\?\.\(name\+'\.bmp'\);return path\?fs\.fileBytes\(path\):null;\}\}\)/);
 assert.match(host,/setPaused:value=>command\('assetTrialPaused',value\)/);
 assert.match(worker,/assetTrialPaused:value=>application\.assetTrial\.setPaused\(value\)/);
 assert.match(app,/petEditor:petEditorOptions,/);
 assert.match(worker,/petEditorSnapshot:\(\)=>application\.petEditor\.snapshot\(\)/);assert.match(worker,/petEditorTemplate:value=>application\.petEditor\.template\(value\)/);
 assert.match(worker,/petEditorPreview:value=>application\.petEditor\.preview\(value\)/);
 assert.match(worker,/petEditorAdopt:value=>application\.petEditor\.adopt\(value\)/);assert.match(worker,/petEditorReplace:value=>application\.petEditor\.replace\(value\)/);
 assert.match(worker,/data\.name==='petEditorTemplate'&&value\?\.made\?\.bytes instanceof Uint8Array/,'the template pet\'s bytes are transferred, not turned into JSON');
 assert.match(worker,/data\.name==='petEditorReplace'&&value\?\.replaced\?\.bytes instanceof Uint8Array/,'the bytes Put back answers are transferred, not turned into JSON');
 assert.match(worker,/data\.name==='petEditorPreview'&&Array\.isArray\(value\?\.resources\)/,'the preview\'s resources are transferred, not turned into JSON');
 assert.match(host,/petEditor:\{snapshot:\(\)=>command\('petEditorSnapshot'\),template:value=>command\('petEditorTemplate',value\),preview:value=>command\('petEditorPreview',value\),adopt:value=>command\('petEditorAdopt',value\),replace:value=>command\('petEditorReplace',value\)\}/);
 // The editor window reads the game's resources for its preview through the same service, never from the server, and
 // puts the copy back through the session (Put back into the game).
 assert.match(page,/mount:async\(\{name,bytes,source,download,onBack,onPutBack\}\).*mountPetEditor\(\{document:doc,name,bytes,t,download,onBack,preview:request=>application\.petEditor\.preview\(request\),kind:source,putBack:onPutBack\}\)/);
 assert.match(page,/close:\(\)=>closeGame\(null,\{reset:true\}\),storage:\(\)=>openBrowserNativePetStorage\(\),download:downloadFile,/);
 // The source server answers every file of web/petz and of its editor folder at the address of its own path (web_files
 // in server/shared/server.py).
 for(const name of ['browser-pet-editor-options.js','browser-pet-editor-tool.js','browser-pet-editor-panel.js','browser-pet-editor-session.js','editor/pet-editor.js','editor/pet-editor-markup.js','editor/pet-editor-style.js','editor/visual-editor.js','editor/ball-editor.js','editor/lnz-fields.js','editor/lnz-text.js','editor/pet-editor-refusal.js','editor/view-basis.js','editor/preview-model.js'])
  assert.ok(existsSync(new URL('../../web/petz/'+name,import.meta.url)),name);
 for(const name of ['browser-pet-editor-panel.js','browser-pet-editor-options.js','browser-pet-editor-session.js'])assert.doesNotMatch(source('petz/'+name),/browser-pet-editor-tool\.js'|native-/,name);
 assert.doesNotMatch(source('oddballz/app.js'),/editor:\s*\(\)\s*=>/);
});
