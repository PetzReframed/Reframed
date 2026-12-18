import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {createFileManagerFolders} from '../../web/shared/browser-file-manager-folders.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';

const draft={id:'draft-1',name:'Hat.clo',kind:'clothes',size:512,target:'Petz 5',installed:false};
const installed={...draft,id:'installed-1',size:undefined,target:'Reframed',installed:true};

function fixture(editor,storage=null){
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container),errors=[];
 const game={pets:[],failed:[],folders:[],mounted:[]},rows=[];
 const panel=createBrowserLocalFilesPanel({
  container,editor,storage,onError:error=>errors.push(error),
  game:()=>({snapshot:async()=>game}),openStore:async()=>({list:async()=>rows,close(){}}),
 });
 return {panel,view,errors,game,rows};
}

test('File Manager exposes the Editor folder only with a desktop editor',async()=>{
 const {panel,view}=fixture();
 await panel.open({folder:'editor'});
 assert.equal(view.folder('editor'),null);
 assert.equal(view.button('Open in Editor'),null);
 assert.equal(view.button('Upload...').hidden,false);
 panel.close();
});

test('Editor files open by toolbar, context menu, Enter or double click, and only drafts can be deleted',async()=>{
 const opened=[],removed=[];
 let entries=[draft,installed],received;
 const {panel,view,game,rows}=fixture({
  allowed:()=>true,list:async input=>{received=input;return entries;},
  open:async entry=>opened.push(entry),remove:async entry=>{removed.push(entry);entries=entries.filter(other=>other!==entry);},
 });
 await panel.open();
 assert.deepEqual(received,{game,rows});
 view.folder('editor').click();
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
 view.folder('petz').click();
 assert.equal(view.button('Upload...').disabled,false);
 assert.equal(view.button('Upload Folder...').disabled,false);
 assert.equal(view.one('[data-local-files-drop]').style.visibility,'visible');
 assert.equal(open.style.visibility,'hidden');assert.equal(open.disabled,true);
 panel.close();
});

test('Editor subfolders distinguish revisions by ID and keep files visible while the game is stopped',async()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const category=createFileManagerFolders({storage,game:'petz'}).category('editor');
 const folder=category.create('','Revisions'),second={...draft,id:'draft-2',target:'Petz 4'};
 category.assign(second.id,folder);
 const {panel,view}=fixture({allowed:()=>false,list:async()=>[draft,second]},storage);
 await panel.open({folder:'editor'});
 assert.deepEqual(view.names(),['Revisions',draft.name]);
 assert.equal(view.cells(draft.name).status,'Saved draft (Petz 5)');
 view.row('Revisions').click();view.row('Revisions').click();
 assert.equal(view.cells(draft.name).status,'Saved draft (Petz 4)');
 view.row(draft.name).click();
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
 view.folder('editor').click();assert.match(view.usage(),/could not be listed/);
 available=true;view.one('[data-file-nav=refresh]').click();await localFilesIdle(view);
 view.row(draft.name).click();view.button('Open in Editor').click();await localFilesIdle(view);
 assert.match(view.status().textContent,/could not open Hat\.clo/);
 view.folder('petz').click();assert.equal(view.button('Upload...').disabled,false);
 panel.close();
});
