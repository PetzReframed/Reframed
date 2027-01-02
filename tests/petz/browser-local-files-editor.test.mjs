import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {LOCAL_FILE_FOLDERS} from '../../web/petz/browser-local-files-types.js';
import {createFileManagerFolders} from '../../web/shared/browser-file-manager-folders.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';

const draft={id:'draft-1',name:'Hat.clo',kind:'clothes',size:512,target:'Petz 5',installed:false};
const installed={...draft,id:'installed-1',size:undefined,target:'Reframed',installed:true};

function fixture(editor,storage=null){
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container),errors=[];
 const game={pets:[],failed:[],folders:[],mounted:[]},rows=[];
 const panel=createBrowserLocalFilesPanel({
  container,bin:createRecycleBin('files',memoryIndexedDB()),editor:editor&&{read:async entry=>entry,...editor},storage,onError:error=>errors.push(error),
  game:()=>({snapshot:async()=>game}),openStore:async()=>({list:async()=>rows,close(){}}),
 });
 return {panel,view,errors,game,rows};
}

function openEditorFolder(view,folder){
 view.folder(folder).click();
 view.row('Editor').click();view.row('Editor').click();
}

test('File Manager exposes the Editor folder only with a desktop editor',async()=>{
 const {panel,view}=fixture();
 await panel.open({folder:'editor'});
 assert.equal(view.folder('editor'),null);
 assert.ok(!view.names().includes('Editor'));
 assert.equal(view.button('Open in Editor'),null);
 assert.equal(view.button('Upload...').hidden,false);
 panel.close();
});

test('Editor files open by toolbar, context menu, Enter or double click, and only drafts can be deleted',async()=>{
 const opened=[],removed=[],saved=[];
 let entries=[draft,installed],received;
 const {panel,view,game,rows}=fixture({
  save:async entry=>{saved.push(entry);entries.push(entry);},allowed:()=>true,list:async input=>{received=input;return entries;},
  open:async entry=>opened.push(entry),remove:async entry=>{removed.push(entry);entries=entries.filter(other=>other!==entry);},
 });
 await panel.open();
 assert.deepEqual(received,{game,rows});
 openEditorFolder(view,'clothes');
 const row=status=>view.rows().find(node=>node.dataset.status===status);
 assert.deepEqual(view.names(),[draft.name,installed.name]);
 assert.equal(row('savedDraft').querySelector('[data-column=status]').textContent,'Saved draft (Petz 5)');
 assert.equal(row('installed').querySelector('[data-column=status]').textContent,'Installed (Reframed)');
 assert.equal(view.button('Upload...').disabled,true);
 assert.equal(view.button('Upload Folder...').disabled,true);
 assert.equal(view.one('[data-local-files-drop]').style.visibility,'hidden');
 const open=view.button('Open in Editor');
 assert.equal(open.disabled,true);
 row('savedDraft').click();assert.equal(open.disabled,false);
 assert.equal(view.button('Rename').disabled,true);
 open.click();await localFilesIdle(view);
 row('installed').fire('contextmenu');
 const actions=view.all('[role=menuitem]');
 assert.ok(!actions.some(item=>item.textContent==='Delete'));
 actions.find(item=>item.textContent==='Open in Editor').click();await localFilesIdle(view);
 assert.equal(view.button('Delete').disabled,true);
 row('installed').fire('keydown',{key:'Delete'});assert.equal(view.question(),null);
 row('installed').fire('keydown',{key:'Enter'});await localFilesIdle(view);
 row('savedDraft').click();row('savedDraft').fire('click',{detail:2});await localFilesIdle(view);
 assert.deepEqual(opened,[draft,installed,installed,draft]);
 view.button('Delete').click();
 assert.match(view.question().text,/saved draft/);
 view.question().buttons[1].click();assert.deepEqual(removed,[]);
 view.button('Delete').click();view.question().buttons[0].click();await localFilesIdle(view);
 assert.deepEqual(removed,[draft]);assert.deepEqual(view.names(),[installed.name]);
 assert.equal(view.cells(installed.name).status,'Installed (Reframed)');
 assert.equal(view.cells(installed.name).size,'');
 view.folder('recycle').click();
 assert.deepEqual(view.names(),[draft.name]);
 assert.equal(view.button('Restore').disabled,true);
 view.row(draft.name).click();
 assert.equal(view.button('Delete').disabled,true);
 assert.equal(view.button('Upload...').disabled,true);
 view.button('Restore').click();await localFilesIdle(view);
 assert.deepEqual(saved,[draft]);
 assert.deepEqual(view.names(),[]);
 view.folder('petz').click();
 assert.equal(view.button('Upload...').disabled,false);
 assert.equal(view.button('Upload Folder...').disabled,false);
 assert.equal(view.one('[data-local-files-drop]').style.visibility,'visible');
 assert.equal(open.style.visibility,'hidden');assert.equal(open.disabled,true);
 panel.close();
});

test('Category links show the same Editor drafts and installations without changing their folders',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const tree=createFileManagerFolders({storage,game:'petz'}),category=tree.category('editor');
 category.assign(draft.id,category.create('','Revisions'));
 tree.category('clothes').create('','Editor');
 const toy={...draft,id:'draft-2',kind:'toy',name:'Ball.toy'},opened=[];
 let entries=[draft,installed,toy];
 const {panel,view,errors}=fixture({
  allowed:()=>true,list:async()=>entries,open:async item=>opened.push(item),
  remove:async item=>{entries=entries.filter(other=>other!==item);},
 },storage);
 await panel.open({folder:'clothes'});
 const nav=id=>view.one('[data-file-nav='+id+']').click(),crumbs=()=>view.all('[data-file-crumb]').map(item=>item.textContent);
 assert.deepEqual(view.names(),['Editor (Clothes)','Editor']);
 view.row('Editor (Clothes)').click();
 assert.equal(view.button('Delete').disabled,true);
 view.row('Editor (Clothes)').fire('keydown',{key:'Enter'});
 assert.deepEqual(crumbs(),['My Files','Clothes','Editor']);
 assert.deepEqual(view.names(),[draft.name,installed.name]);
 assert.equal(view.button('Upload...').disabled,true);
 assert.equal(view.one('[data-file-nav=newFolder]').disabled,true);
 const row=status=>view.rows().find(node=>node.dataset.status===status);
 row('installed').click();
 assert.equal(view.button('Delete').disabled,true);
 assert.equal(view.one('[data-file-nav=moveTo]').disabled,true);
 view.button('Open in Editor').click();await localFilesIdle(view);
 nav('up');assert.ok(view.row('Editor (Clothes)'));
 nav('back');assert.equal(crumbs().at(-1),'Editor');
 nav('forward');assert.equal(crumbs().at(-1),'Clothes');
 view.folder('toyz').click();view.row('Editor').click();view.row('Editor').click();
 assert.deepEqual(view.names(),[toy.name]);
 nav('refresh');await localFilesIdle(view);
 view.row(toy.name).click();view.row(toy.name).click();await localFilesIdle(view);
 assert.deepEqual(opened,[installed,toy]);
 view.button('Delete').click();assert.match(view.question().text,/saved draft/);
 view.question().buttons[0].click();await localFilesIdle(view);
 assert.deepEqual(view.names(),[]);
 assert.equal(category.folder(draft.id),category.list()[0].id);
 panel.close();
 await panel.open({folder:'editor',subfolder:'link/clothes'});
 assert.deepEqual(view.names(),[draft.name,installed.name]);
 assert.deepEqual(crumbs(),['My Files','Clothes','Editor']);
 assert.deepEqual(errors,[]);
 panel.close();
});

test('Only matching desktop categories offer an Editor link, even before a first draft',async()=>{
 const {panel,view}=fixture({allowed:()=>true,list:async()=>[]});
 await panel.open({folder:'editor'});
 assert.ok(!view.folder('editor'));
 view.one('[data-file-home]').click();
 assert.ok(!view.one('[data-file-shortcut=editor]'));
 for(const {id,accepts,editorKind,parent} of LOCAL_FILE_FOLDERS){
  if(parent&&!view.folder(id))view.folder(parent).click();
  view.folder(id).click();
  assert.equal(view.names().includes('Editor'),Boolean(accepts||editorKind),id);
 }
 panel.close();
});

test('Petz keeps a personal Returned folder separate from returned pets and editor drafts',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const category=createFileManagerFolders({storage,game:'petz'}).category('petz');
 const personal=category.create('','Returned');
 const {panel,view}=fixture({allowed:()=>true,list:async()=>[]},storage);
 await panel.open();
 assert.deepEqual(view.names(),['Editor','Returned','Returned (Petz)','Runaway']);
 view.row('Returned').click();
 assert.equal(view.row('Returned').dataset.fileDirectory,personal);
 assert.equal(view.button('Rename').disabled,false);
 view.row('Returned (Petz)').click();
 assert.equal(view.button('Rename').disabled,true);
 view.row('Returned (Petz)').click();
 assert.deepEqual(view.all('[data-file-crumb]').map(el=>el.textContent),['My Files','Petz','Returned']);
 assert.equal(category.list()[0].name,'Returned');
 panel.close();
});

test('Breeds opens the five species and preserves the category under Editor and Back',async()=>{
 const cat={...draft,id:'draft-2',kind:'cat',name:'Spotted.cat'},dog={...installed,kind:'dog',name:'Spotted.dog',key:'dogz\\spotted.dog'};
 const pig={...installed,id:'appearance:Dogz/Pig.dog',kind:'pig',name:'Pig.pig'};
 const opened=[];
 const {panel,view,errors,rows}=fixture({allowed:()=>true,list:async()=>[cat,dog,pig,draft],open:async entry=>opened.push(entry)});
 rows.push({folder:'dogz',name:dog.name,key:dog.key,id:'dog-file',size:512});
 function counts(){
  assert.equal(view.folder('breeds').textContent,'Breeds (3)');
  assert.equal(view.folder('catz').textContent,'Catz (1)');
  assert.equal(view.folder('dogz').textContent,'Dogz (1)');
  assert.equal(view.folder('pigz').textContent,'Pigz (1)');
  assert.equal(view.folder('clothes').textContent,'Clothes');
 }
 const nav=id=>view.one('[data-file-nav='+id+']').click(),crumbs=()=>view.all('[data-file-crumb]').map(el=>el.textContent);
 await panel.open();
 assert.equal(view.folder('catz'),null);
 view.one('[data-file-home]').click();
 assert.equal(view.one('[data-file-shortcut=dogz]'),null);
 view.one('[data-file-shortcut=breeds]').click();
 counts();
 assert.deepEqual(view.names(),['Catz','Dogz','Pigz','Bunnyz','Horsez']);
 assert.equal(view.one('[data-file-nav=newFolder]').disabled,true);
 view.row('Catz').click();
 assert.equal(view.button('Delete').disabled,true);
 view.row('Catz').fire('keydown',{key:'Enter'});
 assert.deepEqual(crumbs(),['My Files','Breeds','Catz']);
 openEditorFolder(view,'catz');
 assert.deepEqual(view.names(),[cat.name]);
 assert.deepEqual(crumbs(),['My Files','Breeds','Catz','Editor']);
 nav('up');nav('up');
 assert.deepEqual(crumbs(),['My Files','Breeds']);
 nav('back');
 assert.deepEqual(crumbs(),['My Files','Breeds','Catz']);
 view.folder('dogz').click();
 assert.deepEqual(crumbs(),['My Files','Breeds','Dogz']);
 panel.close();
 await panel.open({folder:'editor',subfolder:'link/catz'});
 counts();
 assert.deepEqual(crumbs(),['My Files','Breeds','Catz','Editor']);
 assert.deepEqual(view.names(),[cat.name]);
 view.row(cat.name).click();view.button('Open in Editor').click();await localFilesIdle(view);
 assert.deepEqual(opened,[cat]);
 assert.deepEqual(errors,[]);
 panel.close();
});

test('Wallpapers lists the built-in files even without an editor',async()=>{
 const {panel,view,game}=fixture();
 game.folders.push({id:'wallpapers',originals:[{name:'Plain.bmp',size:2048}]});
 await panel.open({folder:'wallpapers'});
 assert.deepEqual(view.names(),['Base Game']);
 view.openBase();
 assert.equal(view.cells('Plain.bmp').type,'Wallpaper');
 view.row('Plain.bmp').click();
 assert.equal(view.button('Delete').disabled,true);
 assert.equal(view.button('Upload...').disabled,true);
 panel.close();
});

test('Petz 4 wallpaper drafts have their own Wallpapers folder',async()=>{
 const wallpaper={...draft,kind:'wallpaper',name:'Wallpaper.bmp',target:'Petz 4'};
 const {panel,view}=fixture({allowed:()=>true,list:async()=>[draft,wallpaper]});
 await panel.open();
 openEditorFolder(view,'area');
 assert.deepEqual(view.names(),[]);
 openEditorFolder(view,'wallpapers');
 assert.deepEqual(view.all('[data-file-crumb]').map(el=>el.textContent),['My Files','Wallpapers','Editor']);
 assert.deepEqual(view.names(),[wallpaper.name]);
 panel.close();
});

test('Editor links distinguish revisions by ID and keep files visible while the game is stopped',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const category=createFileManagerFolders({storage,game:'petz'}).category('editor');
 const folder=category.create('','Revisions'),second={...draft,id:'draft-2',target:'Petz 4'};
 category.assign(second.id,folder);
 const {panel,view}=fixture({allowed:()=>false,list:async()=>[draft,second]},storage);
 await panel.open();
 openEditorFolder(view,'clothes');
 assert.deepEqual(view.names(),[draft.name,second.name]);
 const rows=view.rows();
 assert.deepEqual(rows.map(row=>row.querySelector('[data-column=status]').textContent),['Saved draft (Petz 5)','Saved draft (Petz 4)']);
 rows[1].click();
 assert.equal(view.button('Open in Editor').disabled,true);
 assert.match(view.usage(),/Start the game/);
 panel.close();
});

test('Unavailable Editor storage leaves the game folders usable and retries on refresh',async()=>{
 const failure=new Error('Unavailable');let available=false;
 const {panel,view,errors}=fixture({
  allowed:()=>true,list:async()=>{if(!available)throw failure;return [draft];},
  open:async()=>{throw failure;},
 });
 await panel.open();
 assert.deepEqual(errors,[failure]);assert.equal(view.button('Upload...').disabled,false);
 openEditorFolder(view,'clothes');assert.match(view.usage(),/could not be listed/);
 available=true;view.one('[data-file-nav=refresh]').click();await localFilesIdle(view);
 view.row(draft.name).click();view.button('Open in Editor').click();await localFilesIdle(view);
 assert.match(view.status().textContent,/could not open Hat\.clo/);
 view.folder('petz').click();assert.equal(view.button('Upload...').disabled,false);
 panel.close();
});
