// The parts of Back Up and Restore no game owns (web/shared/browser-backup-core.js): a game's settings keys as one
// set, the settings member's checks, an archive opened under a game's member rule with another game's backup told
// apart by its mark, and a backup's Local Files list checked against its members. Also the transfer window's
// non-modal form (web/shared/browser-player-transfer-panel.js), which Oddballz uses. Petz 5's own use of these is
// tests/petz/browser-player-backup.test.mjs and tests/petz/browser-player-transfer-panel.test.mjs.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBackupArchiveWriter,crc32,openBackupArchive} from '../../web/shared/browser-file-backup.js';
import {GAME_BACKUP_LIST,GAME_BACKUP_FORMATS,backupExactKeys,backupDigest,openGameBackupArchive,createBackupSettingsStore,backupSettingsBytes,readBackupSettingsMember,localFileBackupEntries} from '../../web/shared/browser-backup-core.js';
import {createBrowserPlayerTransferPanel} from '../../web/shared/browser-player-transfer-panel.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {BrowserRefusal,browserRefusalText} from '../../web/shared/browser-refusal.js';

const encode=value=>new TextEncoder().encode(JSON.stringify(value));
function archive(manifest,members={}){
 const writer=createBackupArchiveWriter();
 writer.add(GAME_BACKUP_LIST,{bytes:encode(manifest)});
 for(const [path,bytes] of Object.entries(members))writer.add(path,{bytes});
 return new File(writer.finish(),'backup.zip',{type:'application/zip'});
}
function memoryStorage(entries=[]){
 const values=new Map(entries);
 return{values,get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:key=>values.get(key)??null,setItem(key,value){values.set(key,String(value));},removeItem(key){values.delete(key);}};
}

test('opening a backup reuses ZIP metadata already read with the end record',async()=>{
 for(const size of [32,100000]){
  const payload=new Uint8Array(size).fill(37), source=archive({format:'mine'},{'data.bin':payload,'last.txt':encode('done')});
  const reads=[];
  class TrackedFile extends Blob {
   slice(start,end){reads.push([start,end]);return super.slice(start,end);}
  }
  const file=new TrackedFile([source]);
  const opened=await openBackupArchive(file,GAME_BACKUP_LIST,/^(backup\.json|data\.bin|last\.txt)$/);
  assert.deepEqual(opened.manifest,{format:'mine'});
  // The larger archive has two local headers before the tail: the manifest and data.bin.
  assert.equal(reads.length,size===32?1:4,JSON.stringify(reads));
  assert.equal(opened.manifestBytes.buffer.byteLength,opened.manifestBytes.length);
  const member=opened.members.get('data.bin');
  const first=await member.read();
  assert.deepEqual(first,payload);
  first[0]=0;
  assert.deepEqual(await member.read(),payload);
 }
});

test('a streamed ZIP descriptor is read at its offset within the cached tail',async()=>{
 // Move the CRC and sizes to a signed data descriptor. The streaming writer in
 // fflate 0.8.4 sets bit 3 only in the local header, which is an invalid fixture.
 const zip=Buffer.from(await archive({format:'mine'}).arrayBuffer());
 const directory=zip.readUInt32LE(zip.length-6),descriptor=Buffer.alloc(16);
 descriptor.writeUInt32LE(0x08074b50);
 zip.copy(descriptor,4,14,26);
 zip.fill(0,14,26);
 zip[6]|=8;
 zip.writeUInt32LE(directory+descriptor.length,zip.length-6);
 const open=()=>openBackupArchive(new Blob([zip.subarray(0,directory),descriptor,zip.subarray(directory)]),GAME_BACKUP_LIST,/^backup\.json$/);
 await assert.rejects(open(),/local\/central ZIP header mismatch/);
 zip[directory+8]|=8;
 const opened=await open();
 assert.deepEqual(opened.manifest,{format:'mine'});
 assert.equal(opened.members.size,0);
});

test('the marks of the games differ, and exact keys are exact',()=>{
 assert.deepEqual(GAME_BACKUP_FORMATS,{petz:'petz-player-backup',oddballz:'oddballz-player-backup',babyz:'babyz-player-backup'});assert.equal(GAME_BACKUP_LIST,'backup.json');
 assert.ok(backupExactKeys({b:1,a:2},['a','b']));
 for(const value of [{a:1},{a:1,b:2,c:3},null,[],'ab'])assert.equal(backupExactKeys(value,['a','b']),false);
});

test('a settings store reads a game\'s keys in key order and replaces them as one set',()=>{
 const storage=memoryStorage([['game.b','2'],['other.x','kept'],['game.a','1']]),store=createBackupSettingsStore(storage,key=>key.startsWith('game.'));
 assert.deepEqual(store.loadEntries(),[['game.a','1'],['game.b','2']]);
 assert.deepEqual(store.restoreEntries([['game.c','3']]),{keys:1});
 assert.deepEqual([...storage.values].sort(),[['game.c','3'],['other.x','kept']]);
 assert.throws(()=>createBackupSettingsStore({},()=>true),TypeError);
});

test('a settings write that fails puts the previous keys back',()=>{
 const storage=memoryStorage([['game.a','1'],['game.b','2'],['other.x','kept']]),set=storage.setItem.bind(storage);
 let refuse=true;
 storage.setItem=(key,value)=>{if(refuse&&key==='game.z'){refuse=false;throw Object.assign(Error('full'),{name:'QuotaExceededError'});}set(key,value);};
 const store=createBackupSettingsStore(storage,key=>key.startsWith('game.'));
 assert.throws(()=>store.restoreEntries([['game.y','9'],['game.z','8']]),/full/);
 assert.deepEqual([...storage.values].sort(),[['game.a','1'],['game.b','2'],['other.x','kept']]);
});

test('a settings member is checked against its row, its format and every pair',async()=>{
 const entries=[['game.a','1'],['game.b','2']],bytes=backupSettingsBytes('game-settings',entries),id=await backupDigest(bytes),row={id,size:bytes.length,keys:2};
 const options={format:'game-settings',accepts:key=>typeof key==='string'&&key.startsWith('game.')};
 assert.deepEqual(readBackupSettingsMember(row,bytes,id,options),entries);
 assert.throws(()=>readBackupSettingsMember(row,undefined,undefined,options),/missing or malformed entry/);
 assert.throws(()=>readBackupSettingsMember({...row,size:1},bytes,id,options),/missing or malformed entry/);
 assert.throws(()=>readBackupSettingsMember({...row,extra:1},bytes,id,options),/missing or malformed entry/);
 assert.throws(()=>readBackupSettingsMember(row,bytes,'0'.repeat(64),options),/missing or malformed entry/);
 assert.throws(()=>readBackupSettingsMember(row,bytes,id,{...options,format:'another'}),/not a supported settings list/);
 const bad=async list=>{const b=backupSettingsBytes('game-settings',list),i=await backupDigest(b);return()=>readBackupSettingsMember({id:i,size:b.length,keys:list.length},b,i,options);};
 assert.throws(await bad([['other.a','1']]),/malformed, foreign or duplicate key/);
 assert.throws(await bad([['game.a','1'],['game.a','2']]),/malformed, foreign or duplicate key/);
 assert.throws(await bad([['game.a',1]]),/malformed, foreign or duplicate key/);
 const text=new TextEncoder().encode('{not json'),textId=await backupDigest(text);
 assert.throws(()=>readBackupSettingsMember({id:textId,size:text.length,keys:1},text,textId,options),/not readable/);
});

test('an archive opens under the game\'s member rule, and another game\'s backup is refused by its mark',async()=>{
 const rule=/^(?:backup\.json|Mine\/[a-z.]+)$/,foreign=mark=>mark==='theirs'?'This is their backup.':null;
 const mine=await openGameBackupArchive(archive({format:'mine'},{'Mine/a.txt':encode(1)}),rule,foreign);
 assert.deepEqual(mine.manifest,{format:'mine'});assert.deepEqual([...mine.members.keys()],['Mine/a.txt']);
 // Their members do not pass this game's rule: the mark is read and the refusal says whose backup it is.
 await assert.rejects(openGameBackupArchive(archive({format:'theirs'},{'Theirs/a.txt':encode(1)}),rule,foreign),{message:'This is their backup.'});
 // Their backup may hold only members this rule allows: the mark still refuses it.
 await assert.rejects(openGameBackupArchive(archive({format:'theirs'},{'Mine/a.txt':encode(1)}),rule,foreign),{message:'This is their backup.'});
 // A mark that says nothing leaves the container's own refusal, unchanged.
 await assert.rejects(openGameBackupArchive(archive({format:'unknown'},{'Else/a.txt':encode(1)}),rule,foreign),/Invalid file library backup: unsafe, unexpected, or duplicate ZIP path\./);
 await assert.rejects(openGameBackupArchive(archive({},{'Else/a.txt':encode(1)}),rule,foreign),/unsafe, unexpected, or duplicate ZIP path/);
 await assert.rejects(openGameBackupArchive(new File([new Uint8Array(64)],'x.zip'),rule,foreign),/Invalid file library backup: missing ZIP end record\./);
 // A game may refuse every mark but its own, an absent one too.
 const strict=mark=>mark==='mine'?null:'Not mine.';
 await assert.rejects(openGameBackupArchive(archive({},{'Else/a.txt':encode(1)}),rule,strict),{message:'Not mine.'});
 await assert.rejects(openGameBackupArchive(archive({other:1}),rule,strict),{message:'Not mine.'});
 assert.deepEqual((await openGameBackupArchive(archive({format:'mine'}),rule,strict)).manifest,{format:'mine'});
});

test('a backup\'s local files are checked against their members before anything is written',async()=>{
 const song=Uint8Array.from({length:300},(_,i)=>i%251),other=Uint8Array.from({length:120},(_,i)=>(i*7)%256),id=await backupDigest(song),otherId=await backupDigest(other);
 const members=new Map([['Songs/a.wav',{blob:new Blob([song]),crc:crc32(song)}],['Songs/b.wav',{bytes:other}]]),read=async member=>members.get(member)??null;
 const checked=[];
 const options={limits:{files:4,totalBytes:1000},
  place:path=>path.startsWith('songs\\')&&path.length>6?{folder:'songs',name:path.slice(6),member:'Songs/'+path.slice(6)}:null,
  check:(folder,name,bytes)=>{checked.push(['whole',name,bytes.length]);if(name==='bad.wav')throw Object.assign(Error('no'),{code:'wave'});},
  checkHead:(folder,name,head,size)=>{checked.push(['head',name,head.length,size]);}};
 const entry=(path,bytesId,size)=>({id:bytesId,path,size,ctime:5,mtime:6});
 const entries=await localFileBackupEntries([entry('songs\\a.wav',id,300),entry('songs\\b.wav',otherId,120)],read,options);
 assert.deepEqual(entries.map(e=>[e.key,e.folder,e.name,e.id,e.size,e.stat,e.member,e.blob.size]),
  [['songs\\a.wav','songs','a.wav',id,300,{mtime:6,ctime:5},'Songs/a.wav',300],['songs\\b.wav','songs','b.wav',otherId,120,{mtime:6,ctime:5},'Songs/b.wav',120]]);
 // A stored member is judged by its first 64 bytes and its size, one read whole by the whole check.
 assert.deepEqual(checked,[['head','a.wav',64,300],['whole','b.wav',120]]);
 const refused=(list,message,reader=read,given=options)=>assert.rejects(localFileBackupEntries(list,reader,given),message);
 await refused(null,/missing or malformed entries/);
 await refused([{...entry('songs\\a.wav',id,300),extra:1}],/missing or malformed entries/);
 await refused([entry('songs\\a.wav','xyz',300)],/missing or malformed entries/);
 await refused([entry('songs\\a.wav',id,0)],/missing or malformed entries/);
 await refused([entry('elsewhere\\a.wav',id,300)],/a path this game does not keep/);
 await refused([entry('songs\\a.wav',id,300),entry('songs\\A.WAV',id,300)],/duplicate filenames/);
 await refused([entry('songs\\none.wav',id,300)],/do not match its backup\.json list/);
 await refused([entry('songs\\a.wav',id,299)],/size mismatch/);
 await refused([entry('songs\\a.wav',otherId,300)],/checksum mismatch/);
 await refused([entry('songs\\b.wav',id,120)],/checksum mismatch/);
 await refused([entry('songs\\a.wav',id,300)],/ZIP CRC mismatch/,async()=>({blob:new Blob([song]),crc:1}));
 await refused([{...entry('songs\\a.wav',id,300),ctime:1.5}],/malformed file times/);
 members.set('Songs/bad.wav',{bytes:other});
 await refused([entry('songs\\bad.wav',otherId,120)],/holds a file the game cannot use: bad\.wav \(wave\)/);
 await refused([entry('songs\\a.wav',id,300),entry('songs\\b.wav',otherId,120)],/keeps at most 1 of them/,read,{...options,limits:{files:1,totalBytes:1000}});
 await refused([entry('songs\\a.wav',id,300),entry('songs\\b.wav',otherId,120)],/keeps at most/,read,{...options,limits:{files:4,totalBytes:400}});
});

// The store's bounds are said in the page's words (i18n), else in the English catalog's; an entry the page's catalog
// leaves out stays English. Nothing is read before either refusal.
test('a backup\'s local files beyond the store\'s bounds are refused in the catalog\'s words',async()=>{
 const MiB=1048576,list=[{id:'a'.repeat(64),path:'songs\\a.wav',size:MiB,ctime:5,mtime:6},{id:'b'.repeat(64),path:'songs\\b.wav',size:MiB/2,ctime:5,mtime:6}];
 const options={place:()=>assert.fail('placed'),check(){},checkHead(){}},read=async()=>assert.fail('read');
 const refused=(limits,given,message)=>assert.rejects(localFileBackupEntries(list,read,{...options,limits,...given}),{message});
 const i18n=createBrowserI18n({messages:{'restore.reason.localFileCount':'{count} files; {limit} kept.'}});
 await refused({files:1,totalBytes:4*MiB},{},'It has 2 local files, and this game keeps at most 1 of them.');
 await refused({files:1,totalBytes:4*MiB},{},createBrowserI18n().t('restore.reason.localFileCount',{count:2,limit:1}));
 await refused({files:1,totalBytes:4*MiB},{i18n},'2 files; 1 kept.');
 await refused({files:4,totalBytes:MiB},{},'Its local files take 1.5 MB together, and this game keeps at most 1 MB of them.');
 await refused({files:4,totalBytes:MiB},{i18n},'Its local files take 1.5 MB together, and this game keeps at most 1 MB of them.');
});

// The transfer window on a small model of a page: elements with children, listeners and the two ways a dialog opens.
function page(){
 const doc={activeElement:null,adoptedStyleSheets:[],defaultView:{CSSStyleSheet:class{replaceSync(text){this.text=text;}},URL:{createObjectURL:()=>'blob:made',revokeObjectURL(){}}}};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,textContent:'',parentElement:null,opened:[],
  append(...children){for(const child of children)this.appendChild(child);},appendChild(child){child.parentElement=this;this.children.push(child);return child;},
  insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},
  remove(){const list=this.parentElement?.children;if(list)list.splice(list.indexOf(this),1);this.parentElement=null;},
  showModal(){this.open=true;this.opened.push('modal');},show(){this.open=true;this.opened.push('beside');},close(){this.open=false;},
  setAttribute(key,value){this.attributes[key]=value;},getAttribute(key){return this.attributes[key];},
  get isConnected(){return this===doc.root||Boolean(this.parentElement?.isConnected);},
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  focus(){doc.activeElement=this;}});
 doc.root=doc.createElement('main');
 const all=(node=doc.root,out=[])=>{for(const child of node.children){out.push(child);all(child,out);}return out;};
 return{doc,all,dialog:()=>doc.root.children.find(node=>node.tag==='dialog')};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('the transfer window opens beside a running game when asked, with the game\'s own sentences, and tells the page of its element',async()=>{
 const f=page(),seen=[],keys=[],t=key=>{keys.push(key);return key;};
 let made={file:{name:'made.zip'}},backups=0;const started=[],download=()=>f.all().find(node=>node.textContent==='transfer.download');
 const panel=createBrowserPlayerTransferPanel({container:f.doc.root,backup:async()=>{backups++;return made;},restore:async()=>false,i18n:{t},modal:false,onDialog:dialog=>seen.push(dialog),titles:{backup:'game.backup.title',restore:'game.restore.title',none:'game.backup.none'},
  download:(view,file)=>{started.push(file.name);return true;}});
 panel.open('backup');
 const dialog=f.dialog();
 assert.deepEqual(dialog.opened,['beside']);assert.deepEqual(seen,[dialog]);assert.equal(dialog.dataset.playerTransfer,'backup');
 assert.ok(keys.includes('game.backup.title'));assert.equal(keys.includes('backup.title'),false);
 // The backup is made when Download is pressed, not when the window opens; the page then starts the download.
 await settle();assert.deepEqual([backups,started],[0,[]]);
 download().fire('click');await settle();assert.deepEqual([backups,started],[1,['made.zip']]);
 dialog.fire('cancel');assert.equal(f.dialog(),undefined);
 // Nothing to back up: the game's sentence, not Petz 5's.
 made=false;panel.open('backup');download().fire('click');await settle();
 assert.ok(f.all().some(node=>node.textContent==='game.backup.none'));assert.equal(keys.includes('backup.none'),false);
 f.dialog().fire('cancel');
 // A restore that is refused opens the window again, beside the game as before.
 panel.open('restore');
 const again=f.dialog(),input=f.all().find(node=>node.tag==='input'),use=f.all().find(node=>node.textContent==='transfer.restoreReload');
 assert.ok(keys.includes('game.restore.title'));
 input.files=[{name:'backup.zip'}];input.fire('change');use.fire('click');assert.equal(again.open,false);
 await settle();
 assert.deepEqual(again.opened,['beside','beside']);assert.equal(again.open,true);
});

test('the transfer window is modal for a caller that asks nothing else, with Petz 5\'s sentences',async()=>{
 const f=page(),keys=[];
 const panel=createBrowserPlayerTransferPanel({container:f.doc.root,backup:async()=>false,restore:async()=>false,i18n:{t:key=>{keys.push(key);return key;}}});
 panel.open('backup');assert.deepEqual(f.dialog().opened,['modal']);
 f.all().find(node=>node.textContent==='transfer.download').fire('click');await settle();
 assert.ok(keys.includes('backup.title'));assert.ok(f.all().some(node=>node.textContent==='backup.none'));
 // A page may answer each time the window is shown (Oddballz: beside a running playpen, modal before its start).
 const g=page();let running=false;
 const asked=createBrowserPlayerTransferPanel({container:g.doc.root,backup:async()=>false,restore:async()=>false,i18n:{t:key=>key},modal:()=>!running});
 asked.open('restore');assert.deepEqual(g.dialog().opened,['modal']);g.dialog().fire('cancel');
 running=true;asked.open('restore');assert.deepEqual(g.dialog().opened,['beside']);
});

// A check that refuses a backup is a refusal of the catalog (web/shared/browser-refusal.js): its key and values, the
// English sentence it had before as its message and Error as its name, and the window's words where a window says it.
// A file's name stays as given, braces and markup too; an entry the window's catalog leaves out stays English; any
// other error is said as its message.
test('a check of a backup is a refusal of the catalog: the English sentence as before, said in the window\'s words',async()=>{
 const english=createBrowserI18n(),injected=createBrowserI18n({messages:{'restore.check.settings.entry':'Bad settings entry.','restore.check.localFiles.unusable':'Unusable: {name} [{code}]'}});
 let entry;try{readBackupSettingsMember({id:'x'},new Uint8Array(1),'x',{format:'game-settings',accepts:()=>true});}catch(error){entry=error;}
 assert.ok(entry instanceof BrowserRefusal);assert.deepEqual([entry.key,entry.values,entry.name],['restore.check.settings.entry',{},'Error']);
 assert.equal(entry.message,'Settings backup has a missing or malformed entry.');
 assert.equal(browserRefusalText(entry,english.t),entry.message);assert.equal(browserRefusalText(entry,injected.t),'Bad settings entry.');
 const song=Uint8Array.from({length:40},(_,i)=>i),id=await backupDigest(song),name='<b>{name}</b>.wav';
 const options={limits:{files:4,totalBytes:1000},place:path=>({folder:'songs',name:path.slice(6),member:'Songs/'+path.slice(6)}),check(){},checkHead(){}};
 const listed=extra=>[{id,path:'songs\\'+name,size:40,ctime:1,mtime:2,...extra}],read=async()=>({bytes:song});
 const unusable=await localFileBackupEntries(listed({}),read,{...options,check(){throw Object.assign(Error('no'),{code:'wave'});}}).catch(error=>error);
 assert.deepEqual([unusable.key,unusable.values],['restore.check.localFiles.unusable',{name,code:'wave'}]);
 assert.equal(unusable.message,'Local files backup holds a file the game cannot use: <b>{name}</b>.wav (wave).');
 assert.equal(browserRefusalText(unusable,injected.t),'Unusable: <b>{name}</b>.wav [wave]');
 const times=await localFileBackupEntries(listed({ctime:1.5}),read,options).catch(error=>error);
 assert.equal(times.key,'restore.check.localFiles.times');assert.equal(browserRefusalText(times,injected.t),'Local files backup has malformed file times.');
 const members=await localFileBackupEntries(listed({}),async()=>null,options).catch(error=>error);
 assert.equal(browserRefusalText(members,english.t),'Player backup files do not match its backup.json list.');
 assert.equal(browserRefusalText(Error('The browser said no.'),injected.t),'The browser said no.');assert.equal(browserRefusalText('plain',injected.t),'plain');
});

// The transfer window says a failure of Back Up and of Restore in its catalog's words in its status line.
test('the transfer window says a refusal in its catalog\'s words',async()=>{
 const {t}=createBrowserI18n({messages:{'restore.check.notBackup':'<i>Not a backup.</i>','backup.check.framePicture':'A damaged picture.'}});
 const f=page(),status=()=>f.all().find(node=>node.tag==='p'&&node.attributes.role==='status').textContent;
 const panel=createBrowserPlayerTransferPanel({container:f.doc.root,i18n:{t},backup:async()=>{throw new BrowserRefusal('backup.check.framePicture');},restore:async()=>{throw new BrowserRefusal('restore.check.notBackup');}});
 panel.open('backup');f.all().find(node=>node.textContent===t('transfer.download')).fire('click');await settle();
 assert.equal(status(),'A damaged picture.');f.dialog().fire('cancel');
 panel.open('restore');const input=f.all().find(node=>node.tag==='input'),use=f.all().find(node=>node.textContent===t('transfer.restoreReload'));
 input.files=[{name:'chosen.zip'}];input.fire('change');use.fire('click');await settle();
 assert.equal(status(),'<i>Not a backup.</i>');
});

// Every check of a backup and every sentence of the stores behind it names an entry of the catalog, and every such
// entry is named. The functions that check a backup's sections say no English sentence of their own.
test('every check of a backup and every store sentence names an entry of the catalog, and every such entry is named',()=>{
 const source=name=>readFileSync(new URL('../../web/'+name,import.meta.url),'utf8'),catalog=JSON.parse(source('content/ui-en.json'));
 const modules=['shared/browser-backup-core.js','petz/browser-player-backup.js','petz/browser-native-pet-storage.js','petz/browser-native-playscene-storage.js','petz/browser-native-upload-storage.js',
  'petz/browser-local-files-store.js','petz/browser-picture-storage.js','shared/browser-native-photo-storage.js','shared/browser-photo-encoding.js'];
 const named=new Set(modules.flatMap(name=>[...source(name).matchAll(/new BrowserRefusal\('([A-Za-z.]+)'/g)].map(m=>m[1])));
 assert.ok(named.size>70,'the refusals were found');
 for(const key of named)assert.equal(typeof catalog[key],'string',key);
 for(const key of Object.keys(catalog).filter(key=>/^(?:backup\.check|restore\.check|store)\./.test(key)))assert.ok(named.has(key),key+' is named');
 const sections=[['shared/browser-backup-core.js',['readBackupSettingsMember','localFileBackupEntries']],['petz/browser-native-pet-storage.js',['browserNativePetBackupEntries']],
  ['petz/browser-native-playscene-storage.js',['browserPlaysceneBackupEntries']],['petz/browser-native-upload-storage.js',['browserUploadBackupEntries']],['petz/browser-local-files-store.js',['browserLocalFileBackupEntries']],
  ['petz/browser-picture-storage.js',['browserPictureBackupEntries']],['shared/browser-native-photo-storage.js',['browserPhotoBackupEntries']]];
 for(const [name,functions] of sections)for(const fn of functions){
  const text=source(name),start=text.indexOf('function '+fn+'('),body=text.slice(start,text.indexOf('\n}\n',start));
  assert.ok(start>=0&&body.length>200,fn);assert.doesNotMatch(body,/Error\(['`]/,fn);
 }
});
