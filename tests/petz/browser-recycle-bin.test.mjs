import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalFileError} from '../../web/shared/browser-local-files-core.js';
import {createRecycleBin,resumeRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {openBrowserLocalFilesStore,localFileKey} from '../../web/petz/browser-local-files-store.js';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {createFileManagerFolders} from '../../web/shared/browser-file-manager-folders.js';
import {TEST_PETS} from './test-pets.js';
import {wav} from './local-files-fixture.mjs';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';

async function petSelection(t,folder='petz',storage=null){
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const bin=createRecycleBin('files',memoryIndexedDB()),requests=[];
 const pets=[TEST_PETS.maleCat,TEST_PETS.femaleCat,TEST_PETS.secondFemaleCat].map(({name},id)=>({
  name,file:name+'.pet',id,hexPetKey:(id+1).toString(16).padStart(32,'0'),kind:'cat',size:1,place:'case'
 }));
 const files=[...pets],policy={};
 const snapshot={pets,failed:[],folders:[],mounted:[]};
 snapshot[folder==='petz'?'pets':folder]=files;
 const owner={
  snapshot:async()=>snapshot,
  async pets(action,request){
   requests.push([action,request]);
   const pet=files.find(p=>p.file===request.file);
   if(action==='read')return {ok:true,bytes:Uint8Array.of(pet.id)};
   if(pet.refused)return {ok:false,code:pet.refused};
   files.splice(files.indexOf(pet),1);return {ok:true,name:pet.name};
  }
 };
 const panel=createBrowserLocalFilesPanel({container,bin,storage,pets:{deletion:policy},game:()=>owner,openStore:async()=>({list:async()=>[],close(){}})});
 t.after(()=>panel.close());
 await panel.open();view.folder(folder).click();
 return {view,pets,files,requests,bin,policy,panel};
}

test('Delete confirms the selected Petz together and recycles only their saved files',async t=>{
 const {view,pets:[first,keep,last],files,requests,bin}=await petSelection(t);
 view.row(first.file).click();view.row(last.file).fire('click',{ctrlKey:true});
 assert.equal(view.button('Delete').disabled,false);
 view.button('Delete').click();
 const question=view.question();
 assert.match(question.text,/2 .*Recycle Bin.*3 days/);
 assert.ok(question.text.includes(first.file)&&question.text.includes(last.file)&&!question.text.includes(keep.file));
 question.buttons[1].click();
 assert.deepEqual(requests,[]);assert.deepEqual(await bin.list(),[]);
 view.row(last.file).fire('keydown',{key:'Delete'});
 view.question().buttons[0].click();await localFilesIdle(view);
 assert.deepEqual(files,[keep]);
 assert.match(view.status().textContent,/2 of 2/);
 assert.deepEqual(requests.filter(([action])=>action==='remove').map(([,request])=>request).sort((a,b)=>a.id-b.id),
  [first,last].map(({file,id,hexPetKey})=>({file,id,hexPetKey})));
 const archived=await bin.list();
 assert.deepEqual(archived.map(item=>item.name).sort(),[first.file,last.file].sort());
 for(const item of archived){
  assert.equal(item.folder,'petz');
  await bin.restore(item.id,async bytes=>assert.deepEqual(bytes,Uint8Array.of(item.name===first.file?first.id:last.id)));
 }
});

test('Select All in Petz excludes folder shortcuts and refuses a protected selection before deleting anything',async t=>{
 const {view,pets,requests,bin,policy}=await petSelection(t);
 pets[1].leave=false;
 view.row(pets[0].file).fire('keydown',{key:'a',ctrlKey:true});
 view.row(pets[0].file).fire('keydown',{key:'Delete'});
 assert.equal(view.question(),null);assert.equal(view.status().dataset.code,'pet-mother');
 assert.deepEqual(requests,[]);
 pets[1].leave=true;
 view.button('Delete').click();
 assert.match(view.question().text,/3 selected/);
 policy.allowed=()=>false;
 view.question().buttons[0].click();await localFilesIdle(view);
 assert.deepEqual(requests,[]);assert.deepEqual(await bin.list(),[]);
});

test('Deleting selected Returned copies keeps refused files and never targets matching adopted Petz',async t=>{
 const {view,pets,files,requests,bin}=await petSelection(t,'returned');
 const rows=view.rows();pets[1].refused='pet-delete-failed';
 rows[0].click();view.rows().at(-1).fire('click',{shiftKey:true});
 view.row(pets[0].file).fire('contextmenu');
 view.one('[data-file-menu]').children.find(button=>button.textContent==='Delete').click();
 assert.match(view.question().text,/returned copies/i);
 view.question().buttons[0].click();await localFilesIdle(view);
 assert.deepEqual(files,[pets[1]]);
 assert.match(view.status().textContent,/2 of 3/);
 assert.deepEqual(requests,pets.flatMap(({file})=>['read','remove'].map(action=>[action,{file,returned:true}])));
 assert.deepEqual((await bin.list()).map(item=>item.name).sort(),[pets[0].file,pets[2].file].sort());
 assert.ok(view.results().some(line=>line.name===pets[1].file&&line.code==='pet-delete-failed'));
});

test('Closing File Manager stops the remaining deletes and preserves surviving subfolder placements',async t=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const {view,pets,files,bin,panel}=await petSelection(t,'petz',storage);
 const tree=createFileManagerFolders({storage,game:'petz'}),category=tree.category('petz'),id=category.create('','Group');
 category.moveMany([],pets.map(pet=>pet.file),id);
 view.one('[data-file-nav=refresh]').click();await localFilesIdle(view);
 view.row('Group').click();view.row('Group').fire('keydown',{key:'Enter'});
 const first=view.names()[0];
 view.row(first).fire('keydown',{key:'a',ctrlKey:true});
 view.button('Delete').click();view.question().buttons[0].click();
 panel.close();await localFilesIdle(view);
 assert.equal(files.length,2);assert.deepEqual((await bin.list()).map(item=>item.name),[first]);
 tree.reload();
 assert.equal(category.folder(first),'');
 for(const pet of files)assert.equal(category.folder(pet.file),id);
});

test('Selecting multiple Runaway Petz never offers deletion',async t=>{
 const {view,pets,requests}=await petSelection(t,'runaway');
 view.row(pets[0].file).fire('keydown',{key:'a',ctrlKey:true});
 assert.equal(view.button('Delete').disabled,true);
 view.row(pets[0].file).fire('keydown',{key:'Delete'});
 assert.equal(view.question(),null);assert.deepEqual(requests,[]);
});

const day=24*60*60*1000;
test('The two bins expire each copy 72 hours after deletion, including while the game is closed',async t=>{
 let now=0;
 t.mock.method(Date,'now',()=>now);
 const db=memoryIndexedDB(),files=createRecycleBin('files',db),drafts=createRecycleBin('drafts',db);
 const first=await files.add({name:'Song.wav'},Uint8Array.of(1));
 now+=day;
 const second=await drafts.add({name:first.name},Uint8Array.of(2));
 now=3*day-1;
 assert.deepEqual(await createRecycleBin('files',db).list(),[first]);
 assert.deepEqual(await drafts.list(),[second]);
 await assert.rejects(files.restore(second.id,()=>assert.fail()),{code:'missing'});
 now++;
 await resumeRecycleBin(db);
 assert.deepEqual([...db.data.bytes.keys()],[second.id]);
 assert.deepEqual(await files.list(),[]);
 now+=day;
 await assert.rejects(drafts.restore(second.id,()=>assert.fail()),{code:'missing'});
 assert.equal(db.data.files.size,0);
 assert.equal(db.data.bytes.size,0);
});

test('An open bin expires its first entry and schedules the next without another click',async t=>{
 let now=0,callback,delay,calls=0;
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'setTimeout',(fn,ms)=>{callback=fn;delay=ms;return 1;});
 t.mock.method(globalThis,'clearTimeout',()=>{});
 const db=memoryIndexedDB(),bin=createRecycleBin('files',db);
 const stop=bin.watch(()=>calls++);
 await bin.add({name:'Tone.wav'},Uint8Array.of(1));
 assert.equal(delay,3*day);
 now+=day;
 await bin.add({name:'Tone.wav'},Uint8Array.of(2));
 now+=2*day;
 await callback();
 assert.equal(calls,1);
 assert.equal(delay,day);
 assert.equal(db.data.bytes.size,1);
 stop();
 now+=day;
 await callback();
 assert.equal(calls,1);
 assert.equal(db.data.bytes.size,0);
});

test('File Manager keeps the source on quota failure and restores the original bytes without replacing a newer file',async()=>{
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 let full=true;
 const db=memoryIndexedDB({full:()=>full}),bin=createRecycleBin('files',db);
 const store=await openBrowserLocalFilesStore({...memoryIndexedDB(),keeper:{pack:async()=>null}});
 const folder='songz',name='Tone.wav',key=localFileKey(folder,name),bytes=wav(),newer=wav({hertz:880});
 const put=bytes=>store.put({folder,name,bytes,stat:{ctime:1,mtime:1}});
 await put(bytes);
 const panel=createBrowserLocalFilesPanel({container,bin,openStore:async()=>store,running:()=>false});
 await panel.open({folder});
 async function remove(){
  view.row(name).click();view.button('Delete').click();
  assert.match(view.question().text,/Recycle Bin for 3 days/);
  view.question().buttons[0].click();await localFilesIdle(view);
 }
 await remove();
 assert.deepEqual((await store.read(key)).bytes,bytes);
 assert.deepEqual(await bin.list(),[]);
 full=false;
 await remove();
 assert.equal(await store.read(key),null);
 await put(newer);
 view.folder('recycle').click();view.row(name).click();
 view.button('Restore').click();await localFilesIdle(view);
 assert.deepEqual((await store.read(key)).bytes,newer);
 assert.deepEqual(view.names(),[name]);
 await store.remove(key);
 view.row(name).click();view.button('Restore').click();await localFilesIdle(view);
 assert.deepEqual((await store.read(key)).bytes,bytes);
 assert.deepEqual(view.names(),[]);
 assert.equal(db.data.bytes.size,0);
 panel.close();
});

async function deletionFixture(t){
 const {add}=localFilesDocument(),container=add('area'),view=localFilesWindowView(container);
 const db=memoryIndexedDB(),bin=createRecycleBin('files',memoryIndexedDB());
 const store=await openBrowserLocalFilesStore({...db,keeper:{pack:async()=>null}});
 const folder='songz',name='Tone.wav',key=localFileKey(folder,name);
 const put=bytes=>store.put({folder,name,bytes,stat:{ctime:1,mtime:1},replace:true});
 await put(wav());
 const panel=createBrowserLocalFilesPanel({container,bin,openStore:async()=>store,running:()=>false});
 await panel.open({folder});
 t.after(()=>panel.close());
 async function remove(){
  view.row(name).click();view.button('Delete').click();
  view.question().buttons[0].click();await localFilesIdle(view);
 }
 return {view,db,bin,store,key,name,put,remove};
}

test('a replacement during the Recycle Bin write survives the original deletion request',async t=>{
 const {view,bin,store,key,put,remove}=await deletionFixture(t);
 const newer=wav({hertz:880}),add=bin.add;
 bin.add=async(...args)=>{const item=await add(...args);await put(newer);return item;};
 await remove();
 assert.equal(view.status().dataset.code,'file-changed');
 assert.deepEqual((await store.read(key)).bytes,newer);
 assert.deepEqual(await bin.list(),[]);
});

test('a late storage failure after deletion leaves a recoverable copy',async t=>{
 const {view,store,bin,key,remove}=await deletionFixture(t);
 const original=store.remove;
 store.remove=async(...args)=>{await original(...args);throw new LocalFileError('store');};
 await remove();
 assert.equal(view.status().dataset.code,'store');
 assert.equal(await store.read(key),null);
 const [copy]=await bin.list();
 await bin.restore(copy.id,bytes=>assert.deepEqual(bytes,wav()));
});

test('a damaged file needs separate confirmation for permanent deletion',async t=>{
 const {view,db,bin,store,key,name,remove}=await deletionFixture(t);
 db.data.bytes.set(key,new Blob([Uint8Array.of(1)]));
 await remove();
 assert.match(view.question().text,/Delete it permanently.*cannot be undone/);
 view.question().buttons[0].click();
 assert.deepEqual(view.names(),[name]);
 assert.ok(db.data.bytes.has(key));
 await remove();
 view.question().buttons[1].click();await localFilesIdle(view);
 assert.equal(await store.read(key),null);
 assert.deepEqual(view.names(),[]);
 assert.deepEqual(await bin.list(),[]);
});

test('a storage error never authorizes permanent deletion, even after a failed integrity check',async t=>{
 const {view,db,store,key,remove}=await deletionFixture(t);
 const read=store.read,fail=async()=>{throw new LocalFileError('store','codec');};
 store.read=fail;
 await remove();
 assert.equal(view.question(),null);
 assert.equal(view.status().dataset.code,'store');
 assert.ok(await read(key));
 store.read=read;
 db.data.bytes.set(key,new Blob([Uint8Array.of(1)]));
 await remove();
 store.read=fail;
 view.question().buttons[1].click();await localFilesIdle(view);
 assert.equal(view.status().dataset.code,'store');
 assert.ok(db.data.bytes.has(key));
});

test('eraseMany, clear and migrateScope respect Recycle Bin scope boundaries',async()=>{
 const db=memoryIndexedDB();
 const files=createRecycleBin('files',db);
 const legacy=createRecycleBin('drafts',db);
 const first=createRecycleBin('drafts:s1',db);
 const second=createRecycleBin('drafts:s2',db);
 const f1=await files.add({name:'Keep.wav'},Uint8Array.of(1));
 const l1=await legacy.add({name:'Old.bmp'},Uint8Array.of(2));
 const b1=await second.add({name:'Two.bmp'},Uint8Array.of(3));
 assert.equal(await first.migrateScope('drafts','drafts:s1'),1);
 assert.deepEqual((await legacy.list()),[]);
 assert.deepEqual((await first.list()).map(i=>i.id),[l1.id]);
 const a2=await first.add({name:'One.bmp'},Uint8Array.of(4));
 // Trying to erase an item from another scope via first deletes only first's own item.
 assert.equal(await first.eraseMany([l1.id,b1.id,f1.id]),1);
 assert.deepEqual((await first.list()).map(i=>i.id),[a2.id]);
 assert.deepEqual((await second.list()).map(i=>i.id),[b1.id]);
 assert.deepEqual((await files.list()).map(i=>i.id),[f1.id]);
 assert.equal(await first.clear(),1);
 assert.deepEqual(await first.list(),[]);
 assert.deepEqual((await second.list()).map(i=>i.id),[b1.id]);
 assert.deepEqual((await files.list()).map(i=>i.id),[f1.id]);
});
