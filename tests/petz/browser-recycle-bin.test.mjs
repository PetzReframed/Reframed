import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecycleBin,resumeRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {openBrowserLocalFilesStore,localFileKey} from '../../web/petz/browser-local-files-store.js';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {wav} from './local-files-fixture.mjs';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';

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
