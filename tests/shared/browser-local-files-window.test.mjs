// The shared File Manager (web/shared/browser-local-files-window.js) with a synthetic game and
// three folders of plain rows and a store that is a Map. What is checked is the window's own part: its lists, buttons,
// questions, keys and lines, and what it asks of a game. Petz 5's use of it is checked in a browser
// (tests/petz/check_browser_local_files.py); Oddballz's in tests/oddballz/oddballz-local-files-window.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalFilesWindow,LOCAL_FILES_AT_ONCE,LOCAL_FILES_RESULTS_KEPT,localFilesSize} from '../../web/shared/browser-local-files-window.js';
import {createFileManagerFolders} from '../../web/shared/browser-file-manager-folders.js';
import {LocalFileError} from '../../web/shared/browser-local-files-core.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle,shownText} from './local-files-window-dom.mjs';

// Texts are their keys, with the values they were given: the tests read which sentence the window chose.
const t=(key,values)=>values?key+' '+JSON.stringify(values):key;
const FOLDERS=[{id:'notes',accepts:'note'},{id:'other',accepts:'note'},{id:'fixed',unsupported:'fixed'}];
const keyOf=(folder,name)=>folder+'\\'+name.toLowerCase();
const row=(folder,name,size,extra={})=>({key:keyOf(folder,name),folder,name,size,...extra});
const file=(name,bytes=5)=>new File([new Uint8Array(bytes)],name);
// hooks(api, files, calls): the game's own hooks over the plain ones; options: createLocalFilesWindow's.
function game({rows=[],hooks=()=>({}),options={}}={}){
 const {doc,add}=localFilesDocument(),container=add('area'),calls=[],downloads=[],files=new Map(rows.map(r=>[r.key,r]));
 const store={list:async()=>[...files.values()],close(){calls.push('close');}};
 let api=null;
 const session=given=>{api=given;const {p}=given;return{
  entries:folder=>p.rows.filter(r=>r.folder===folder).map(r=>({id:'own:'+r.key,key:r.locked?null:r.key,name:r.name,size:r.size,status:r.status??'own',waiting:false,current:false,off:r.off===true,failed:null})),
  refresh:async()=>{calls.push('refresh');p.rows=await p.store.list();},
  texts:entry=>[entry.name,'Note',entry.size?given.size(entry.size):'',entry.status],
  count:folder=>p.rows.filter(r=>r.folder===folder.id&&!r.locked).length,
  usage:()=>'usage '+p.rows.length,
  ...hooks(given,files,calls)};};
 const panel=createLocalFilesWindow({container,folders:FOLDERS,bounds:{fileBytes:1000,nameLength:20},openStore:async()=>store,download:given=>downloads.push(given),
  reload:false,refusal:error=>'refused:'+(error?.code??error?.message),session,i18n:{t,list:names=>names.join(', ')},onError:reason=>calls.push(['error',reason]),...options});
 return{doc,container,panel,view:localFilesWindowView(container),files,calls,downloads,api:()=>api};
}
const key=(element,name,fields={})=>element.fire('keydown',{key:name,...fields});
const ROWS=()=>[row('notes','b.txt',2048),row('notes','A.txt',10,{locked:true}),row('other','c.txt',5)];

test('the window lists the folders and the chosen folder’s rows, and offers only what a row can take',async()=>{
 const g=game({rows:ROWS()}),v=g.view;
 assert.equal(g.panel.isOpen,false);await g.panel.open();assert.equal(g.panel.isOpen,true);
 // The layer and the frame are those of the other port panels.
 assert.equal(v.overlay().dataset.browserOptions,'local-files');assert.equal(v.overlay().style.zIndex,'10000');
 assert.deepEqual([v.dialog().getAttribute('role'),v.dialog().getAttribute('aria-label'),v.dialog().style.width,v.dialog().dataset.portPanel],['dialog','localFiles.title','760px','true']);
 assert.deepEqual(v.all('[data-local-files-folder]').map(node=>[node.dataset.localFilesFolder,node.textContent,node.getAttribute('aria-selected')]),
  [['notes','localFiles.folder.notes (1)','true'],['other','localFiles.folder.other (1)','false'],['fixed','localFiles.folder.fixed','false']]);
 assert.deepEqual(v.one('[data-local-files-header]').children.map(cell=>[cell.dataset.column,cell.textContent]),
  [['check',''],['name','localFiles.column.name'],['type','localFiles.column.type'],['size','localFiles.column.size'],['status','localFiles.column.status']]);
 assert.deepEqual(v.names(),['b.txt','A.txt']);
 assert.deepEqual(v.cells('b.txt'),{check:'',name:'b.txt',type:'Note',size:'localFiles.size.kb {"size":2}',status:'own'});
 assert.deepEqual([v.row('A.txt').dataset.status,v.row('A.txt').dataset.waiting,v.row('A.txt').dataset.off,v.row('A.txt').title],['own','false','false','A.txt']);
 assert.equal(v.usage(),'usage 3');
 // A folder that takes files says what works; one that does not has its own sentence.
 assert.ok(v.note().startsWith('localFiles.note.notes'));assert.ok(v.note().includes('localFiles.works.notes'));
 v.folder('fixed').click();assert.equal(v.note(),'localFiles.unsupported.fixed');assert.equal(shownText(v.one('[data-local-files-list]')).includes('localFiles.empty'),true);
 v.folder('notes').click();
 // Nothing chosen: only Upload... can be pressed. A row with a file: everything. A row without one: Upload... again.
 const pressable=()=>['upload','download','rename','delete'].map(name=>!v.button('localFiles.action.'+name).disabled);
 assert.deepEqual(pressable(),[true,false,false,false]);
 v.row('b.txt').click();assert.equal(v.row('b.txt').getAttribute('aria-selected'),'true');assert.deepEqual(pressable(),[true,true,true,true]);
 v.row('A.txt').click();assert.deepEqual(pressable(),[true,false,false,false]);
 // Close and Help remain available without Reload game.
 assert.equal(v.one('[data-local-files-reload]'),null);assert.ok(v.button('dialog.close'));assert.ok(v.button('dialog.help'));
 v.one('[aria-label="dialog.closeWindow"]').click();assert.equal(g.panel.isOpen,false);assert.equal(v.overlay(),null);assert.ok(g.calls.includes('close'));
});

test('compact File Manager closes the other drawer and returns to files after a folder choice or command',async()=>{
 const g=game({rows:ROWS()}),v=g.view;await g.panel.open();
 const folders=v.one('[data-file-toggle=folders]'),actions=v.one('[data-file-toggle=actions]');
 const expanded=()=>[folders,actions].map(b=>b.getAttribute('aria-expanded'));
 assert.deepEqual(expanded(),['false','false']);
 actions.click();assert.deepEqual(expanded(),['false','true']);
 folders.click();assert.deepEqual(expanded(),['true','false']);
 v.folder('other').click();assert.deepEqual(expanded(),['false','false']);
 v.row('c.txt').click();actions.click();v.button('localFiles.action.rename').click();
 assert.ok(v.renameBox());assert.deepEqual(expanded(),['false','false']);g.panel.close();
});

test('a game’s own control stands at the toolbar’s right end, opposite the four buttons; without one the toolbar has only them',async()=>{
 const plain=game({rows:ROWS()});await plain.panel.open();
 assert.deepEqual(plain.view.one('[data-local-files-toolbar]').children.map(node=>node.tagName),['BUTTON','BUTTON','BUTTON','BUTTON','INPUT']);assert.equal(plain.view.all('select').length,0);
 let made=null;const g=game({rows:ROWS(),options:{tool:doc=>{made=doc.createElement('label');made.append(doc.createElement('select'));return made;}}});await g.panel.open();
 const toolbar=g.view.one('[data-local-files-toolbar]');
 assert.deepEqual(toolbar.children.map(node=>node.tagName),['BUTTON','BUTTON','BUTTON','BUTTON','INPUT','LABEL']);assert.equal(toolbar.children.at(-1),made);assert.equal(made.style.marginLeft,'auto');
 assert.deepEqual(toolbar.children.slice(0,4).map(node=>node.textContent),['localFiles.action.upload','localFiles.action.download','localFiles.action.rename','localFiles.action.delete']);
});

test('a game’s own control for the first line stands at that line’s right end, beside its text; without one the line is the text alone',async()=>{
 const plain=game({rows:ROWS()});await plain.panel.open();assert.equal(plain.view.one('[data-local-files-top]'),null);
 let made=null;const g=game({rows:ROWS(),options:{topTool:doc=>{made=doc.createElement('label');made.append(doc.createElement('select'));return made;}}});await g.panel.open();
 const line=g.view.one('[data-local-files-top]'),toolbar=g.view.one('[data-local-files-toolbar]');
 assert.deepEqual([line.children.length,line.children.at(-1)===made,made.style.marginLeft],[2,true,'auto']);assert.ok(shownText(line.children[0]).includes('localFiles.intro'));
 assert.deepEqual(toolbar.children.map(node=>node.tagName),['BUTTON','BUTTON','BUTTON','BUTTON','INPUT'],'the toolbar keeps only its own');
});

test('a game’s own summary stands right below the usage line and above the footer, one for each window opened; without one there is none',async()=>{
 let made=0;const g=game({rows:ROWS(),options:{reload:true,restart:async()=>{},summary:doc=>{made++;const own=doc.createElement('div');own.textContent='summary '+made;return own;}}});
 await g.panel.open();
 const own=g.view.one('[data-local-files-summary]'),body=own.parentElement.children,usage=g.view.one('[data-local-files-usage]');
 assert.equal(own.textContent,'summary 1');assert.equal(body.indexOf(own),body.indexOf(usage)+1);assert.equal(body.at(-1),own);assert.ok(g.view.dialog().children.at(-1).querySelector('[data-local-files-reload]'),'the footer stays visible outside the scrolling body');
 await g.panel.open();assert.equal(made,2);assert.equal(g.view.one('[data-local-files-summary]').textContent,'summary 2');
 const plain=game({rows:ROWS()});await plain.panel.open();assert.equal(plain.view.one('[data-local-files-summary]'),null);
});

test('a size is said in KB below 1 MiB, in MB below 1 GiB and in GB from there',()=>{
 const said=(key,values)=>key+' '+values.size;
 assert.deepEqual([0,1,1024,1536,1048575,1048576,1073741823,1073741824,120*1073741824].map(n=>localFilesSize(said,n)),
  ['localFiles.size.kb 0','localFiles.size.kb 1','localFiles.size.kb 1','localFiles.size.kb 2','localFiles.size.kb 1024','localFiles.size.mb 1.0','localFiles.size.mb 1024.0','localFiles.size.gb 1.0','localFiles.size.gb 120.0']);
});

test('a folder’s actions are the game’s to withhold, and no download is offered without a way to give one',async()=>{
 const g=game({rows:ROWS(),hooks:()=>({downloads:folder=>folder!=='other',renames:()=>false,deletes:folder=>folder==='other'})}),v=g.view;
 await g.panel.open();
 const pressable=()=>['download','rename','delete'].map(name=>!v.button('localFiles.action.'+name).disabled);
 v.row('b.txt').click();assert.deepEqual(pressable(),[true,false,false]);
 v.folder('other').click();v.row('c.txt').click();assert.deepEqual(pressable(),[false,false,true]);
 // F2 does nothing where the folder has no rename; Enter nothing where it has no download.
 v.row('c.txt').focus();key(g.doc.activeElement,'F2');assert.equal(v.renameBox(),null);
 key(g.doc.activeElement,'Enter');await localFilesIdle(v);assert.deepEqual(g.downloads,[]);
 g.panel.close();
 const bare=game({rows:ROWS(),options:{download:null}});await bare.panel.open();
 bare.view.row('b.txt').click();assert.equal(bare.view.button('localFiles.action.download').disabled,true);
});

test('Reload game is the game’s restart with the place the window shows, and says why it cannot be pressed',async()=>{
 const places=[],g=game({rows:ROWS(),options:{reload:true,restart:async place=>{places.push(place);}}}),v=g.view;
 await g.panel.open();
 const reload=v.one('[data-local-files-reload]'),reason=v.one('[data-local-files-reload-reason]');
 assert.equal(reload.textContent,'localFiles.action.reload');assert.equal(reload.disabled,false);assert.equal(reason.textContent,'');
 v.row('b.txt').click();v.one('[data-local-files-list]').scrollTop=12;
 v.one('[data-local-files-reload]').click();await localFilesIdle(v);
 assert.deepEqual(places,[{folder:'notes',chosen:'own:'+keyOf('notes','b.txt'),list:12,folders:0,results:[]}]);
 g.panel.close();
 const none=game({rows:ROWS(),options:{reload:true}});await none.panel.open();
 assert.equal(none.view.one('[data-local-files-reload]').disabled,true);assert.equal(none.view.one('[data-local-files-reload-reason]').textContent,'localFiles.reload.unavailable');
 none.panel.close();
 const stopped=game({rows:ROWS(),options:{reload:true,restart:async()=>{},running:()=>false}});await stopped.panel.open();
 assert.equal(stopped.view.one('[data-local-files-reload-reason]').textContent,'localFiles.reload.notRunning');
});

// A game that stores a note under its name, asks before it takes the place of another, and refuses "bad" files.
const adding=(api,files,calls)=>{
 const {p}=api,put=(name,bytes,kind)=>{files.set(keyOf('notes',name),row('notes',name,bytes.length));api.result(kind,name,kind+' '+name,{folder:'notes',ready:true});p.folder='notes';p.chosen='own:'+keyOf('notes',name);};
 return{addBegin:()=>calls.push('begin'),addEnd:async()=>{calls.push('end');},
  async addFile(given,bytes,conflicts){
   calls.push(['file',given.name,bytes.length]);
   if(given.name.startsWith('bad'))throw new LocalFileError('bad-kind');
   if(files.has(keyOf('notes',given.name))){conflicts.push({found:{name:given.name,bytes},key:keyOf('notes',given.name),mine:true,game:false});return;}
   put(given.name,bytes,'added');
  },
  async keep(found,replace){calls.push(['keep',found.name,replace]);if(found.name==='b.txt'&&files.get(keyOf('notes','b.txt')).size===7)throw new LocalFileError('kept-twice');put(found.name,found.bytes,'replaced');}};
};

test('Upload... hands each file to the game, lists what happened, and asks once about files that take another’s place',async()=>{
 const g=game({rows:ROWS(),hooks:adding}),v=g.view;
 await g.panel.open();v.folder('other').click();
 v.upload([file('new.txt',5),file('big.txt',2000),file('bad.bin',3),file('b.txt',7)]);await localFilesIdle(v);
 assert.deepEqual(g.calls.filter(call=>call==='begin'||call==='end'||Array.isArray(call)),['begin',['file','new.txt',5],['file','bad.bin',3],['file','b.txt',7],'end']);
 assert.deepEqual(v.results(),[{kind:'added',name:'new.txt',code:null,text:'added new.txt'},
  {kind:'refused',name:'big.txt',code:'too-large',text:'localFiles.result.refused {"name":"big.txt","reason":"refused:too-large"}'},
  {kind:'refused',name:'bad.bin',code:'bad-kind',text:'localFiles.result.refused {"name":"bad.bin","reason":"refused:bad-kind"}'}]);
 // The game put the window on the added file's folder and row.
 assert.equal(v.folder('notes').getAttribute('aria-selected'),'true');assert.equal(v.row('new.txt').getAttribute('aria-selected'),'true');
 // The file that would replace another waits for the answer; Skip leaves everything as it was.
 let asked=v.question();assert.equal(asked.kind,'replace');assert.equal(asked.text,'localFiles.confirm.replaceOwn {"names":"b.txt"}');
 assert.deepEqual(asked.buttons.map(button=>button.textContent),['localFiles.action.replace','localFiles.action.skip']);assert.equal(g.doc.activeElement,asked.buttons[0]);
 asked.buttons[1].click();await localFilesIdle(v);
 assert.equal(v.question(),null);assert.equal(g.files.get(keyOf('notes','b.txt')).size,2048);
 assert.deepEqual(v.results().at(-1),{kind:'skipped',name:'b.txt',code:'skipped',text:'localFiles.result.skipped {"name":"b.txt"}'});
 // Replace: the game keeps it; a refusal of the kept file is a line too.
 v.upload([file('b.txt',7)]);await localFilesIdle(v);v.question().buttons[0].click();await localFilesIdle(v);
 assert.deepEqual(g.calls.at(-2),['keep','b.txt',true]);assert.equal(g.files.get(keyOf('notes','b.txt')).size,7);assert.deepEqual(v.results().map(line=>line.kind),['replaced']);
 v.upload([file('b.txt',9)]);await localFilesIdle(v);v.question().buttons[0].click();await localFilesIdle(v);
 assert.deepEqual(v.results().at(-1),{kind:'refused',name:'b.txt',code:'kept-twice',text:'localFiles.result.refused {"name":"b.txt","reason":"refused:kept-twice"}'});
 // Only so many files are taken in one go, and the window says so.
 const taken=g.calls.filter(Array.isArray).length;
 v.upload(Array.from({length:LOCAL_FILES_AT_ONCE+1},(_,index)=>file('n'+index+'.txt',1)));await localFilesIdle(v);
 assert.equal(g.calls.filter(Array.isArray).length-taken,LOCAL_FILES_AT_ONCE);
 assert.deepEqual(v.results().at(-1),{kind:'refused',name:'',code:'too-many',text:'localFiles.result.tooMany {"count":'+LOCAL_FILES_AT_ONCE+'}'});
});

test('files dropped on the window are added; a drag that carries no file is not the window’s',async()=>{
 const g=game({rows:[],hooks:adding}),v=g.view;
 await g.panel.open();
 const drop=v.one('[data-local-files-drop]');
 assert.equal(v.dialog().fire('dragenter',{dataTransfer:{types:['text/plain']}}).defaultPrevented,false);
 assert.equal(v.dialog().fire('dragenter',{dataTransfer:{types:['Files']}}).defaultPrevented,true);assert.equal(drop.style.background,'#ffffe1');
 const over=v.dialog().fire('dragover',{dataTransfer:{types:['Files'],dropEffect:''}});assert.equal(over.dataTransfer.dropEffect,'copy');
 v.dialog().fire('drop',{dataTransfer:{types:['Files'],files:[file('dropped.txt',4)]}});assert.equal(drop.style.background,'');
 await localFilesIdle(v);assert.deepEqual(v.names(),['dropped.txt']);
});

test('the folder picker keeps nested files past the loose-file cap and skips refused rows',async()=>{
 let data=null;
 const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>data,setItem:(_,value)=>{data=value;}}});
 const g=game({options:{tree},hooks:adding}),v=g.view;
 let picker;
 const create=g.doc.createElement;
 g.doc.createElement=tag=>{
  const node=create(tag),click=node.click;
  node.click=()=>{if(node.webkitdirectory)picker=node;else click.call(node);};
  return node;
 };
 await g.panel.open();
 v.button('localFiles.action.uploadFolder').click();
 const child=(name,folder)=>Object.defineProperty(file(name),'webkitRelativePath',{value:folder+'/'+name});
 picker.files=[...Array.from({length:70},(_,i)=>child(i+'.txt','Pack/Set')),child('bad.txt','Pack/Empty')];
 picker.fire('change');await localFilesIdle(v);
 const notes=tree.category('notes'),[root,set]=notes.list();
 assert.equal(notes.list().length,2);assert.equal(root.name,'Pack');assert.equal(set.name,'Set');assert.equal(set.parent,root.id);
 assert.equal(notes.folder('0.txt'),set.id);assert.equal(notes.folder('69.txt'),set.id);
 assert.equal(g.files.size,70);
 g.panel.close();
});

test('a drop reads all directory batches and splits nested WAV sets by folder',async()=>{
 const calls=[],g=game({hooks:()=>({acceptsDirectory:folder=>folder==='notes',addDirectory:(name,files)=>calls.push([name,files.map(file=>file.name)])})}),v=g.view;
 await g.panel.open();
 const dir=(name,...batches)=>({name,isDirectory:true,createReader:()=>({readEntries:done=>done(batches.shift()??[])})});
 const entry=name=>({isFile:true,file:done=>done(file(name))});
 const drop=(...dirs)=>v.dialog().fire('drop',{dataTransfer:{types:['Files'],items:dirs.map(dir=>({webkitGetAsEntry:()=>dir}))}});
 drop(dir('Set',[entry('a.wav')],[dir('Nested',[entry('b.wav')]),entry('c.wav')]),dir('Other',[entry('d.wav')]));
 await localFilesIdle(v);
 assert.deepEqual(calls,[['Set',['a.wav','c.wav']],['Nested',['b.wav']],['Other',['d.wav']]]);
 drop(dir('Too many',Array(1025).fill(entry('extra.wav'))));await localFilesIdle(v);
 assert.equal(v.results()[0].code,'batch-limit');assert.equal(calls.length,3);
 g.panel.close();
});

test('Delete asks in the window; Escape leaves the question, then the window',async()=>{
 const g=game({rows:ROWS(),hooks:(api,files)=>({deleteQuestion:question=>question.entry.name==='c.txt'?'really '+question.entry.name+'?':undefined,
  async remove(question){files.delete(question.entry.key);api.p.chosen=null;return'gone '+question.entry.name;}})}),v=g.view;
 await g.panel.open();
 v.button('localFiles.action.delete').click();assert.equal(v.question(),null,'nothing is chosen');
 v.row('b.txt').click();v.button('localFiles.action.delete').click();
 let asked=v.question();assert.equal(asked.kind,'delete');assert.equal(asked.text,'localFiles.confirm.delete {"name":"b.txt"}');
 assert.deepEqual(asked.buttons.map(button=>button.textContent),['localFiles.action.delete','localFiles.action.cancel']);
 assert.equal(key(v.dialog(),'Escape').defaultPrevented,true);assert.equal(v.question(),null);assert.equal(g.panel.isOpen,true);assert.ok(g.files.has(keyOf('notes','b.txt')));
 // The Delete key asks too; Cancel answers no.
 v.row('b.txt').focus();key(g.doc.activeElement,'Delete');v.question().buttons[1].click();assert.equal(v.question(),null);assert.ok(g.files.has(keyOf('notes','b.txt')));
 key(g.doc.activeElement,'Delete');v.question().buttons[0].click();await localFilesIdle(v);
 assert.equal(g.files.has(keyOf('notes','b.txt')),false);assert.deepEqual(v.names(),['A.txt']);assert.equal(v.status().textContent,'gone b.txt');
 assert.equal(v.folder('notes').textContent,'localFiles.folder.notes','the count beside the folder follows');
 // The game words its own question where it has one.
 v.folder('other').click();v.row('c.txt').click();v.button('localFiles.action.delete').click();assert.equal(v.question().text,'really c.txt?');
 key(v.dialog(),'Escape');key(v.dialog(),'Escape');assert.equal(g.panel.isOpen,false);
});

test('Rename is typed in the window, without the ending, and a refusal is said with its code',async()=>{
 const asked=[],g=game({rows:ROWS(),hooks:(api,files)=>({async rename(entry,typed,folder){
  asked.push([entry.name,typed,folder]);if(typed==='taken')throw new LocalFileError('exists');if(typed==='broken')throw Error('disk');
  const next=row(folder,typed+'.txt',entry.size);files.delete(entry.key);files.set(next.key,next);api.p.chosen='own:'+next.key;return'now '+next.name;}})}),v=g.view;
 await g.panel.open();
 v.row('b.txt').click();v.row('b.txt').focus();key(g.doc.activeElement,'F2');
 const box=v.renameBox();assert.equal(box.value,'b');assert.equal(box.maxLength,20);assert.equal(g.doc.activeElement,box);assert.equal(box.getAttribute('aria-label'),'localFiles.rename.label {"name":"b.txt"}');
 // Escape leaves the box and the name.
 key(box,'Escape');assert.equal(v.renameBox(),null);assert.deepEqual(asked,[]);
 v.button('localFiles.action.rename').click();v.renameBox().value='  taken ';key(v.renameBox(),'Enter');await localFilesIdle(v);
 assert.deepEqual(asked,[['b.txt','taken','notes']]);
 assert.deepEqual([v.status().textContent,v.status().dataset.code,v.status().style.color],['refused:exists','exists','#a00000']);assert.deepEqual(g.calls.filter(Array.isArray),[],'a refusal is no failure');
 // A failure that is no refusal is said the same way and told to the page.
 v.button('localFiles.action.rename').click();v.renameBox().value='broken';v.button('localFiles.action.ok').click();await localFilesIdle(v);
 assert.deepEqual([v.status().textContent,v.status().dataset.code],['refused:disk','other']);assert.equal(g.calls.filter(Array.isArray).at(-1)[0],'error');
 v.button('localFiles.action.rename').click();v.renameBox().value='d';key(v.renameBox(),'Enter');await localFilesIdle(v);
 assert.deepEqual(v.names(),['A.txt','d.txt']);assert.equal(v.status().textContent,'now d.txt');assert.equal(v.status().dataset.code,undefined);assert.equal(v.row('d.txt').getAttribute('aria-selected'),'true');
});

test('Download gives the file the game reads; a file that is gone is said so',async()=>{
 const g=game({rows:ROWS(),hooks:()=>({read:async entry=>entry.name==='b.txt'?{name:'b.txt',bytes:Uint8Array.of(1,2)}:null})}),v=g.view;
 await g.panel.open();
 v.row('b.txt').click();v.button('localFiles.action.download').click();await localFilesIdle(v);
 assert.deepEqual(g.downloads,[{name:'b.txt',bytes:Uint8Array.of(1,2)}]);assert.equal(v.status().textContent,'localFiles.done.downloaded {"name":"b.txt"}');
 v.folder('other').click();v.row('c.txt').click();v.row('c.txt').focus();key(g.doc.activeElement,'Enter');await localFilesIdle(v);
 assert.equal(g.downloads.length,1);assert.deepEqual([v.status().textContent,v.status().dataset.code],['refused:missing','missing']);
});

test('a download the game has its own sentence for is reported with that sentence',async()=>{
 const g=game({rows:ROWS(),hooks:()=>({read:async()=>({name:'b.txt',bytes:Uint8Array.of(1),done:'given as it is'})})}),v=g.view;
 await g.panel.open();v.row('b.txt').click();v.button('localFiles.action.download').click();await localFilesIdle(v);
 assert.deepEqual(g.downloads,[{name:'b.txt',bytes:Uint8Array.of(1)}]);assert.equal(v.status().textContent,'given as it is');
});

test('the check box column is the game’s: a press on a box, Space, and two presses on a row',async()=>{
 const pressed=[],g=game({rows:[row('notes','on.txt',1),row('notes','off.txt',1,{off:true}),row('notes','none.txt',1,{locked:true})],
  hooks:()=>({check:entry=>entry.key?!entry.off:null,pressed:(entry,how)=>pressed.push([entry.name,how.boxed,how.twice]),space:entry=>{if(!entry.key)return false;pressed.push([entry.name,'space']);return true;}})}),v=g.view;
 await g.panel.open();
 assert.deepEqual(['on.txt','off.txt','none.txt'].map(name=>[v.tick(name).className,v.tick(name).getAttribute('aria-checked'),v.tick(name).dataset.localFilesCheck??null]),
  [['nd-check','true','true'],['nd-check','false','false'],['',null,null]]);
 assert.equal(v.row('off.txt').dataset.off,'true');assert.equal(v.row('off.txt').style.color,'#808080','an unticked row is grey until it is chosen');
 v.tick('off.txt').click();assert.deepEqual(pressed,[['off.txt',true,false]]);assert.equal(v.row('off.txt').getAttribute('aria-selected'),'true');
 v.row('on.txt').click();v.row('on.txt').click();assert.deepEqual(pressed.slice(1),[['on.txt',false,false],['on.txt',false,true]]);
 v.row('on.txt').focus();assert.equal(key(g.doc.activeElement,' ').defaultPrevented,true);assert.deepEqual(pressed.at(-1),['on.txt','space']);
 v.row('none.txt').click();v.row('none.txt').focus();assert.equal(key(g.doc.activeElement,' ').defaultPrevented,false);
});

test('the keys move through both lists, a row without a file says why nothing can be done, and Tab stays inside',async()=>{
 const g=game({rows:[row('notes','a.txt',1),row('notes','b.txt',1),row('notes','c.txt',1,{locked:true}),row('other','d.txt',1)],
  hooks:api=>({keyRefused:(entry,name)=>{if(entry.name==='c.txt'&&name==='F2'){api.message('the game says no');return true;}return false;}})}),v=g.view;
 await g.panel.open();
 const chosen=()=>v.rows().find(node=>node.getAttribute('aria-selected')==='true')?.dataset.localFilesRow??null;
 // Opened plainly, the keyboard is on the chosen folder.
 assert.equal(g.doc.activeElement,v.folder('notes'));
 key(g.doc.activeElement,'ArrowRight');assert.equal(g.doc.activeElement,v.row('a.txt'));
 key(g.doc.activeElement,'ArrowDown');assert.equal(chosen(),'b.txt');assert.equal(g.doc.activeElement,v.row('b.txt'));
 key(g.doc.activeElement,'End');assert.equal(chosen(),'c.txt');key(g.doc.activeElement,'ArrowDown');assert.equal(chosen(),'c.txt');
 // The game's own word for one key, the window's for the others.
 key(g.doc.activeElement,'F2');assert.equal(v.status().textContent,'the game says no');
 key(g.doc.activeElement,'Delete');assert.equal(v.status().textContent,'localFiles.readonly');assert.equal(v.question(),null);
 key(g.doc.activeElement,'Home');assert.equal(chosen(),'a.txt');key(g.doc.activeElement,'ArrowUp');assert.equal(chosen(),'a.txt');
 key(g.doc.activeElement,'ArrowLeft');assert.equal(g.doc.activeElement,v.folder('notes'));
 key(g.doc.activeElement,'ArrowDown');assert.equal(v.folder('other').getAttribute('aria-selected'),'true');assert.deepEqual(v.names(),['d.txt']);assert.equal(g.doc.activeElement,v.folder('other'));
 // Tab from the last control goes to the first, and back (the caption's X is not a Tab stop, as in Windows).
 const tabbable=v.all('button,input,select,textarea,[tabindex="0"]').filter(x=>!x.disabled&&!x.hidden&&x.tabIndex!==-1&&x.offsetParent!==null&&x.style.visibility!=='hidden');
 const first=v.button('localFiles.explorer.back'),last=tabbable.at(-1);assert.ok(tabbable[0]===first,'Back is the first desktop tab stop');
 last.focus();assert.equal(key(last,'Tab').defaultPrevented,true);assert.equal(g.doc.activeElement,first);
 assert.equal(key(first,'Tab',{shiftKey:true}).defaultPrevented,true);assert.equal(g.doc.activeElement,last);
});

test('My Files reveals only visible folders when leaving an expanded category',async()=>{
 const folders=[...FOLDERS.slice(0,2),{id:'one',parent:'other'},{id:'two',parent:'other'}];
 const g=game({options:{folders}}),v=g.view,create=g.doc.createElement;
 // Three rows fit. Revealing the group must scroll both children into view.
 g.doc.createElement=tag=>Object.assign(create(tag),{getBoundingClientRect(){
  if(this.dataset.localFilesFolders)return {top:0,bottom:60,height:60};
  const top=this.parentElement.children.indexOf(this)*20-this.parentElement.scrollTop;
  return {top,bottom:top+20,height:20};
 }});
 await g.panel.open();
 const sidebar=v.one('[data-local-files-folders]'),nav=id=>v.one('[data-file-nav='+id+']').click();
 v.folder('other').click();
 assert.equal(sidebar.scrollTop,40);
 v.one('[data-file-home]').click();
 assert.equal(v.one('[data-file-home]').getAttribute('aria-selected'),'true');
 assert.equal(sidebar.scrollTop,0);
 assert.equal(v.folder('two'),null);
 nav('back');assert.equal(sidebar.scrollTop,40);
 nav('forward');assert.equal(sidebar.scrollTop,0);
 v.one('[data-file-shortcut=other]').click();
 nav('up');assert.equal(sidebar.scrollTop,0);
 g.panel.close();
});

test('File Manager keeps the selected file in navigation history and opens folders from My Files',async()=>{
 const g=game({rows:ROWS()}),v=g.view;await g.panel.open();
 const nav=id=>v.one('[data-file-nav='+id+']');
 assert.equal(nav('back').disabled,true);v.row('b.txt').click();v.folder('other').click();
 assert.deepEqual(v.names(),['c.txt']);nav('back').click();
 assert.equal(v.row('b.txt').getAttribute('aria-selected'),'true');
 key(v.dialog(),'ArrowRight',{altKey:true});assert.deepEqual(v.names(),['c.txt']);
 nav('up').click();assert.equal(nav('up').disabled,true);
 assert.deepEqual(v.all('[data-file-shortcut]').map(row=>row.dataset.fileShortcut),['notes','other','fixed']);
 v.one('[data-file-shortcut=notes]').click();assert.equal(nav('forward').disabled,true);
 assert.equal(v.one('[aria-current=page]').textContent,'localFiles.folder.notes');
 assert.equal(g.doc.activeElement,v.row('b.txt'));
 g.panel.close();
});

test('right-click and Shift+F10 use the selected file and its permitted toolbar actions',async()=>{
 const g=game({rows:ROWS(),hooks:()=>({renames:()=>false})}),v=g.view;await g.panel.open();
 const items=()=>v.all('[role=menuitem]');
 assert.equal(v.row('b.txt').fire('contextmenu').defaultPrevented,true);
 assert.deepEqual(items().map(item=>item.textContent),['localFiles.action.download','localFiles.action.delete','localFiles.explorer.refresh']);
 assert.equal(g.doc.activeElement,items()[0]);key(g.doc.activeElement,'ArrowDown');assert.equal(g.doc.activeElement,items()[1]);
 key(g.doc.activeElement,'Escape');assert.equal(items().length,0);assert.equal(g.doc.activeElement,v.row('b.txt'));
 key(v.row('A.txt'),'F10',{shiftKey:true});assert.deepEqual(items().map(item=>item.textContent),['localFiles.explorer.refresh']);
 key(g.doc.activeElement,'Escape');key(v.row('b.txt'),'F10',{shiftKey:true});items()[1].click();
 assert.equal(v.question().kind,'delete');assert.equal(items().length,0);
 g.panel.close();
});

test('Base Game shows original files separately from personal files and folders',async()=>{
 let record=null;const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>record,setItem:(_,value)=>{record=value;}}});
 const notes=tree.category('notes'),saved=notes.create('','Sorted');
 notes.assign('b.txt',saved);
 const g=game({rows:[...ROWS(),row('notes','game.txt',1,{locked:true,status:'original'})],options:{tree}}),v=g.view;
 await g.panel.open();
 assert.deepEqual(v.names(),['localFiles.explorer.baseGame','Sorted','A.txt']);
 v.openBase();
 assert.deepEqual(v.names(),['game.txt']);
 assert.equal(v.row('game.txt').dataset.status,'original');
 v.row('game.txt').click();
 for(const action of ['rename','delete'])assert.equal(v.button('localFiles.action.'+action).disabled,true);
 v.one('[data-file-nav=up]').click();
 v.row('Sorted').click();key(v.row('Sorted'),'Enter');assert.deepEqual(v.names(),['b.txt']);
 v.folder('other').click();assert.deepEqual(v.names(),['c.txt']);
 assert.equal(notes.folder('b.txt'),saved);
 g.panel.close();
});

test('folders organize files without changing their keys and refuse deletion until empty',async()=>{
 let record=null;const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>record,setItem:(_,value)=>{record=value;}}});
 const g=game({rows:ROWS(),options:{tree}}),v=g.view;await g.panel.open();
 const nav=id=>v.one('[data-file-nav='+id+']'),name=text=>{const input=v.renameBox();input.value=text;key(input,'Enter');};
 nav('newFolder').click();name('First');assert.deepEqual(v.names(),['First','b.txt','A.txt']);
 key(v.row('First'),'F2');name('Sorted');assert.equal(v.names()[0],'Sorted');
 const dataTransfer={setData(){}};v.row('b.txt').fire('dragstart',{dataTransfer});v.row('Sorted').fire('drop',{dataTransfer});
 assert.deepEqual(v.names(),['Sorted','A.txt']);assert.equal(g.files.has(keyOf('notes','b.txt')),true);
 v.row('Sorted').click();v.button('localFiles.action.delete').click();v.question().buttons[0].click();
 assert.equal(v.status().textContent,'localFiles.explorer.error.not-empty');
 key(v.row('Sorted'),'Enter');assert.deepEqual(v.names(),['b.txt']);
 assert.equal(v.one('[aria-current=page]').textContent,'Sorted');
 v.row('b.txt').click();nav('moveTo').click();v.button('localFiles.action.ok').click();
 assert.deepEqual(v.names(),[]);nav('up').click();assert.deepEqual(v.names(),['Sorted','b.txt','A.txt']);
 v.row('Sorted').click();v.button('localFiles.action.delete').click();v.question().buttons[0].click();
 assert.deepEqual(v.names(),['b.txt','A.txt']);assert.deepEqual(tree.category('notes').list(),[]);
 g.panel.close();
});

test('successful file renames preserve folder placement and deletion removes it',async()=>{
 let record=null;const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>record,setItem:(_,value)=>{record=value;}}});
 const category=tree.category('notes'),folder=category.create('','Sorted');category.assign('b.txt',folder);
 const g=game({rows:ROWS(),options:{tree},hooks:(api,files)=>({
  async rename(entry,typed){const next=row('notes',typed+'.txt',entry.size);files.delete(entry.key);files.set(next.key,next);api.p.chosen='own:'+next.key;},
  async remove(question){files.delete(question.entry.key);api.p.chosen=null;},
 })}),v=g.view;await g.panel.open();
 v.row('Sorted').click();key(v.row('Sorted'),'Enter');v.row('b.txt').click();key(v.row('b.txt'),'F2');
 v.renameBox().value='renamed';key(v.renameBox(),'Enter');await localFilesIdle(v);
 assert.deepEqual(v.names(),['renamed.txt']);assert.equal(category.folder('renamed.txt'),folder);
 key(v.row('renamed.txt'),'Delete');v.question().buttons[0].click();await localFilesIdle(v);
 assert.equal(category.folder('renamed.txt'),'');assert.deepEqual(v.names(),[]);
 g.panel.close();
});

test('one operation runs at a time, and the game’s lists are read again after each',async()=>{
 const gate=Promise.withResolvers(),g=game({rows:ROWS(),hooks:()=>({read:async()=>{await gate.promise;return{name:'b.txt',bytes:Uint8Array.of(9)};},remove:async()=>{throw Error('must not run');}})}),v=g.view;
 await g.panel.open();
 const reads=()=>g.calls.filter(call=>call==='refresh').length,before=reads();
 v.row('b.txt').click();v.button('localFiles.action.download').click();
 assert.equal(v.dialog().getAttribute('aria-busy'),'true');assert.equal(v.one('[data-local-files-progress]').style.visibility,'visible');assert.equal(v.one('[data-local-files-progress]').textContent,'localFiles.progress.working');
 assert.deepEqual(['upload','download','rename','delete'].map(name=>v.button('localFiles.action.'+name).disabled),[true,true,true,true]);
 // Nothing else starts meanwhile: not a key, not a folder.
 v.row('b.txt').focus();key(g.doc.activeElement,'Delete');assert.equal(v.question(),null);
 v.folder('other').click();assert.equal(v.folder('notes').getAttribute('aria-selected'),'true');
 gate.resolve();await localFilesIdle(v);
 assert.equal(v.dialog().getAttribute('aria-busy'),'false');assert.equal(v.one('[data-local-files-progress]').style.visibility,'hidden');assert.equal(reads(),before+1);assert.equal(g.downloads.length,1);
});

test('a store that cannot be opened is said in the window, which then offers nothing',async()=>{
 const g=game({options:{openStore:async()=>{throw new LocalFileError('store','unavailable');}}}),v=g.view;
 await g.panel.open();
 assert.equal(v.status().textContent,'localFiles.error.open {"message":"refused:store"}');assert.equal(v.status().dataset.code,'store');
 assert.deepEqual(['upload','download','rename','delete'].map(name=>v.button('localFiles.action.'+name).disabled),[true,true,true,true]);
 assert.equal(v.one('[aria-label="dialog.closeWindow"]').disabled,false,'the caption’s X still closes it');
});

test('a window opened again after a reload shows the place it left, checked by the game',async()=>{
 const place=value=>value&&typeof value==='object'?{folder:value.folder,chosen:value.chosen,list:0,folders:0,results:(value.results??[]).slice(-LOCAL_FILES_RESULTS_KEPT)}:null;
 const g=game({rows:ROWS(),options:{place}}),v=g.view;
 await g.panel.open({folder:'other',chosen:'own:'+keyOf('other','c.txt'),results:[{kind:'added',name:'c.txt',text:'c.txt was added',folder:'other',ready:true}]});
 assert.equal(v.folder('other').getAttribute('aria-selected'),'true');assert.equal(v.row('c.txt').getAttribute('aria-selected'),'true');assert.equal(g.doc.activeElement,v.row('c.txt'));
 assert.deepEqual(v.results(),[{kind:'added',name:'c.txt',code:null,text:'c.txt was added'}]);
 // A folder the game does not have is its first folder; opening again replaces the window.
 await g.panel.open({folder:'gone',chosen:null});
 assert.equal(g.container.children.filter(node=>node.dataset.browserOptions).length,1);assert.equal(v.folder('notes').getAttribute('aria-selected'),'true');
});

test('what is pressed or typed in the window stays in it, and closing gives the keyboard back',async()=>{
 const g=game({rows:ROWS()}),v=g.view,heard=[];
 const before=g.doc.createElement('button');g.doc.body.append(before);before.focus();
 for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keydown','keyup'])g.container.addEventListener(type,()=>heard.push(type));
 await g.panel.open();
 for(const type of ['pointerdown','pointerup','pointermove','wheel','keyup'])v.dialog().fire(type);
 v.row('b.txt').click();key(v.row('b.txt'),'x');
 assert.deepEqual(heard,[]);
 // The layer itself is not the window: the page decides whether a press beside the window reaches its game.
 assert.equal(v.overlay().style.background,'transparent');assert.equal(v.overlay().children.length,1);
 assert.equal(g.panel.close(),true);assert.equal(g.doc.activeElement,before);assert.equal(g.panel.close(),true);
});

test('imports keep the open subfolder for new matching files and route other types to their category',async()=>{
 let storage=null;
 const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>storage,setItem:(_,value)=>{storage=value;}}});
 const notes=tree.category('notes'),sub=notes.create('','Sorted');
 tree.category('other').create('','Separate');
 const g=game({rows:ROWS(),hooks:adding,options:{tree}}),v=g.view;
 await g.panel.open();
 v.row('Sorted').click();key(v.row('Sorted'),'Enter');assert.deepEqual(v.names(),[]);
 v.upload([file('one.txt'),file('bad.txt'),file('two.txt')]);await localFilesIdle(v);
 assert.deepEqual(v.names(),['one.txt','two.txt']);
 assert.equal(notes.folder('bad.txt'),'');
 assert.equal(notes.folder('one.txt'),sub);
 v.dialog().fire('drop',{dataTransfer:{types:['Files'],files:[file('extra.txt')]}});
 await localFilesIdle(v);assert.equal(notes.folder('extra.txt'),sub);
 v.folder('other').click();v.row('Separate').click();key(v.row('Separate'),'Enter');assert.deepEqual(v.names(),[]);
 v.upload([file('auto.txt')]);await localFilesIdle(v);
 assert.equal(notes.folder('auto.txt'),'');assert.ok(v.names().includes('auto.txt'));
 assert.equal(tree.category('other').folder('auto.txt'),'');
 g.panel.close();
});

test('an external drop on a folder or ancestor imports there and leaves replacements in place',async()=>{
 let storage=null;
 const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>storage,setItem:(_,value)=>{storage=value;}}});
 const notes=tree.category('notes'),sub=notes.create('','Sorted');
 const g=game({rows:ROWS(),hooks:adding,options:{tree}}),v=g.view;
 await g.panel.open();
 const dataTransfer={types:['Files'],files:[file('new.txt'),file('b.txt')]};
 v.row('Sorted').fire('dragover',{dataTransfer});
 assert.equal(v.row('Sorted').dataset.fileTarget,'true');
 assert.equal(dataTransfer.dropEffect,'copy');
 v.row('Sorted').fire('drop',{dataTransfer});
 await localFilesIdle(v);
 assert.equal(notes.folder('new.txt'),sub);
 assert.equal(notes.folder('b.txt'),'');
 assert.deepEqual(v.names(),['new.txt']);
 key(v.dialog(),'Escape');
 await localFilesIdle(v);
 const parent=v.all('[data-file-crumb]')[1];
 parent.fire('drop',{dataTransfer:{types:['Files'],files:[file('top.txt')]}});
 await localFilesIdle(v);
 assert.equal(notes.folder('top.txt'),'');
 assert.ok(v.names().includes('top.txt'));
 g.panel.close();
});

test('Refresh and reopening the panel pick up folder changes made in another window',async()=>{
 let record=null;
 const storage={getItem:()=>record,setItem:(_,value)=>{record=value;}};
 const open=()=>createFileManagerFolders({game:'petz',storage});
 const tree=open(),g=game({rows:ROWS(),options:{tree}}),v=g.view;
 await g.panel.open();
 const other=open().category('notes'),folder=other.create('','Sorted');
 other.assign('b.txt',folder);
 assert.throws(()=>tree.category('notes').create('','Stale'),{code:'storage'});
 key(v.dialog(),'F5');await localFilesIdle(v);
 assert.deepEqual(v.names(),['Sorted','A.txt']);
 v.row('Sorted').click();key(v.row('Sorted'),'Enter');
 assert.deepEqual(v.names(),['b.txt']);
 other.removeFile('b.txt');other.remove(folder);
 v.one('[data-file-nav=refresh]').click();await localFilesIdle(v);
 assert.deepEqual(v.names(),['b.txt','A.txt']);
 g.panel.close();
 other.create('','New');
 await g.panel.open();
 assert.deepEqual(v.names(),['New','b.txt','A.txt']);
 tree.category('notes').create('','Here');
 assert.equal(open().category('notes').list().length,2);
 g.panel.close();
});

test('File Manager selects individual rows, additive ranges and shrinking keyboard ranges',async()=>{
 const g=game({rows:['a','b','c','d','e'].map(name=>row('notes',name,1))}),v=g.view;
 await g.panel.open();
 const selected=()=>v.rows().filter(b=>b.getAttribute('aria-selected')==='true').map(b=>b.dataset.localFilesRow);
 const press=(name,fields)=>key(g.doc.activeElement,name,fields);
 v.row('b').click();v.row('d').fire('click',{ctrlKey:true});
 assert.deepEqual(selected(),['b','d']);
 v.row('e').fire('click',{ctrlKey:true,shiftKey:true});
 assert.deepEqual(selected(),['b','d','e']);
 v.row('b').fire('click',{metaKey:true});
 assert.deepEqual(selected(),['d','e']);
 v.row('d').fire('click',{shiftKey:true});
 assert.deepEqual(selected(),['b','c','d']);
 press('ArrowUp',{shiftKey:true});assert.deepEqual(selected(),['b','c']);
 press('End',{ctrlKey:true});assert.deepEqual(selected(),['b','c']);
 assert.equal(g.doc.activeElement,v.row('e'));
 press(' ',{ctrlKey:true,repeat:true});assert.deepEqual(selected(),['b','c']);
 press(' ',{ctrlKey:true});assert.deepEqual(selected(),['b','c','e']);
 press('a',{metaKey:true});assert.deepEqual(selected(),v.names());
 press('a',{ctrlKey:true});assert.deepEqual(selected(),[]);
 press('Home',{shiftKey:true});assert.deepEqual(selected(),v.names());
 press('Escape');assert.deepEqual(selected(),[]);assert.equal(g.panel.isOpen,true);
 v.row('a').click();v.row('c').fire('click',{shiftKey:true});
 v.row('e').click();assert.deepEqual(selected(),['e']);
 press('Home',{ctrlKey:true});press(' ');assert.deepEqual(selected(),['a']);
 g.panel.close();
});

test('right-click preserves selected rows and dragging moves files and folders together',async()=>{
 let record=null;const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>record,setItem:(_,value)=>{record=value;}}});
 const notes=tree.category('notes'),target=notes.create('','Target'),sub=notes.create('','Sub');
 const g=game({rows:['a','b','c'].map(name=>row('notes',name,1)),options:{tree}}),v=g.view;
 await g.panel.open();
 v.row('Sub').click();v.row('a').fire('click',{ctrlKey:true});v.row('c').fire('click',{ctrlKey:true});
 v.row('a').fire('contextmenu');
 assert.deepEqual(v.all('[role=menuitem]').map(b=>b.textContent),['localFiles.explorer.moveTo','localFiles.explorer.refresh']);
 key(g.doc.activeElement,'Escape');
 key(g.doc.activeElement,'Delete');assert.equal(v.question(),null);
 const dataTransfer={setData(){}};
 v.row('c').fire('dragstart',{dataTransfer});v.row('Target').fire('drop',{dataTransfer});
 assert.deepEqual(v.names(),['Target','b']);
 assert.equal(notes.list().find(f=>f.id===sub).parent,target);
 assert.deepEqual(['a','b','c'].map(name=>notes.folder(name)),[target,'',target]);
 v.row('Target').click();v.row('Target').click();
 v.row('a').click();v.row('c').fire('click',{shiftKey:true});
 v.one('[data-file-nav=moveTo]').click();v.button('localFiles.action.ok').click();
 assert.deepEqual(v.names(),['Sub']);
 assert.deepEqual(['a','c'].map(name=>notes.folder(name)),['','']);
 g.panel.close();
});

test('repeated navigation keys never double-click a folder or a file',async()=>{
 let record=null;
 const tree=createFileManagerFolders({game:'petz',storage:{getItem:()=>record,setItem:(_,value)=>{record=value;}}});
 tree.category('notes').create('','First');
 const activated=[];
 const g=game({rows:ROWS(),options:{tree},hooks:()=>({pressed(entry,{twice}){if(twice)activated.push(entry.name);}})}),v=g.view;
 await g.panel.open();
 key(v.folder('notes'),'ArrowRight');
 assert.equal(v.row('First').getAttribute('aria-selected'),'true');
 key(g.doc.activeElement,'Home');key(g.doc.activeElement,'ArrowUp');
 assert.deepEqual(v.names(),['First','b.txt','A.txt']);
 key(g.doc.activeElement,'End');key(g.doc.activeElement,'ArrowDown');
 v.row('A.txt').click();
 assert.deepEqual(activated,[]);
 v.row('A.txt').click();
 assert.deepEqual(activated,['A.txt']);
 key(v.row('A.txt'),'Home');key(g.doc.activeElement,'Enter');
 assert.deepEqual(v.names(),[]);
 g.panel.close();
});
