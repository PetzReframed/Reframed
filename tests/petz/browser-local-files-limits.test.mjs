import test from 'node:test';import assert from 'node:assert/strict';
import {LOCAL_FILE_LIMITS,localFileLimits,identifyLocalFile,LocalFileError} from '../../web/petz/browser-local-files-types.js';
import {openBrowserLocalFilesStore,localFileKey} from '../../web/petz/browser-local-files-store.js';
import {browserLocalFileRefusal} from '../../web/petz/browser-local-files-panel.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup} from '../../web/petz/browser-player-backup.js';
import {skinBmp,wav} from './local-files-fixture.mjs';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
// The deployment's Local Files bounds (PETZ_LOCAL_FILES_MAX_MB and PETZ_LOCAL_FILES_MAX_FILES, which the page's
// configuration carries as localFilesMaxMb and localFilesMaxFiles), and the browser's own room running out, with the
// store over an in-memory IndexedDB model.
const MiB=1024*1024,stat={mtime:1,ctime:1};
const refuses=(promise,code,detail)=>assert.rejects(promise,error=>{assert.ok(error instanceof LocalFileError,String(error));assert.deepEqual([error.code,error.detail],[code,detail]);return true;});
const song=(name,seconds,hertz=220)=>identifyLocalFile(name,wav({rate:44100,channels:2,bits:16,seconds,hertz})).bytes; //as the store keeps it
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');

test('the bounds are the deployment\'s total and number of files; without them 1024 MiB and 1,000 files',()=>{
 assert.deepEqual([LOCAL_FILE_LIMITS.totalBytes,LOCAL_FILE_LIMITS.files,LOCAL_FILE_LIMITS.fileBytes],[1024*MiB,1000,32*MiB]);
 for(const none of[undefined,null,{},{hidden:[]}])assert.deepEqual(localFileLimits(none),LOCAL_FILE_LIMITS);
 assert.deepEqual(localFileLimits({localFilesMaxMb:16,localFilesMaxFiles:20}),{...LOCAL_FILE_LIMITS,totalBytes:16*MiB,files:20});
 assert.deepEqual(localFileLimits({localFilesMaxMb:4096,localFilesMaxFiles:10000}),{...LOCAL_FILE_LIMITS,totalBytes:4096*MiB,files:10000});
 // Values the page's check refuses (ui-availability.js) never get here; were one to, the default holds.
 for(const value of[15,4097,'64',64.5,null])assert.equal(localFileLimits({localFilesMaxMb:value}).totalBytes,1024*MiB,String(value));
 for(const value of[15,10001,'64',64.5,null])assert.equal(localFileLimits({localFilesMaxFiles:value}).files,1000,String(value));
 assert.ok(Object.isFrozen(localFileLimits({localFilesMaxMb:64})));
});

test('a raised total or number of files lets in what the defaults refuse',async()=>{
 // The bounds read the stored records' sizes, so 1 GiB and 1,000 files are records here, without their bytes.
 const skin=skinBmp(),seeded=(count,size)=>{const model=memoryIndexedDB();for(let i=0;i<count;i++){const name=`Big ${i}.wav`,key=localFileKey('songz',name);model.data.files.set(key,{key,folder:'songz',name,id:'0'.repeat(64),size,stat});}return model.indexedDB;};
 const add=store=>store.put({folder:'skinz',name:'Sunset.bmp',bytes:skin,stat});
 let store=await openBrowserLocalFilesStore({indexedDB:seeded(32,32*MiB)});await refuses(add(store),'store-quota','1024');store.close();
 store=await openBrowserLocalFilesStore({indexedDB:seeded(32,32*MiB),configuration:{localFilesMaxMb:2048}});assert.equal(store.limits.totalBytes,2048*MiB);assert.equal((await add(store)).name,'Sunset.bmp');assert.equal((await store.list()).length,33);store.close();
 store=await openBrowserLocalFilesStore({indexedDB:seeded(1000,1)});await refuses(add(store),'store-count','1000');store.close();
 store=await openBrowserLocalFilesStore({indexedDB:seeded(1000,1),configuration:{localFilesMaxFiles:1200}});assert.equal((await add(store)).name,'Sunset.bmp');assert.equal((await store.list()).length,1001);store.close();
});

test('desktop Local Files accepts another import beyond the browser count and size budgets',async()=>{
 const model=memoryIndexedDB();
 for(let i=0;i<1001;i++){
  const name='File '+i+'.wav',key=localFileKey('songz',name);
  model.data.files.set(key,{key,folder:'songz',name,id:'0'.repeat(64),size:32*MiB,stat});
 }
 const store=await openBrowserLocalFilesStore({indexedDB:model.indexedDB,configuration:{desktopStorage:true}});
 try{assert.equal((await store.put({folder:'skinz',name:'Sunset.bmp',bytes:skinBmp(),stat})).name,'Sunset.bmp');}
 finally{store.close();}
});
test('a total lowered below what is stored deletes nothing: every file stays usable, and nothing is added until they fit',async()=>{
 const {t}=createBrowserI18n(),{indexedDB}=memoryIndexedDB(),songs=[0,1,2].map(i=>song(`Long ${i}.wav`,36,220+i*20)),skin=skinBmp(); //three songs of 6.1 MiB: 18.2 MiB
 const before=await openBrowserLocalFilesStore({indexedDB});for(const [i,bytes]of songs.entries())await before.put({folder:'songz',name:`Long ${i}.wav`,bytes,stat});before.close();
 const store=await openBrowserLocalFilesStore({indexedDB,configuration:{localFilesMaxMb:16}});assert.equal(store.limits.totalBytes,16*MiB);
 assert.deepEqual((await store.list()).map(r=>[r.name,r.size]),songs.map((b,i)=>[`Long ${i}.wav`,b.length]),'nothing is deleted');
 const {files,damaged}=await store.loadFiles();assert.equal(damaged.length,0);assert.deepEqual(files.map(f=>f.bytes),songs,'each loads, checked, as a starting game takes it');
 assert.deepEqual((await store.read(localFileKey('songz','Long 1.wav'))).bytes,songs[1]);
 await refuses(store.put({folder:'skinz',name:'Sunset.bmp',bytes:skin,stat}),'store-over','16');
 assert.equal(browserLocalFileRefusal(new LocalFileError('store-over','16'),t),'Your files take more than the 16 MB you can keep here. They all still work, but nothing more can be added until you delete some.');
 // What adds nothing is not refused: a backup of files already here, a rename.
 const entries=files.map(({key,folder,name,id,size,bytes,stat:times})=>({key,folder,name,id,size,bytes,stat:times}));
 assert.equal(await store.fits(entries),true);assert.deepEqual(await store.restoreFiles(entries),{imported:0,duplicates:3,kept:0,total:3});
 assert.equal((await store.rename({key:localFileKey('songz','Long 2.wav'),name:'Longer.wav'})).name,'Longer.wav');
 // Under the total again (12.1 MiB), a file is added.
 assert.equal(await store.remove(localFileKey('songz','Long 0.wav')),true);
 assert.equal((await store.put({folder:'skinz',name:'Sunset.bmp',bytes:skin,stat})).name,'Sunset.bmp');
 assert.deepEqual((await store.list()).map(r=>r.name),['Sunset.bmp','Long 1.wav','Longer.wav']);store.close();
});

test('under a total smaller than one file may be (32 MiB), a larger file is too large whatever is stored',async()=>{
 const {t}=createBrowserI18n(),store=await openBrowserLocalFilesStore({indexedDB:memoryIndexedDB().indexedDB,configuration:{localFilesMaxMb:16}}),bytes=song('Long Song.wav',101); //17 MiB
 await refuses(store.put({folder:'songz',name:'Long Song.wav',bytes,stat}),'too-large','16');assert.equal(browserLocalFileRefusal(new LocalFileError('too-large','16'),t),'It is larger than 16 MB.');
 assert.deepEqual(await store.list(),[]);store.close();
});

test('a number of files lowered below what is stored works the same way',async()=>{
 const {t}=createBrowserI18n(),{indexedDB}=memoryIndexedDB(),tune=i=>identifyLocalFile(`Tune ${i}.wav`,wav({seconds:0.02,hertz:200+i*10})).bytes,add=(store,i)=>store.put({folder:'songz',name:`Tune ${i}.wav`,bytes:tune(i),stat});
 const before=await openBrowserLocalFilesStore({indexedDB});for(let i=0;i<18;i++)await add(before,i);before.close();
 const store=await openBrowserLocalFilesStore({indexedDB,configuration:{localFilesMaxFiles:16}});
 assert.equal((await store.list()).length,18);assert.equal((await store.loadFiles()).files.length,18);
 await refuses(add(store,18),'store-count-over','16');
 assert.equal(browserLocalFileRefusal(new LocalFileError('store-count-over','16'),t),'You have more than the 16 files you can keep here. They all still work, but nothing more can be added until you delete some.');
 for(const i of[0,1])await store.remove(localFileKey('songz',`Tune ${i}.wav`));
 await refuses(add(store,18),'store-count','16'); //16 stored: at the limit
 await store.remove(localFileKey('songz','Tune 2.wav'));assert.equal((await add(store,18)).name,'Tune 18.wav');assert.equal((await store.list()).length,16);store.close();
});

test('a write the browser refuses for want of room changes nothing: the file stored before reads back whole, and a deletion goes through',async()=>{
 let full=false;const {t}=createBrowserI18n(),{indexedDB}=memoryIndexedDB({full:()=>full}),first=song('Rain.wav',1,220),second=song('Rain.wav',2,330),other=song('Wind.wav',1,440);
 const store=await openBrowserLocalFilesStore({indexedDB});
 try{
  for(const [name,bytes]of [['Rain.wav',first],['Wind.wav',other]])await store.put({folder:'songz',name,bytes,stat});
  full=true;
  // Replacing a song and adding one are refused with the browser's own reason, and neither leaves a trace.
  await refuses(store.put({folder:'songz',name:'Rain.wav',bytes:second,stat,replace:true}),'browser-quota','');
  await refuses(store.put({folder:'songz',name:'Calm.wav',bytes:second,stat}),'browser-quota','');
  assert.deepEqual((await store.list()).map(r=>[r.name,r.size]),[['Rain.wav',first.length],['Wind.wav',other.length]]);
  assert.deepEqual((await store.read(localFileKey('songz','Rain.wav'))).bytes,first,'the previous file reads back whole');
  assert.equal(browserLocalFileRefusal(new LocalFileError('browser-quota'),t),'This browser has no room left for it.');
  // A deletion adds nothing and is not refused; with room again the replacement is kept.
  assert.equal(await store.remove(localFileKey('songz','Wind.wav')),true);
  full=false;assert.equal((await store.put({folder:'songz',name:'Rain.wav',bytes:second,stat,replace:true})).size,second.length);
  assert.deepEqual((await store.read(localFileKey('songz','Rain.wav'))).bytes,second);assert.deepEqual((await store.list()).map(r=>r.name),['Rain.wav']);
 }finally{store.close();}
});

test('a backup with more local files, or larger ones, than this deployment keeps is refused whole, saying why',async()=>{
 const recording=()=>({async loadFiles(){return[];},async restoreFiles(e){return{imported:e.length,duplicates:0,kept:0,total:e.length};}}),stores={pets:recording(),playscenes:recording(),photos:recording(),uploads:recording()};
 const backup=async files=>{const store=await openBrowserLocalFilesStore({indexedDB:memoryIndexedDB().indexedDB});try{for(const [name,bytes]of files)await store.put({folder:'songz',name,bytes,stat});return(await exportBrowserPlayerBackup({...stores,localFiles:store})).file;}finally{store.close();}};
 const large=await backup([0,1,2].map(i=>[`Long ${i}.wav`,song(`Long ${i}.wav`,36,220+i*20)])),many=await backup(Array.from({length:20},(_,i)=>[`Tune ${i}.wav`,identifyLocalFile(`Tune ${i}.wav`,wav({seconds:0.02,hertz:200+i*10})).bytes]));
 const restore=async(file,configuration,options={})=>{const store=await openBrowserLocalFilesStore({indexedDB:memoryIndexedDB().indexedDB,configuration});let closed=false;try{return{result:await restoreBrowserPlayerBackup({...stores,...options,localFiles:store,file,beforeRestore:async()=>{closed=true;return true;}}),closed,stored:(await store.list()).length};}catch(error){return{error:error.message,closed,stored:(await store.list()).length};}finally{store.close();}};
 // Refused before the game closes, and nothing is written.
 assert.deepEqual(await restore(large,{localFilesMaxMb:16}),{error:'Its local files take 18.2 MB together, and this game keeps at most 16 MB of them.',closed:false,stored:0});
 assert.deepEqual(await restore(many,{localFilesMaxFiles:16}),{error:'It has 20 local files, and this game keeps at most 16 of them.',closed:false,stored:0});
 // In the page's words (i18n); the count, which this catalog leaves out, stays English.
 const i18n=createBrowserI18n({messages:{'restore.reason.localFileSize':'{size} MB over {limit} MB.'}});
 assert.deepEqual(await restore(large,{localFilesMaxMb:16},{i18n}),{error:'18.2 MB over 16 MB.',closed:false,stored:0});
 assert.deepEqual(await restore(many,{localFilesMaxFiles:16},{i18n}),{error:'It has 20 local files, and this game keeps at most 16 of them.',closed:false,stored:0});
 // Where the deployment keeps them, both restore whole.
 for(const [file,count] of [[large,3],[many,20]]){const {result,closed,stored}=await restore(file,{localFilesMaxMb:32,localFilesMaxFiles:20});assert.deepEqual([result.localFiles,closed,stored],[{imported:count,duplicates:0,kept:0,total:count},true,count]);}
});

test('desktop Restore accepts a library larger than the configured web file count',async()=>{
 const configuration={desktopStorage:true,localFilesMaxFiles:16};
 const open=()=>openBrowserLocalFilesStore({indexedDB:memoryIndexedDB().indexedDB,configuration});
 const source=await open(),target=await open(),empty={async loadFiles(){return[];},async restoreFiles(){return{imported:0,duplicates:0,kept:0,total:0};}};
 const stores={pets:empty,photos:empty,playscenes:empty,uploads:empty};
 try{
  const bytes=identifyLocalFile('Tune.wav',wav({seconds:0.01})).bytes;
  for(let i=0;i<17;i++)await source.put({folder:'songz',name:'Tune '+i+'.wav',bytes,stat});
  const {file}=await exportBrowserPlayerBackup({...stores,localFiles:source});
  await restoreBrowserPlayerBackup({...stores,localFiles:target,file});
  assert.equal((await target.list()).length,17);
 }finally{source.close();target.close();}
});
