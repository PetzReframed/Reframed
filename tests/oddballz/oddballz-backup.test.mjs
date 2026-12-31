// Oddballz's File > Back Up... and Restore... (web/oddballz/backup.js, with the rows and keys of web/oddballz/storage.js
// and the parts both games share, web/shared/browser-backup-core.js): what a backup holds and how a restore writes.
// A round trip of every kind of saved row, of a song the store keeps packed and one it keeps as its WAV, of photos and
// of the preferences; what is left out and what is never touched; both cross-game refusals; damaged archives refused
// before any write; a restore that fails between two stores; and a restore that the running playpen's leave-time save
// cannot cover. The game's database, the Local Files store and the browser's local storage are modelled
// (tests/shared/local-files-origin-model.mjs); the gallery's photo store is a small stand-in with the two calls a
// backup makes (its own behaviour is tests/petz/browser-native-photo-storage.test.mjs); the sound codec is the real
// one, on this thread. The page's part is tests/oddballz/oddballz-backup-page.test.mjs.
import test from 'node:test';import assert from 'node:assert/strict';
import {createBackupArchiveWriter,openBackupArchive} from '../../web/shared/browser-file-backup.js';
import {createBackupSettingsStore,backupDigest} from '../../web/shared/browser-backup-core.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {exportOddballzBackup,restoreOddballzBackup,oddballzBackupRowValid,oddballzBackupEmpty,oddballzBackupItems,oddballzBackupLeftOut,oddballzRestoreSaid,
 ODDBALLZ_BACKUP_FORMAT,ODDBALLZ_BACKUP_VERSION,ODDBALLZ_BACKUP_GAME_MEMBER,ODDBALLZ_BACKUP_SETTINGS_MEMBER} from '../../web/oddballz/backup.js';
import {ODDBALLZ_DATABASE,openOddballzStorage,readOddballzBackupRows,replaceOddballzBackupRows,oddballzBackupRowName,oddballzDatabaseExists,oddballzSettingsKey,oddballzSettingsBackupStore,oddballzRestoreNotice} from '../../web/oddballz/storage.js';
import {openOddballzLocalFilesStore,addOddballzLocalSong} from '../../web/oddballz/local-files-runtime.js';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {restoreBrowserPlayerBackup} from '../../web/petz/browser-player-backup.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {pcmWave,testKeeper,sha256,seedOldPopBoxSongs} from './oddballz-local-files-fixture.mjs';

const t=createBrowserI18n().t,i18n={t,list:names=>names.join(', ')};
const same=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
const settle=async()=>{for(let i=0;i<4;i++)await new Promise(resolve=>setImmediate(resolve));};
const encode=text=>new TextEncoder().encode(text),decode=bytes=>new TextDecoder().decode(bytes);
const ANY=/^[^\x00]+$/;
// One row of every kind the game keeps for a player (storage.js readCreatureProfiles).
const ROWS=()=>[
 {id:'brain/GRUB',brain:{events:Uint8Array.from({length:40},(_,i)=>i*3%256),responses:new Uint8Array(8),groups:Uint8Array.of(255,0,1),more:{deep:[1,'a',true,null]}}},
 {id:'egg-name/1/0',text:'Zoë'},
 {id:'egg-notes/GRUB',text:'likes\r\nfood'},
 {id:'paint/GRUB',paint:'3\r\n\r\n1 2\r\n\r\n\r\n'},
 {id:'paint/GRUB/TRANS',paint:'x',paintBallIds:[4,9]},
 {id:'pop-box/excluded',names:['\\SONGS\\QUIET.WAV']},
 {id:'slider/1/0',values:[[55,3],[56,11],[137,0],[-4,-2147483648]]},
 {id:'slider/2/5',values:[[1,1]]},
 {id:'toy/1',value:[3,-1,7]},
 {id:'toy/129',value:1.5},
 {id:'toy/40',value:'\\art\\back.bmp'},
 {id:'toy/43',value:false},
 {id:'toy/46',value:2},
];
const VERSION={id:'version',format:'oddballz-storage-v1',milestone:3};
async function putRows(indexedDB,rows){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open(ODDBALLZ_DATABASE,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('records',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 const tx=db.transaction('records','readwrite'),store=tx.objectStore('records');
 for(const row of rows)store.put(row);
 await new Promise(resolve=>{tx.oncomplete=resolve;});
 db.close();
}
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const gameRows=origin=>(origin.snapshot(name=>name===ODDBALLZ_DATABASE).databases[0]?.[1][0][1]??[]).sort(byId);
// A Windows bitmap as the photo checks know one: "BM", then the file's size.
const bitmap=(length,fill)=>{const bytes=new Uint8Array(length).fill(fill);bytes[0]=0x42;bytes[1]=0x4d;new DataView(bytes.buffer).setUint32(2,length,true);return bytes;};
const photo=async(name,bytes,time=1700000000)=>({name,id:await sha256(bytes),bytes,stat:{ctime:time,mtime:time+1}});
// The gallery's photo store as a backup uses it: none until made, loadFiles and restoreFiles (a stored name is kept).
function album(files=[]){
 const kept=new Map(files.map(file=>[file.name.toLowerCase(),file])),state={kept,made:files.length>0,fail:null,opened:0};
 state.photos={async open({create=false}={}){
  if(!state.made&&!create)return null;
  state.made=true;state.opened++;
  return{loadFiles:async()=>[...kept.values()].map(file=>({...file,bytes:file.bytes.slice()})),
   async restoreFiles(entries){
    if(state.fail)throw state.fail;
    let imported=0,duplicates=0,held=0;
    for(const entry of entries){
     const old=kept.get(entry.key);
     if(old){if(old.id===entry.id)duplicates++;else held++;continue;}
     kept.set(entry.key,{name:entry.name,id:entry.id,bytes:entry.bytes,stat:entry.stat});imported++;
    }
    return{imported,duplicates,kept:held,total:entries.length};
   },close(){}};
 }};
 return state;
}
// The stores of one browser, as backup-page.js hands them to backup.js.
function stores(origin,keeper,photos){
 return{game:{read:()=>readOddballzBackupRows({indexedDB:origin.indexedDB}),replace:rows=>replaceOddballzBackupRows(rows,{indexedDB:origin.indexedDB})},
  songs:{open:options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper,...options})},
  photos:photos.photos,settings:oddballzSettingsBackupStore(createBackupSettingsStore,{storage:origin.storage})};
}
const QUIET=()=>pcmWave({frames:4000,level:3}),BELL=()=>pcmWave({bits:8,frames:1,level:1});
// A browser with everything a player can have: every kind of row, a packed song and a plain one, a photo, preferences.
async function played(keeper){
 const origin=localFilesOrigin(),open=options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper,...options});
 await putRows(origin.indexedDB,[VERSION,...ROWS()]);
 await addOddballzLocalSong(open,'Quiet.wav',QUIET(),{time:10});
 await addOddballzLocalSong(open,'Bell.wav',BELL(),{time:20});
 origin.storage.setItem('oddballz.sound-output','{"music":0.5}');origin.storage.setItem('oddballz.check','kept');
 origin.storage.setItem('petz-port.voice','on');origin.storage.setItem('oddballzLeaveLog','[]');
 const photos=album([await photo('oddz0.bmp',bitmap(64,7))]);
 return{origin,photos,stores:stores(origin,keeper,photos)};
}
// Everything a browser holds, for "nothing was changed".
const everything=(origin,photos)=>({stored:origin.snapshot(),songs:origin.local()&&[...origin.local().files.values()].map(row=>[row.key,row.id]),photos:[...photos.kept].map(([key,file])=>[key,file.id]),album:photos.made});
// A backup taken apart and put together again, for the damaged ones.
async function apart(file){
 const {manifest,members}=await openBackupArchive(file,'backup.json',ANY),out=new Map();
 for(const [path,member] of members)out.set(path,await member.read());
 return{manifest,members:out};
}
function together({manifest,members}){
 const writer=createBackupArchiveWriter();
 writer.add('backup.json',{bytes:encode(JSON.stringify(manifest))});
 for(const [path,bytes] of members)writer.add(path,{bytes});
 return new File(writer.finish(),'backup.zip',{type:'application/zip'});
}
async function withGame(parts,text){
 const bytes=encode(text);parts.members.set(ODDBALLZ_BACKUP_GAME_MEMBER,bytes);
 parts.manifest.game={id:await backupDigest(bytes),size:bytes.length,rows:JSON.parse(text).rows.length};
}

test('a backup holds every saved row, the songs, the photos and the preferences, and a restore gives them all back',async()=>{
 const keeper=testKeeper(),a=await played(keeper);
 assert.deepEqual(a.origin.local().files.get('songs\\quiet.wav').packed,true,'the store keeps this song packed');
 assert.deepEqual(a.origin.local().files.get('songs\\bell.wav').plain,true,'and this one as its WAV');
 const before=everything(a.origin,a.photos);
 const made=await exportOddballzBackup({...a.stores,time:500});
 assert.deepEqual(everything(a.origin,a.photos),before,'a backup changes nothing');
 assert.match(made.file.name,/^oddballz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip$/);assert.equal(made.file.type,'application/zip');
 assert.deepEqual([made.rows,made.songs,made.songBytes,made.photos,made.settings,made.leftOut],[13,2,QUIET().length+BELL().length,1,2,{rows:0,songs:0}]);
 assert.equal(oddballzBackupEmpty(made),false);
 assert.equal(oddballzBackupItems(made,i18n),'your eggs and options, 2 songs, 1 photo, preferences');assert.equal(oddballzBackupLeftOut(made,i18n),'');
 // The archive: the list first, then one member for the rows, one for the preferences, one a song, one a photo.
 const {manifest,members}=await openBackupArchive(made.file,'backup.json',ANY);
 assert.deepEqual([...members.keys()].sort(),['Oddballz/Game/saved.json','Oddballz/Photos/oddz0.bmp','Oddballz/Settings/storage.json','Oddballz/Songs/Bell.wav','Oddballz/Songs/Quiet.wav']);
 assert.deepEqual(Object.keys(manifest),['format','version','game','songs','photos','settings']);
 assert.deepEqual([manifest.format,manifest.version],['oddballz-player-backup',1]);assert.deepEqual([ODDBALLZ_BACKUP_FORMAT,ODDBALLZ_BACKUP_VERSION],['oddballz-player-backup',1]);
 const game=await members.get(ODDBALLZ_BACKUP_GAME_MEMBER).read(),text=decode(game);
 assert.deepEqual(manifest.game,{id:await sha256(game),size:game.length,rows:13});
 // One row a line, in the order of their names, readable as it is; a byte table is hex.
 const lines=text.split('\n');
 assert.equal(lines[0],'{"format":"oddballz-saved-rows","version":1,"rows":[');assert.equal(lines.length,13+3);assert.deepEqual(lines.slice(-2),[']}','']);
 assert.equal(lines[1],'{"id":"brain/GRUB","brain":{"events":{"$bytes":"'+Array.from({length:40},(_,i)=>(i*3%256).toString(16).padStart(2,'0')).join('')+'"},"responses":{"$bytes":"0000000000000000"},"groups":{"$bytes":"ff0001"},"more":{"deep":[1,"a",true,null]}}},');
 assert.equal(lines[7],'{"id":"slider/1/0","values":[[55,3],[56,11],[137,0],[-4,-2147483648]]},');
 assert.deepEqual(JSON.parse(text).rows.map(row=>row.id),ROWS().map(row=>row.id));
 // The songs are the files a download gives: the WAVs, also for the one the store keeps packed.
 assert.ok(same(await members.get('Oddballz/Songs/Quiet.wav').read(),QUIET()));assert.ok(same(await members.get('Oddballz/Songs/Bell.wav').read(),BELL()));
 assert.deepEqual([...manifest.songs].sort((x,y)=>x.path<y.path?-1:1),[{id:await sha256(BELL()),path:'songs\\Bell.wav',size:BELL().length,ctime:20,mtime:20},{id:await sha256(QUIET()),path:'songs\\Quiet.wav',size:QUIET().length,ctime:10,mtime:10}]);
 assert.deepEqual(manifest.photos,[{id:await sha256(bitmap(64,7)),path:'Photos\\oddz0.bmp',size:64,ctime:1700000000,mtime:1700000001}]);
 const kept=await members.get(ODDBALLZ_BACKUP_SETTINGS_MEMBER).read();
 assert.deepEqual(JSON.parse(decode(kept)),{format:'oddballz-browser-settings',version:1,entries:[['oddballz.check','kept'],['oddballz.sound-output','{"music":0.5}']]});
 assert.deepEqual(manifest.settings,{id:await sha256(kept),size:kept.length,keys:2});

 // Another browser, with a game of its own: its rows and preferences are replaced, a name it has is kept.
 const b=localFilesOrigin(),photos=album([await photo('oddz7.bmp',bitmap(40,1))]),found=[];
 await putRows(b.indexedDB,[{...VERSION,milestone:9},{id:'slider/1/0',values:[[55,77],[90,1]]},{id:'slider/3/3',values:[[2,2]]},{id:'toy/46',value:5},{id:'egg-name/3/3',text:'Old'}]);
 b.storage.setItem('oddballz.old','gone');b.storage.setItem('petz-port.voice','theirs');
 const result=await restoreOddballzBackup({...stores(b,keeper,photos),file:made.file,beforeRestore:async holds=>{found.push(holds,gameRows(b).length);return true;}});
 // Asked once the archive is checked, with what it holds, while nothing is written.
 assert.deepEqual(found,[{rows:13,songs:2,photos:1,settings:2},5]);
 assert.deepEqual(result,{songs:{imported:2,duplicates:0,kept:0,total:2},photos:{imported:1,duplicates:0,kept:0,total:1},rows:13,settings:2});
 assert.equal(oddballzRestoreSaid(result,i18n),'Restored your eggs and options, 2 songs, 1 photo, preferences.');
 assert.deepEqual(gameRows(b),[...ROWS(),{...VERSION,milestone:9}].sort(byId),'the rows are the backup\'s, the version record this browser\'s');
 const store=await openOddballzLocalFilesStore({indexedDB:b.indexedDB,keeper,create:false});
 try{
  assert.deepEqual((await store.list()).map(row=>[row.key,row.name,row.id.length,row.size,row.stat]),[['songs\\bell.wav','Bell.wav',64,BELL().length,{mtime:20,ctime:20}],['songs\\quiet.wav','Quiet.wav',64,QUIET().length,{mtime:10,ctime:10}]]);
  assert.ok(same((await store.read('songs\\quiet.wav')).bytes,QUIET()));assert.ok(same((await store.read('songs\\bell.wav')).bytes,BELL()));
 }finally{store.close();}
 assert.equal(b.local().files.get('songs\\quiet.wav').packed,true,'packed again where it is restored');
 assert.deepEqual([...photos.kept.keys()].sort(),['oddz0.bmp','oddz7.bmp']);assert.ok(same(photos.kept.get('oddz0.bmp').bytes,bitmap(64,7)));
 assert.deepEqual(b.snapshot().keys,[['oddballz.check','kept'],['oddballz.sound-output','{"music":0.5}'],['petz-port.voice','theirs']]);
 // The game reads what was restored.
 const storage=await openOddballzStorage({indexedDB:b.indexedDB}),profiles=await storage.readCreatureProfiles();storage.close();
 assert.deepEqual([...profiles.integers].sort(),[['1/0/-4',-2147483648],['1/0/137',0],['1/0/55',3],['1/0/56',11],['2/5/1',1]]);
 assert.deepEqual(profiles.learned.get('GRUB'),ROWS()[0].brain);assert.ok(profiles.learned.get('GRUB').events instanceof Uint8Array);
 assert.deepEqual([...profiles.paint].sort(),[['GRUB','3\r\n\r\n1 2\r\n\r\n\r\n'],['GRUB/TRANS','x']]);
 assert.deepEqual([...profiles.toyOptions].sort((x,y)=>x[0]-y[0]),[[1,[3,-1,7]],[40,'\\art\\back.bmp'],[43,false],[46,2],[129,1.5]]);
 assert.deepEqual([profiles.excludedPopBoxTunes,[...profiles.eggNames],[...profiles.eggNotes]],[['\\SONGS\\QUIET.WAV'],[['1/0','Zoë']],[['GRUB','likes\r\nfood']]]);

 // The same backup again: nothing is doubled, and the page is told what was already there.
 const again=await restoreOddballzBackup({...stores(b,keeper,photos),file:made.file});
 assert.deepEqual([again.songs,again.photos],[{imported:0,duplicates:2,kept:0,total:2},{imported:0,duplicates:1,kept:0,total:1}]);
 assert.equal(oddballzRestoreSaid(again,i18n),'Restored your eggs and options, 0 songs, 0 photos, preferences. 3 items already stored under the same name were kept.');
 assert.deepEqual(gameRows(b),[...ROWS(),{...VERSION,milestone:9}].sort(byId));
});

test('a browser with nothing saved gives an empty backup and gets no database for the asking',async()=>{
 const origin=localFilesOrigin(),photos=album(),keeper=testKeeper();
 const made=await exportOddballzBackup(stores(origin,keeper,photos));
 assert.ok(oddballzBackupEmpty(made));assert.deepEqual([made.rows,made.songs,made.photos,made.settings],[0,0,0,0]);
 assert.deepEqual(origin.snapshot(),{keys:[],databases:[],caches:[]});assert.equal(origin.local(),null);assert.deepEqual([photos.made,photos.opened],[false,0]);
 const {manifest,members}=await openBackupArchive(made.file,'backup.json',ANY);
 assert.deepEqual(manifest,{format:'oddballz-player-backup',version:1,songs:[],photos:[]});assert.equal(members.size,0);
 assert.equal(await oddballzDatabaseExists(ODDBALLZ_DATABASE,{indexedDB:origin.indexedDB}),false);
 assert.equal(await oddballzDatabaseExists('petz-native.photos.v1',{indexedDB:origin.indexedDB}),false);
 assert.deepEqual(await readOddballzBackupRows({indexedDB:origin.indexedDB}),{rows:[],oldSongs:new Map()});assert.deepEqual(await readOddballzBackupRows({indexedDB:null}),{rows:[],oldSongs:new Map()});
 assert.deepEqual(origin.snapshot().databases,[]);
 // Restoring it changes nothing either: a backup without rows or preferences leaves this browser's as they are.
 await putRows(origin.indexedDB,[VERSION,{id:'toy/46',value:5}]);origin.storage.setItem('oddballz.check','mine');
 const result=await restoreOddballzBackup({...stores(origin,keeper,photos),file:made.file});
 assert.deepEqual(result,{songs:{imported:0,duplicates:0,kept:0,total:0},photos:{imported:0,duplicates:0,kept:0,total:0},rows:0,settings:0});
 assert.deepEqual(gameRows(origin),[{id:'toy/46',value:5},VERSION]);assert.deepEqual(origin.snapshot().keys,[['oddballz.check','mine']]);
 assert.equal(origin.local(),null);assert.equal(photos.made,false);
 assert.equal(await oddballzDatabaseExists(ODDBALLZ_DATABASE,{indexedDB:origin.indexedDB}),true);
});

test('a row the game cannot read is left out and counted, a row of another name is never touched, and an older build\'s songs are carried',async()=>{
 const keeper=testKeeper(),origin=localFilesOrigin(),photos=album();
 const odd=[{id:'slider/9/9',values:'nope'},{id:'slider/8/8',values:[[1,1],[1,2]]},{id:'brain/X',brain:{table:new Map()}},{id:'toy/999',value:1},{id:'toy/47',value:Infinity},{id:'egg-name/1/1',text:'A',extra:true}];
 for(const row of odd)assert.equal(oddballzBackupRowValid(row)&&row.id!=='brain/X',false,row.id);
 for(const row of ROWS())assert.ok(oddballzBackupRowValid(row),row.id);
 assert.deepEqual(['version','pop-box/imports','future/thing','slider/','',null].map(oddballzBackupRowName),[false,false,false,false,false,false]);
 const old=new Map([['\\songs\\OLD.WAV',new Blob([BELL()])],['\\songs\\BAD.WAV',new Blob([Uint8Array.of(1,2,3)])],['\\songs\\Quiet.wav',new Blob([BELL()])]]);
 await seedOldPopBoxSongs(origin.indexedDB,old);
 await putRows(origin.indexedDB,[VERSION,{id:'future/thing',x:1},{id:'toy/46',value:2},...odd]);
 await addOddballzLocalSong(options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper,...options}),'Quiet.wav',QUIET(),{time:10});
 const own=stores(origin,keeper,photos),made=await exportOddballzBackup({...own,time:500});
 assert.deepEqual([made.rows,made.songs,made.leftOut],[1,2,{rows:6,songs:1}]);
 assert.equal(oddballzBackupLeftOut(made,i18n),' 6 saved rows could not be read and are not in the backup. 1 old song could not be read and is not in the backup.');
 const {manifest,members}=await openBackupArchive(made.file,'backup.json',ANY);
 // The store's own song under a name wins over the old row's; the old song takes the times its move would give it.
 assert.deepEqual([...manifest.songs].sort((x,y)=>x.path<y.path?-1:1),[{id:await sha256(BELL()),path:'songs\\OLD.WAV',size:BELL().length,ctime:497,mtime:497},{id:await sha256(QUIET()),path:'songs\\Quiet.wav',size:QUIET().length,ctime:10,mtime:10}]);
 assert.ok(same(await members.get('Oddballz/Songs/OLD.WAV').read(),BELL()));
 assert.deepEqual(JSON.parse(decode(await members.get(ODDBALLZ_BACKUP_GAME_MEMBER).read())).rows,[{id:'toy/46',value:2}]);
 // Restored here: the rows of the player's names are the backup's alone; the others are as they were.
 const result=await restoreOddballzBackup({...own,file:made.file});
 assert.deepEqual([result.rows,result.songs],[1,{imported:1,duplicates:1,kept:0,total:2}]);
 const rows=gameRows(origin);
 assert.deepEqual(rows.map(row=>row.id),['future/thing','pop-box/imports','toy/46','version']);
 assert.deepEqual(rows[0],{id:'future/thing',x:1});assert.deepEqual([...rows[1].files.keys()],[...old.keys()]);
 assert.deepEqual([...origin.local().files.keys()].sort(),['songs\\old.wav','songs\\quiet.wav']);
});

test('the player\'s rows are replaced in one transaction, and only rows of the player\'s names are given',async()=>{
 const origin=localFilesOrigin(),log=[];
 await putRows(origin.indexedDB,[VERSION,...ROWS()]);
 // Every transaction this connection opens, by database and mode.
 const counted={...origin.indexedDB,open(name,version){
  const request=origin.indexedDB.open(name,version);let handler;
  Object.defineProperty(request,'onsuccess',{configurable:true,set(value){handler=value;},get(){return()=>{
   const db=request.result;
   if(db&&!db.counted){db.counted=true;const transaction=db.transaction.bind(db);db.transaction=(store,mode='readonly')=>{log.push([name,mode]);return transaction(store,mode);};}
   handler?.();
  };}});
  return request;
 }};
 assert.deepEqual(await replaceOddballzBackupRows([{id:'toy/46',value:9},{id:'slider/4/4',values:[[1,2]]}],{indexedDB:counted}),{rows:2,removed:13});
 assert.deepEqual(log,[[ODDBALLZ_DATABASE,'readwrite']]);
 assert.deepEqual(gameRows(origin),[{id:'slider/4/4',values:[[1,2]]},{id:'toy/46',value:9},VERSION]);
 const before=gameRows(origin);
 await assert.rejects(replaceOddballzBackupRows([{id:'version',format:'x'}],{indexedDB:origin.indexedDB}),TypeError);
 await assert.rejects(replaceOddballzBackupRows([{id:'toy/46',value:1},{id:'toy/46',value:2}],{indexedDB:origin.indexedDB}),TypeError);
 await assert.rejects(replaceOddballzBackupRows([],{indexedDB:null}),{name:'NotSupportedError'});
 assert.deepEqual(gameRows(origin),before);
 // A browser without the database gets it with the rows.
 const fresh=localFilesOrigin();
 await replaceOddballzBackupRows([{id:'toy/46',value:9}],{indexedDB:fresh.indexedDB});
 assert.deepEqual(gameRows(fresh),[{id:'toy/46',value:9}]);
});

test('the preferences a backup keeps are this game\'s keys alone, and the restore notice is said once',()=>{
 assert.deepEqual(['oddballz.sound-output','oddballz.check','oddballz.photos.v1','oddballz.','oddballz.Upper','oddballzLeaveLog','petz-port.voice','petz-native.application.v1:x',null].map(oddballzSettingsKey),[true,true,true,false,false,false,false,false,false]);
 const values=new Map([['oddballz.b','2'],['petz-port.voice','on'],['oddballz.a','1']]);
 const storage={get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:key=>values.get(key)??null,setItem(key,value){values.set(key,String(value));},removeItem(key){values.delete(key);}};
 assert.deepEqual(oddballzSettingsBackupStore(createBackupSettingsStore,{storage}).loadEntries(),[['oddballz.a','1'],['oddballz.b','2']]);
 assert.deepEqual(oddballzSettingsBackupStore(createBackupSettingsStore,{win:{localStorage:storage}}).loadEntries(),[['oddballz.a','1'],['oddballz.b','2']]);
 // A browser that denies its storage has no settings store.
 assert.equal(oddballzSettingsBackupStore(createBackupSettingsStore,{win:{get localStorage(){throw new DOMException('denied','SecurityError');}}}),null);
 const tab=new Map(),win={sessionStorage:{getItem:key=>tab.get(key)??null,setItem:(key,value)=>tab.set(key,String(value)),removeItem:key=>tab.delete(key)}};
 assert.equal(oddballzRestoreNotice(win).take(),null);
 assert.equal(oddballzRestoreNotice(win).leave('Restored.'),true);assert.deepEqual([...tab],[['oddballz.restore-notice','Restored.']]);
 assert.equal(oddballzRestoreNotice(win).take(),'Restored.');assert.equal(oddballzRestoreNotice(win).take(),null);
 oddballzRestoreNotice(win).leave('x'.repeat(4001));assert.equal(oddballzRestoreNotice(win).take(),null);
 const denied={get sessionStorage(){throw new DOMException('denied','SecurityError');}};
 assert.equal(oddballzRestoreNotice(denied).leave('Restored.'),false);assert.equal(oddballzRestoreNotice(denied).take(),null);
});

test('each game refuses the other\'s backup and says whose it is',async()=>{
 const keeper=testKeeper(),a=await played(keeper),made=await exportOddballzBackup(a.stores);
 const never=new Proxy({},{get:(_,name)=>name==='then'?undefined:()=>assert.fail('a store was used: '+String(name))});
 const petz=file=>restoreBrowserPlayerBackup({pets:never,playscenes:never,photos:never,uploads:never,settings:never,localFiles:never,framePictures:never,file,beforeRestore:()=>assert.fail('the game was closed')});
 await assert.rejects(petz(made.file),{message:'This is an Oddballz backup. Open File > Restore... in Oddballz.'});
 // An Oddballz backup with nothing in it has no member Petz 5's rule refuses: its mark refuses it all the same.
 const empty=await exportOddballzBackup(stores(localFilesOrigin(),keeper,album()));
 await assert.rejects(petz(empty.file),{message:'This is an Oddballz backup. Open File > Restore... in Oddballz.'});
 // The other way: a backup of Petz 5, with a file and without one; and an archive without a mark.
 const b=localFilesOrigin(),photos=album(),own=stores(b,keeper,photos),before=everything(b,photos);
 const oddballz=file=>restoreOddballzBackup({...own,file,beforeRestore:()=>assert.fail('the playpen was stopped')});
 const theirs={format:'petz-player-backup',version:1,pets:[],playscenes:[],photos:[]};
 for(const members of [new Map([['Pets/Rex.pet',Uint8Array.of(1,2,3)]]),new Map()])
  await assert.rejects(oddballz(together({manifest:theirs,members})),{message:'This is a Petz Reframed backup. Open File > Restore... in Petz Reframed.'});
 await assert.rejects(oddballz(together({manifest:{format:'babyz-player-backup',version:2},members:new Map()})),{message:'This is a Babyz Reframed backup. Open File > Restore in Babyz Reframed.'});
 await assert.rejects(oddballz(together({manifest:{version:1,pets:[],playscenes:[],photos:[]},members:new Map([['Pets/Rex.pet',Uint8Array.of(1,2,3)]])})),{message:'This file is not an Oddballz backup.'});
 await assert.rejects(oddballz(together({manifest:{format:'petz-file-library',version:1},members:new Map()})),{message:'This file is not an Oddballz backup.'});
 await assert.rejects(oddballz(new File([new Uint8Array(100)],'x.zip')),/Invalid file library backup: missing ZIP end record\./);
 assert.deepEqual(everything(b,photos),before);
});

test('a damaged or altered backup is refused before anything is written',async()=>{
 const keeper=testKeeper(),a=await played(keeper),made=await exportOddballzBackup(a.stores);
 const b=localFilesOrigin(),photos=album([await photo('oddz7.bmp',bitmap(40,1))]);
 await putRows(b.indexedDB,[VERSION,{id:'toy/46',value:5}]);b.storage.setItem('oddballz.old','mine');
 const before=everything(b,photos),own=stores(b,keeper,photos);
 const refused=async(file,message)=>{
  await assert.rejects(restoreOddballzBackup({...own,file,beforeRestore:()=>assert.fail('asked before the archive was good')}),message);
  assert.deepEqual(everything(b,photos),before,String(message));
 };
 const altered=async change=>{const parts=await apart(made.file);await change(parts);return together(parts);};
 const rows=parts=>JSON.parse(decode(parts.members.get(ODDBALLZ_BACKUP_GAME_MEMBER))).rows;
 const game=list=>JSON.stringify({format:'oddballz-saved-rows',version:1,rows:list});
 // The container: a byte of a song changed in place (its CRC-32 and its SHA-256 no longer match).
 const whole=new Uint8Array(await made.file.arrayBuffer()),song=QUIET(),at=whole.findIndex((_,i)=>i>100&&same(whole.subarray(i,i+44),song.subarray(0,44)));
 assert.ok(at>0);whole[at+200]^=255;
 await refused(new File([whole],'backup.zip'),/ZIP CRC mismatch|checksum mismatch/);
 await refused(new File([whole.subarray(0,whole.length-30)],'backup.zip'),/Invalid file library backup/);
 // The list: a newer format, another key, a section that is no list.
 await refused(await altered(parts=>{parts.manifest.version=2;}),/made by a newer Oddballz/);
 await refused(await altered(parts=>{parts.manifest.extra=true;}),/not a supported Oddballz backup/);
 await refused(await altered(parts=>{parts.manifest.version='1';}),/not a supported Oddballz backup/);
 await refused(await altered(parts=>{delete parts.manifest.songs;}),/not a supported Oddballz backup/);
 await refused(await altered(parts=>{parts.manifest.photos={};}),/Photo backup has missing or malformed entries/);
 // Members and the list must agree: one too many, one missing, one changed.
 await refused(await altered(parts=>{parts.members.set('Oddballz/Photos/extra.bmp',bitmap(20,2));}),/do not match its backup\.json list/);
 await refused(await altered(parts=>{parts.members.delete('Oddballz/Songs/Bell.wav');}),/do not match its backup\.json list/);
 await refused(await altered(parts=>{parts.members.delete(ODDBALLZ_BACKUP_GAME_MEMBER);}),/Saved eggs backup has a missing or malformed entry/);
 await refused(await altered(parts=>{delete parts.manifest.game;}),/do not match its backup\.json list/);
 await refused(await altered(parts=>{parts.members.set('Elsewhere/file.txt',Uint8Array.of(1));}),/unsafe, unexpected, or duplicate ZIP path/);
 await refused(await altered(parts=>{parts.manifest.game.id='0'.repeat(64);}),/Saved eggs backup has a missing or malformed entry/);
 await refused(await altered(parts=>{parts.members.set('Oddballz/Photos/oddz0.bmp',bitmap(64,8));}),/Photo backup has missing or malformed entries/);
 // The rows: every row must be one the game reads, once.
 await refused(await altered(async parts=>{const bytes=encode('{not json');parts.members.set(ODDBALLZ_BACKUP_GAME_MEMBER,bytes);parts.manifest.game={id:await backupDigest(bytes),size:bytes.length,rows:1};}),/Saved eggs backup is not readable/);
 await refused(await altered(parts=>withGame(parts,JSON.stringify({format:'another',version:1,rows:rows(parts)}))),/not a supported list of rows/);
 for(const bad of [{id:'version',format:'x'},{id:'slider/1/0',values:[[1,1.5]]},{id:'slider/1/0',values:[[1,1]],more:1},{id:'brain/GRUB',brain:{events:{$bytes:'zz'}}},{id:'brain/GRUB',brain:{$other:1}},
  {id:'toy/46',value:null},{id:'toy/7',value:1},{id:'paint/GRUB',paint:5},{id:'pop-box/excluded',names:[1]},{id:'egg-name/1/0',text:1},'row',null,[]])
  await refused(await altered(parts=>withGame(parts,game([...rows(parts).filter(row=>row.id!==bad?.id),bad]))),/Saved eggs backup has a malformed or duplicate row/);
 await refused(await altered(parts=>withGame(parts,game([...rows(parts),{id:'toy/46',value:3}]))),/Saved eggs backup has a malformed or duplicate row/);
 // A song the store would not keep, and one under a path of another place.
 await refused(await altered(async parts=>{const bytes=Uint8Array.of(1,2,3,4);parts.members.set('Oddballz/Songs/Bell.wav',bytes);Object.assign(parts.manifest.songs.find(entry=>entry.path==='songs\\Bell.wav'),{id:await backupDigest(bytes),size:4});}),/holds a file the game cannot use: Bell\.wav/);
 await refused(await altered(parts=>{parts.manifest.songs[0].path='elsewhere\\Bell.wav';}),/a path this game does not keep/);
 await refused(await altered(parts=>{parts.manifest.songs[0].size+=1;}),/size mismatch/);
 // Preferences of another game, and too many.
 const settings=async(parts,entries)=>{const bytes=encode(JSON.stringify({format:'oddballz-browser-settings',version:1,entries}));parts.members.set(ODDBALLZ_BACKUP_SETTINGS_MEMBER,bytes);parts.manifest.settings={id:await backupDigest(bytes),size:bytes.length,keys:entries.length};};
 await refused(await altered(parts=>settings(parts,[['petz-port.voice','on']])),/malformed, foreign or duplicate key/);
 await refused(await altered(parts=>settings(parts,Array.from({length:257},(_,i)=>['oddballz.k'+i,'v']))),/holds more than this game keeps/);
 // The stores a backup needs must be there before anything is written.
 await assert.rejects(restoreOddballzBackup({...own,settings:null,file:made.file,beforeRestore:()=>assert.fail('asked')}),/need this browser's settings storage/);
 await assert.rejects(restoreOddballzBackup({...own,photos:null,file:made.file,beforeRestore:()=>assert.fail('asked')}),/need the photo store/);
 await assert.rejects(restoreOddballzBackup({...own,songs:null,file:made.file,beforeRestore:()=>assert.fail('asked')}),/need File Manager storage/);
 assert.deepEqual(everything(b,photos),before);
 // And a "no" once the archive is good stops it with nothing changed.
 assert.equal(await restoreOddballzBackup({...own,file:made.file,beforeRestore:()=>false}),null);
 assert.deepEqual(everything(b,photos),before);
});

test('a restore that fails between two stores leaves each store whole: its old state or the backup\'s',async()=>{
 const keeper=testKeeper(),a=await played(keeper),made=await exportOddballzBackup(a.stores);
 const start=async()=>{
  const b=localFilesOrigin(),photos=album();
  await putRows(b.indexedDB,[VERSION,{id:'toy/46',value:5},{id:'slider/1/0',values:[[55,77]]}]);b.storage.setItem('oddballz.old','mine');
  return{b,photos,own:stores(b,keeper,photos),rows:[{id:'slider/1/0',values:[[55,77]]},{id:'toy/46',value:5},VERSION]};
 };
 const restored=[...ROWS(),VERSION].sort(byId),songs=['songs\\bell.wav','songs\\quiet.wav'];
 // 1. The songs cannot be written: no song, no photo, no row and no preference has changed.
 let s=await start();
 await assert.rejects(restoreOddballzBackup({...s.own,file:made.file,songs:{open:async options=>{const store=await s.own.songs.open(options);return options.create?{...store,restoreFiles:async()=>{throw Error('songs failed');}}:store;}}}),/songs failed/);
 assert.deepEqual([gameRows(s.b),[...s.photos.kept.keys()],s.b.snapshot().keys],[s.rows,[],[['oddballz.old','mine']]]);
 assert.deepEqual([...(s.b.local()?.files.keys()??[])],[]);
 // 2. The photos cannot be written: the songs are added, all of them; the rows and preferences are the old ones.
 s=await start();s.photos.fail=Error('photos failed');
 await assert.rejects(restoreOddballzBackup({...s.own,file:made.file}),/photos failed/);
 assert.deepEqual([[...s.b.local().files.keys()].sort(),gameRows(s.b),[...s.photos.kept.keys()],s.b.snapshot().keys],[songs,s.rows,[],[['oddballz.old','mine']]]);
 // 3. The rows cannot be written: songs and photos are added; every row and every preference is the old one.
 s=await start();
 await assert.rejects(restoreOddballzBackup({...s.own,file:made.file,game:{...s.own.game,replace:async()=>{throw Error('rows failed');}}}),/rows failed/);
 assert.deepEqual([[...s.b.local().files.keys()].sort(),gameRows(s.b),[...s.photos.kept.keys()],s.b.snapshot().keys],[songs,s.rows,['oddz0.bmp'],[['oddballz.old','mine']]]);
 // 4. A preference cannot be written: the rows are the backup's, all of them, and the preferences the old ones, all of them.
 s=await start();
 const set=s.b.storage.setItem.bind(s.b.storage);let refuse=true;
 s.b.storage.setItem=(key,value)=>{if(refuse&&key==='oddballz.sound-output'){refuse=false;throw Object.assign(Error('storage is full'),{name:'QuotaExceededError'});}set(key,value);};
 await assert.rejects(restoreOddballzBackup({...s.own,file:made.file}),/storage is full/);
 assert.deepEqual([[...s.b.local().files.keys()].sort(),gameRows(s.b),[...s.photos.kept.keys()],s.b.snapshot().keys],[songs,restored,['oddz0.bmp'],[['oddballz.old','mine']]]);
 // The same restore again completes what the failed one left.
 const result=await restoreOddballzBackup({...s.own,file:made.file});
 assert.deepEqual([result.songs.duplicates,result.photos.duplicates,result.rows,result.settings],[2,1,13,2]);
 assert.deepEqual(s.b.snapshot().keys,[['oddballz.check','kept'],['oddballz.sound-output','{"music":0.5}']]);
});

// A playpen that saves, as the page binds one (app.js bindOddballzCreatureProfiles): its checkpoint writes what is in
// play, at every leave.
function listeners(){
 const kept=new Map();
 return{addEventListener:(type,fn)=>kept.set(type,fn),removeEventListener:(type,fn)=>{if(kept.get(type)===fn)kept.delete(type);},fire:(type,event)=>kept.get(type)?.(event),has:type=>kept.has(type)};
}
async function playing(origin){
 const win=listeners(),doc=Object.assign(listeners(),{visibilityState:'visible'}),scene={},checkpoints=[];
 const retire=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:options=>openOddballzStorage({indexedDB:origin.indexedDB,...options}),
  onFailure:(key,error)=>assert.fail(key+' '+String(error)),
  checkpoint:options=>{checkpoints.push(options??null);void scene.writeCreatureProfile({tray:1,slot:0,values:[[55,99]],code:'GRUB'});void scene.writeToyOptions(new Map([[46,7]]));}});
 return{win,doc,scene,retire,checkpoints};
}

test('a restore made while the playpen runs is not covered by its leave-time save: the playpen saves once more, then writes nothing',async()=>{
 const keeper=testKeeper(),a=await played(keeper),made=await exportOddballzBackup(a.stores);
 const restored=[...ROWS(),VERSION].sort(byId);
 const start=async()=>{
  const b=localFilesOrigin(),photos=album();
  await putRows(b.indexedDB,[VERSION,{id:'slider/1/0',values:[[55,77],[90,1]]},{id:'toy/46',value:5}]);
  return{b,own:stores(b,keeper,photos),game:await playing(b)};
 };
 // Without the stop, the page's leave after a restore puts the playpen's stale row over the restored one.
 let s=await start();
 await restoreOddballzBackup({...s.own,file:made.file});
 assert.deepEqual(gameRows(s.b),restored);
 s.game.win.fire('pagehide',{persisted:false});await settle();
 assert.deepEqual(gameRows(s.b).find(row=>row.id==='slider/1/0'),{id:'slider/1/0',values:[[55,99],[90,1]]},'the hazard the stop is for');
 assert.equal(gameRows(s.b).find(row=>row.id==='toy/46').value,7);
 // With it (backup-page.js beforeRestore): the last save is made before the rows are replaced, and none after.
 s=await start();
 assert.equal(typeof s.game.retire.finish,'function');assert.equal(typeof s.game.retire.checkpointNow,'function');
 const result=await restoreOddballzBackup({...s.own,file:made.file,beforeRestore:()=>{s.game.retire.finish();return true;}});
 assert.equal(result.rows,13);assert.deepEqual(s.game.checkpoints,[null]);
 assert.deepEqual(gameRows(s.b),restored);
 assert.deepEqual([s.game.win.has('pagehide'),s.game.doc.has('visibilitychange')],[false,false]);
 s.game.win.fire('pagehide',{persisted:false});s.game.doc.visibilityState='hidden';s.game.doc.fire('visibilitychange');
 assert.equal(await s.game.scene.writeCreatureProfile({tray:1,slot:0,values:[[55,1000]],code:'GRUB'}),undefined);
 assert.equal(await s.game.scene.writeToyOptions(new Map([[46,9]])),false);
 s.game.retire.finish();s.game.retire.checkpointNow();s.game.retire.checkpointHidden();
 await settle();
 assert.deepEqual(s.game.checkpoints,[null]);assert.deepEqual(gameRows(s.b),restored);
 // A backup while the playpen runs asks it to save what is in play first, and the game goes on saving.
 s=await start();
 s.game.retire.checkpointNow();
 assert.deepEqual(s.game.checkpoints,[{continuing:true}]);
 const now=await exportOddballzBackup(s.own);
 const {members}=await openBackupArchive(now.file,'backup.json',ANY);
 assert.deepEqual(JSON.parse(decode(await members.get(ODDBALLZ_BACKUP_GAME_MEMBER).read())).rows,[{id:'slider/1/0',values:[[55,99],[90,1]]},{id:'toy/46',value:7}]);
 assert.ok(s.game.win.has('pagehide'));
 await s.game.scene.writeCreatureProfile({tray:1,slot:0,values:[[55,100]],code:'GRUB'});
 assert.deepEqual(gameRows(s.b).find(row=>row.id==='slider/1/0').values,[[55,100],[90,1]]);
 s.game.retire();
});
