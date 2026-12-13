import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserApplicationMenuPlatform,BROWSER_LOCAL_FILES_COMMAND,BROWSER_IMPORT_FROM,BROWSER_LOCAL_PET_DELETE_KEY,browserLocalFilesKeys,browserSelectSkinzKeys,browserImportFromKeys,browserImportPetKeys} from '../../web/shared/browser-application-menu-platform.js';
import {LOCAL_PET_VERSIONS} from '../../web/petz/browser-local-pet-files.js';
// File > File Manager... (port addition): the row in Select Skinz...'s place, its control keys, and the cases in
// which Select Skinz... itself stays. File > Import From follows the same rule (its Petz folder imports pets).
function target(){const listeners=new Map();return{listeners,addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},fire(type,event={}){for(const fn of [...listeners.get(type)??[]])fn(event);}};}
// fileItems: the File menu's own rows; playerFiles: its port rows. The page applies its separate preload policy.
function fixture({uiConfiguration={},optionsPanels={localFiles:()=>asked.push('local-files')},editorFileMenu=false,asked=[],importFrom=false,fileItems=null,playerFiles=null}={}){
 const doc={...target(),defaultView:target()};
 doc.createElement=tag=>({...target(),tag,ownerDocument:doc,style:{},dataset:{},children:[],disabled:false,offsetLeft:0,setAttribute(){},appendChild(child){child.parentElement=this;this.children.push(child);return child;},remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);},replaceWith(other){const p=this.parentElement;other.parentElement=p;p.children[p.children.indexOf(this)]=other;},contains(node){return node===this||this.children.some(c=>c.contains(node));},querySelector(){return null;},focus(){}});
 const root=doc.createElement('div');root.parentElement={clientHeight:500};
 const menu={},file={},imports={},sent=[],rows=new Map([[menu,[{text:'&File',children:file,flags:0}]],[file,fileItems??[{text:'&Activate Screen Saver Now',id:20001,flags:0},{text:'',id:0,flags:0x800},...(importFrom?[{text:'&Import From',children:imports,flags:0}]:[]),{text:'&Select Skinz...',id:20114,flags:0},{text:'',id:0,flags:0x800},{text:'E&xit',id:20003,flags:0}]],[imports,[{text:'&Dogz 1.0...',id:0x4e44,flags:0},{text:'&Catz 1.0...',id:0x4e45,flags:0},{text:'Petz &II...',id:0x4e46,flags:0},{text:'Petz &3...',id:0x4e47,flags:0}]]]);
 createBrowserApplicationMenuPlatform({menuItems:h=>rows.get(h)},{uiConfiguration,optionsPanels,importPet:()=>asked.push('import-pet'),sendMessage:(...args)=>sent.push(args),playerFiles}).attachMenu(menu,root,{}, {editorFileMenu});
 root.children[0].fire('click');const panel=root.children.find(e=>e.tag==='div');
 return{asked,sent,panel,labels:()=>panel.children.map(c=>c.tag==='hr'?'-':c.textContent),row:()=>panel.children.find(c=>c.dataset.portCommand==='local-files')};
}
test('File Manager... takes the place of Select Skinz... and asks the page for its window',()=>{
 const f=fixture();assert.deepEqual(f.labels(),['File Manager...','-','Activate Screen Saver Now','-','Exit']);
 const row=f.row();assert.deepEqual([row.dataset.uiControl,row.dataset.uiCommand,row.disabled],['menu.file.local_files','61403',false]);
 row.fire('click');assert.deepEqual(f.asked,['local-files']);assert.ok(!f.sent.some(([,message])=>message===0x111),'never a native command');
 assert.deepEqual(browserLocalFilesKeys(),['menu.file','menu.file.local_files','command.61403']);assert.equal(BROWSER_LOCAL_FILES_COMMAND.after,20114);
 assert.deepEqual(browserSelectSkinzKeys(),['menu.file','menu.file.select_skinz','command.20114']);
});
test('where File Manager is hidden, disabled or has no window, Select Skinz... stays so that a skin can be chosen',()=>{
 for(const key of ['menu.file.local_files','command.61403']){const f=fixture({uiConfiguration:{hidden:[key]}});assert.equal(f.row(),undefined,key);assert.deepEqual(f.labels(),['Select Skinz...','-','Activate Screen Saver Now','-','Exit'],key);}
 for(const key of ['menu.file.local_files','command.61403']){const f=fixture({uiConfiguration:{disabled:[key]}});assert.deepEqual(f.labels(),['Select Skinz...','File Manager...','-','Activate Screen Saver Now','-','Exit'],key);assert.equal(f.row().disabled,true);f.row().fire('click');assert.deepEqual(f.asked,[]);}
 for(const optionsPanels of [{},null]){const f=fixture({optionsPanels});assert.equal(f.row(),undefined);assert.deepEqual(f.labels(),['Select Skinz...','-','Activate Screen Saver Now','-','Exit']);}
 assert.equal(fixture({editorFileMenu:true}).row(),undefined);
 // The kept row is the original command: a click sends WM_COMMAND 20114 to the window.
 const f=fixture({uiConfiguration:{hidden:['menu.file.local_files']}}),skinz=f.panel.children.find(c=>c.dataset.uiCommand==='20114');skinz.fire('click');assert.ok(f.sent.some(([,message,id])=>message===0x111&&id===20114));
});
test('with Select Skinz... hidden or disabled by a deployment, File Manager... keeps the place',()=>{
 assert.deepEqual(fixture({uiConfiguration:{hidden:['menu.file.select_skinz']}}).labels(),['File Manager...','-','Activate Screen Saver Now','-','Exit']);
 assert.deepEqual(fixture({uiConfiguration:{disabled:['command.20114']}}).labels(),['File Manager...','-','Activate Screen Saver Now','-','Exit']);
 assert.deepEqual(fixture({uiConfiguration:{hidden:['command.20114','menu.file.activate_screen_saver_now']}}).labels(),['File Manager...','-','Exit']);
 // Both hidden: neither row, and no stray separator.
 assert.deepEqual(fixture({uiConfiguration:{hidden:['menu.file.select_skinz','menu.file.local_files']}}).labels(),['Activate Screen Saver Now','-','Exit']);
});
test('File > Import From is in File Manager: the submenu leaves the File menu wherever File Manager can be opened',()=>{
 assert.deepEqual(fixture({importFrom:true}).labels(),['File Manager...','-','Activate Screen Saver Now','-','Exit']);
 // Where File Manager cannot be opened (hidden, disabled, no window from the page), Import From stays, with its rows.
 for(const uiConfiguration of [{hidden:['menu.file.local_files']},{disabled:['command.61403']}]){const f=fixture({importFrom:true,uiConfiguration});assert.ok(f.labels().includes('Import From'),JSON.stringify(uiConfiguration));
  const submenu=f.panel.children.find(c=>c.textContent==='Import From');submenu.fire('click');const opened=f.panel.children.find(c=>c.tag==='div'&&c.children.some(r=>r.dataset?.uiCommand==='20039'));assert.deepEqual(opened.children.map(c=>c.textContent),['Dogz 1.0...','Catz 1.0...','Petz II...','Petz 3...','Petz 4...','Petz 5...']);}
 for(const optionsPanels of [{},null])assert.ok(fixture({importFrom:true,optionsPanels}).labels().includes('Import From'));
 // The Editor's File menu is another menu: nothing moves there.
 assert.ok(!fixture({importFrom:true,editorFileMenu:true}).labels().includes('File Manager...'));
});
test('an empty File menu can expose File Manager when its caller supplies the window and permits the command',()=>{
 const asked=[],f=fixture({fileItems:[],asked,playerFiles:kind=>asked.push(kind)});
 assert.deepEqual(f.labels(),['File Manager...','-','Save Petz','Backup...','Restore...']);
 f.row().fire('click');assert.deepEqual(asked,['local-files']);
 // Hidden by the deployment, or with no window from the page, it is not there; disabled, it is greyed.
 assert.deepEqual(fixture({fileItems:[],uiConfiguration:{hidden:['menu.file.local_files']},playerFiles:()=>{}}).labels(),['Save Petz','Backup...','Restore...']);
 assert.equal(fixture({fileItems:[],optionsPanels:{},playerFiles:()=>{}}).row(),undefined);
 assert.equal(fixture({fileItems:[],uiConfiguration:{disabled:['command.61403']},playerFiles:()=>{}}).row().disabled,true);
});
test('each game\'s import has the keys of its Import From row, which the Petz folder uses too; its Delete keeps Cheat Options\' key',()=>{
 assert.deepEqual(BROWSER_IMPORT_FROM.rows.map(r=>[r.version,r.id,r.text]),[['dogz1',0x4e44,'Dogz 1.0...'],['catz1',0x4e45,'Catz 1.0...'],['petz2',0x4e46,'Petz II...'],['petz3',0x4e47,'Petz 3...'],['petz4',61101,'Petz 4...'],['petz5',61100,'Petz 5...']]);
 assert.deepEqual(Object.fromEntries(LOCAL_PET_VERSIONS.map(v=>[v,browserImportFromKeys(v)])),{petz5:['menu.file.import_from.petz_5','command.61100','toolbar.import_pet'],petz4:['menu.file.import_from.petz_4','command.61101'],petz3:['menu.file.import_from.petz_3','command.20039'],petz2:['menu.file.import_from.petz_ii','command.20038'],catz1:['menu.file.import_from.catz_1_0','command.20037'],dogz1:['menu.file.import_from.dogz_1_0','command.20036']});
 assert.deepEqual(browserImportFromKeys('petz5'),browserImportPetKeys());assert.deepEqual(browserImportFromKeys('petz6'),[]);
 assert.equal(BROWSER_LOCAL_PET_DELETE_KEY,'menu.options.cheat_options.delete_pet');
});
