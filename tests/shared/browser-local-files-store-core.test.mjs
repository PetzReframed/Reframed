// The Local Files store's shared core (web/shared/browser-local-files-store-core.js) with a table of kinds that is
// neither game's: what the core does by itself. Petz 5's tests (tests/petz/browser-local-files*.test.mjs,
// browser-container-form.test.mjs, browser-picture-keep.test.mjs, custom-breed-file.test.mjs) drive the same core
// through Petz 5's wrapper with Petz 5's kinds; here are the parts they do not reach: a database that is not made for
// the asking, a folder's own bounds, a store without a container form, and the core's small shared rules.
import test from 'node:test';import assert from 'node:assert/strict';
import {LOCAL_FILE_LIMITS,LOCAL_FILE_HEAD_BYTES,LocalFileError,localFileLimits,checkLocalFileBytes,localFilesOffOf,localFileOffKey,localFileNameWith,localWaveFile,localCompressedMusic,cleanLocalWave,checkLocalWaveHead} from '../../web/shared/browser-local-files-core.js';
import {openLocalFilesStoreCore,localFileKey,localFileKeyFolder,localFileDigest,localFileIdValid,localFileTimes} from '../../web/shared/browser-local-files-store-core.js';
import * as petzTypes from '../../web/petz/browser-local-files-types.js';
import * as petzStore from '../../web/petz/browser-local-files-store.js';
import {browserSoundKept} from '../../web/shared/browser-picture-keep.js';
import {crc32} from '../../web/shared/browser-file-backup.js';
import {localFilesOrigin} from './local-files-origin-model.mjs';
import {pcmWave,testKeeper,sha256,localFileCode} from '../oddballz/oddballz-local-files-fixture.mjs';

const NAME='check.local-files.v1',STAT={mtime:5,ctime:5};
// Two folders: notes (any bytes that do not begin with 0xff; kept as they are) and tunes (the same rule; sounds).
const check=(folder,name,bytes)=>{if(!['notes','tunes'].includes(folder))throw new LocalFileError('folder',folder);if(!(bytes instanceof Uint8Array)||!bytes.length||bytes[0]===0xff)throw new LocalFileError('stored','kind');return{kind:folder,name,bytes,info:{first:bytes[0]}};};
const kinds=(extra={})=>({kept:folder=>folder==='notes'||folder==='tunes',check,checkStored:check,checkHead:(folder,name,head)=>{check(folder,name,head);},pictured:()=>false,sounded:folder=>folder==='tunes',...extra});
const opener=(origin,keeper,extra,limits=LOCAL_FILE_LIMITS)=>(options={})=>openLocalFilesStoreCore({name:NAME,indexedDB:origin.indexedDB,limits,keeper,kinds:kinds(extra),...options});
const same=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
const stored=async(origin,key)=>new Uint8Array(await origin.local().bytes.get(key).arrayBuffer());

test('the core\'s names are the ones Petz 5\'s Local Files modules give under their own',()=>{
 for(const [name,value]of Object.entries({LOCAL_FILE_LIMITS,LOCAL_FILE_HEAD_BYTES,LocalFileError,localFileLimits,localFileOffKey}))assert.equal(petzTypes[name],value,name);
 assert.equal(petzStore.localFileKey,localFileKey);
 assert.equal(localFileKey('tunes','A Tune.WAV'),'tunes\\a tune.wav');assert.equal(localFileKeyFolder('tunes\\a tune.wav'),'tunes');assert.equal(localFileKeyFolder('nothing'),'');
 assert.equal(localFileIdValid('a'.repeat(64)),true);assert.equal(localFileIdValid('A'.repeat(64)),false);
 assert.deepEqual(localFileTimes({mtime:1,ctime:-2,other:3}),{mtime:1,ctime:-2});assert.throws(()=>localFileTimes({mtime:1.5,ctime:0}),localFileCode('stored','times'));
});

test('the core judges a file\'s bytes, name and song without knowing a game',()=>{
 assert.throws(()=>checkLocalFileBytes('text'),localFileCode('unreadable'));assert.throws(()=>checkLocalFileBytes(new Uint8Array(0)),localFileCode('empty'));
 assert.equal(checkLocalFileBytes(Uint8Array.of(1)),undefined);
 // The ending is the caller's; a path is dropped; the reserved pattern is the caller's too.
 assert.equal(localFileNameWith('C:\\fakepath\\My Tune.WAV','.wav'),'My Tune.wav');assert.equal(localFileNameWith('plain','.dat'),'plain.dat');
 assert.throws(()=>localFileNameWith('a?.wav','.wav'),localFileCode('name','characters'));assert.throws(()=>localFileNameWith('.wav','.wav'),localFileCode('name','empty'));
 assert.throws(()=>localFileNameWith('x'.repeat(101)+'.wav','.wav'),localFileCode('name','length'));assert.throws(()=>localFileNameWith('a.wav',undefined),localFileCode('name',''));
 assert.equal(localFileNameWith('mod_a.wav','.wav'),'mod_a.wav');assert.throws(()=>localFileNameWith('mod_a.wav','.wav',{reserved:/^mod_/i}),localFileCode('name','reserved'));
 // The off list: only lower-case plain names of folders the caller lets be switched.
 assert.deepEqual([...localFilesOffOf(['tunes\\a.wav','tunes\\B.wav','notes\\a.txt','tunes\\a/b.wav',7,'tunes'],folder=>folder==='tunes')],['tunes\\a.wav']);
 assert.equal(localFileOffKey('tunes','A.WAV'),'tunes\\a.wav');assert.equal(localFilesOffOf('tunes\\a.wav',()=>true).size,0);
 // A song: the samples in a new file with the 44-byte header; a file that already is one comes back equal.
 const plain=pcmWave({frames:100,level:7}),dressed=pcmWave({frames:100,level:7,list:true,pad:true}),made=cleanLocalWave(dressed);
 assert.equal(localWaveFile(dressed),true);assert.equal(localWaveFile(Uint8Array.of(1,2,3)),false);
 assert.ok(same(made.bytes,plain));assert.deepEqual(made.info,{channels:1,rate:8000,bits:16,seconds:100/8000});assert.ok(same(cleanLocalWave(plain).bytes,plain));
 assert.equal(checkLocalWaveHead(plain.subarray(0,LOCAL_FILE_HEAD_BYTES),plain.length),undefined);
 assert.throws(()=>checkLocalWaveHead(dressed.subarray(0,LOCAL_FILE_HEAD_BYTES),dressed.length),localFileCode('stored','head'));
 assert.throws(()=>cleanLocalWave(pcmWave({rate:4000})),localFileCode('wave-rate','4000'));assert.throws(()=>cleanLocalWave(pcmWave({frames:0})),localFileCode('wave-empty'));
 assert.equal(localCompressedMusic(Uint8Array.of(0x49,0x44,0x33,4),'.wav'),'MP3');assert.equal(localCompressedMusic(Uint8Array.of(1,2,3,4),'.ogg'),'Ogg');assert.equal(localCompressedMusic(Uint8Array.of(1,2,3,4),'.wav'),null);
});

test('a store that is only looked for makes no database; one that is opened to write does',async()=>{
 const origin=localFilesOrigin({name:NAME}),keeper=testKeeper(),open=opener(origin,keeper);
 await assert.rejects(open({create:false}),localFileCode('store','absent'));
 assert.equal(origin.local(),null,'looking made nothing');
 const store=await open();assert.deepEqual(await store.list(),[]);store.close();
 assert.ok(origin.local(),'opening to write made it');
 const again=await open({create:false});assert.deepEqual(await again.list(),[]);again.close();
 await assert.rejects(openLocalFilesStoreCore({name:NAME,indexedDB:null,limits:LOCAL_FILE_LIMITS,keeper,kinds:kinds()}),localFileCode('store','unavailable'));
 await assert.rejects(store.list(),localFileCode('store','closed'));
 keeper.close();
});

test('an opening another tab blocks is refused, and the late opening neither makes the database nor stays open',async()=>{
 const keeper=testKeeper();
 for(const late of ['upgrade','success']){
  let aborted=false,closed=false;
  // The browser says the opening is blocked, then, once the other tab let go, goes on: with the upgrade, or to the database.
  const indexedDB={open(){const request={};queueMicrotask(()=>{request.onblocked?.();queueMicrotask(()=>{
   request.result={createObjectStore:()=>assert.fail('a refused opening makes nothing'),close(){closed=true;}};
   if(late==='upgrade'){request.transaction={abort(){aborted=true;}};request.onupgradeneeded?.();request.error=Object.assign(Error('The upgrade was aborted.'),{name:'AbortError'});request.onerror?.({preventDefault(){}});}
   else request.onsuccess?.();
  });});return request;}};
  await assert.rejects(openLocalFilesStoreCore({name:NAME,indexedDB,limits:LOCAL_FILE_LIMITS,keeper,kinds:kinds()}),localFileCode('store','blocked'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual([aborted,closed],late==='upgrade'?[true,false]:[false,true],late);
 }
 keeper.close();
});

test('a file comes back as the bytes that were given; a sound is kept as its package where that is smaller, else as its file',async()=>{
 const origin=localFilesOrigin({name:NAME}),keeper=testKeeper(),store=await opener(origin,keeper)();
 const note=Uint8Array.of(1,2,3,4,5),quiet=pcmWave({frames:4000,level:3}),tiny=pcmWave({bits:8,frames:1,level:1});
 assert.ok((await keeper.pack(quiet)).packed,'the fixture packs smaller');assert.ok((await keeper.pack(tiny)).reason,'the fixture does not');
 const kept=await store.put({folder:'notes',name:'First.txt',bytes:note,stat:STAT});
 assert.deepEqual(kept,{key:'notes\\first.txt',folder:'notes',name:'First.txt',id:await sha256(note),size:5,stat:STAT});
 note[0]=9; // the caller's array is not the store's
 const read=await store.read('notes\\first.txt');assert.deepEqual([...read.bytes],[1,2,3,4,5]);assert.ok(read.blob instanceof Blob);
 // A packed sound: the record is the WAV's, the stored bytes are the package, a read rebuilds the WAV exactly.
 const song=await store.put({folder:'tunes',name:'Quiet.wav',bytes:quiet,stat:STAT});
 assert.deepEqual([song.packed,song.id,song.size],[true,await sha256(quiet),quiet.length]);
 const packed=await stored(origin,song.key);assert.equal(browserSoundKept(packed),true);assert.ok(packed.length<quiet.length);
 const back=await store.read(song.key);assert.ok(same(back.bytes,quiet));assert.equal(back.blob,null,'a package is not the file a backup takes');
 // One whose package is not smaller stays as its file and is marked as tried.
 const small=await store.put({folder:'tunes',name:'Tiny.wav',bytes:tiny,stat:STAT});
 assert.equal(small.packed,undefined);assert.equal(origin.local().files.get(small.key).plain,true);assert.ok(same(await stored(origin,small.key),tiny));
 assert.ok(same((await store.read(small.key)).bytes,tiny));
 assert.deepEqual((await store.list()).map(row=>row.key),['notes\\first.txt','tunes\\quiet.wav','tunes\\tiny.wav']);
 // The same name is refused, whatever its capitals, unless it is replaced; a refused file changes nothing.
 await assert.rejects(store.put({folder:'notes',name:'FIRST.TXT',bytes:Uint8Array.of(7),stat:STAT}),localFileCode('exists','FIRST.TXT'));
 await assert.rejects(store.put({folder:'notes',name:'Bad.txt',bytes:Uint8Array.of(0xff),stat:STAT}),localFileCode('stored','kind'));
 await assert.rejects(store.put({folder:'elsewhere',name:'a.txt',bytes:Uint8Array.of(1),stat:STAT}),localFileCode('folder','elsewhere'));
 assert.equal((await store.put({folder:'notes',name:'first.txt',bytes:Uint8Array.of(7),stat:STAT,replace:true})).name,'first.txt');
 assert.deepEqual([...(await store.read('notes\\first.txt')).bytes],[7]);
 // Rename and remove.
 assert.equal((await store.rename({key:'tunes\\quiet.wav',name:'Calm.wav'})).key,'tunes\\calm.wav');assert.equal(await store.read('tunes\\quiet.wav'),null);
 assert.ok(same((await store.read('tunes\\calm.wav')).bytes,quiet));
 await assert.rejects(store.rename({key:'tunes\\calm.wav',name:'Tiny.wav'}),localFileCode('exists','Tiny.wav'));
 assert.equal(await store.remove('tunes\\tiny.wav'),true);await assert.rejects(store.remove('tunes\\tiny.wav'),localFileCode('missing'));
 assert.deepEqual((await store.list()).map(row=>row.key),['notes\\first.txt','tunes\\calm.wav']);
 store.close();keeper.close();
});

test('a folder with bounds of its own is held to them inside the write, by its own files alone',async()=>{
 // Plain bytes stand for the files here (no folder is a sound's), so that only the bounds are at work.
 const origin=localFilesOrigin({name:NAME}),keeper=testKeeper(),flat={sounded:()=>false},bound={...flat,folderLimits:folder=>folder==='tunes'?{files:2,totalBytes:100}:null};
 const store=await opener(origin,keeper,bound)(),bytes=n=>new Uint8Array(n).fill(1);
 for(let i=0;i<5;i++)await store.put({folder:'notes',name:'n'+i+'.txt',bytes:bytes(60),stat:STAT}); // another folder's files do not count
 await store.put({folder:'tunes',name:'a.wav',bytes:bytes(40),stat:STAT});
 await assert.rejects(store.put({folder:'tunes',name:'b.wav',bytes:bytes(61),stat:STAT}),localFileCode('folder-quota',String(100/1048576)));
 await store.put({folder:'tunes',name:'b.wav',bytes:bytes(60),stat:STAT});
 await assert.rejects(store.put({folder:'tunes',name:'c.wav',bytes:bytes(1),stat:STAT}),localFileCode('folder-count','2'));
 // Taking the place of a stored file is not adding one.
 await store.put({folder:'tunes',name:'A.wav',bytes:bytes(30),stat:STAT,replace:true});
 assert.deepEqual((await store.list()).filter(row=>row.folder==='tunes').map(row=>[row.name,row.size]),[['A.wav',30],['b.wav',60]]);
 // Restore is held to them too, and says so before it writes.
 const entry={key:'tunes\\c.wav',folder:'tunes',name:'c.wav',id:await sha256(bytes(1)),size:1,stat:STAT,bytes:bytes(1)};
 await assert.rejects(store.fits([entry]),localFileCode('folder-count','2'));await assert.rejects(store.restoreFiles([entry]),localFileCode('folder-count','2'));
 store.close();
 // The same database opened without the folder's bounds (a move of files a player already has) takes it.
 const free=await opener(origin,keeper,flat)();
 assert.equal((await free.put({folder:'tunes',name:'c.wav',bytes:bytes(200),stat:STAT})).size,200);
 // The store's own bounds still hold, with their own codes.
 free.close();
 const tight=await opener(origin,keeper,flat,{...LOCAL_FILE_LIMITS,files:8})();
 await assert.rejects(tight.put({folder:'notes',name:'more.txt',bytes:bytes(1),stat:STAT}),localFileCode('store-count','8'));
 tight.close();keeper.close();
});

test('a file that fails its checks is named and left out, never deleted; a wrong package is never given as the file',async()=>{
 const origin=localFilesOrigin({name:NAME}),keeper=testKeeper(),open=opener(origin,keeper),store=await open();
 const one=pcmWave({frames:4000,level:1}),two=pcmWave({frames:4000,level:2});
 const a=await store.put({folder:'tunes',name:'one.wav',bytes:one,stat:STAT}),b=await store.put({folder:'tunes',name:'two.wav',bytes:two,stat:STAT});
 await store.put({folder:'notes',name:'note.txt',bytes:Uint8Array.of(4,5),stat:STAT});
 assert.equal(a.packed&&b.packed,true);
 // inspect answers what it is asked of every file of the folders, in key order.
 assert.deepEqual(await store.inspect(['tunes'],(found,entry)=>[entry.name,found.info.first]),[['one.wav',0x52],['two.wav',0x52]]);
 // Each record now holds the other's package: both are whole packages of real songs, and neither is this record's.
 const data=origin.local(),first=data.bytes.get(a.key);data.bytes.set(a.key,data.bytes.get(b.key));data.bytes.set(b.key,first);
 await assert.rejects(store.read(a.key),localFileCode('stored','checksum'));
 const loaded=await store.loadFiles();
 assert.deepEqual(loaded.files.map(file=>file.key),['notes\\note.txt']);
 assert.deepEqual(loaded.damaged,[{folder:'tunes',name:'one.wav',code:'stored'},{folder:'tunes',name:'two.wav',code:'stored'}]);
 await assert.rejects(store.inspect(['tunes'],found=>found.info.first),localFileCode('stored','checksum'));
 await assert.rejects(store.backupEntry(a.key),localFileCode('stored','checksum'));
 assert.equal((await store.list()).length,3,'nothing was deleted');
 // Put right again, a cut package is damage as well, and a codec that cannot run is not called damage.
 data.bytes.set(b.key,data.bytes.get(a.key));data.bytes.set(a.key,first);assert.ok(same((await store.read(a.key)).bytes,one));
 data.bytes.set(a.key,new Blob([new Uint8Array(await first.arrayBuffer()).subarray(0,first.size-9)]));
 assert.deepEqual((await store.loadFiles({folders:['tunes']})).damaged.map(row=>row.name),['one.wav']);
 data.bytes.set(a.key,first);store.close();
 const failing=await openLocalFilesStoreCore({name:NAME,indexedDB:origin.indexedDB,limits:LOCAL_FILE_LIMITS,keeper:{...keeper,unpack:async()=>{throw Error('no codec now');}},kinds:kinds()});
 await assert.rejects(failing.read(a.key),localFileCode('store','codec'));failing.close();
 // A record that is not one of this store's is named by records() and left where it is.
 data.files.set('notes\\odd.txt',{key:'notes\\odd.txt',folder:'notes',name:'odd.txt',id:'short',size:1,stat:STAT});
 const last=await open(),rows=await last.records();
 assert.deepEqual(rows.damaged,[{folder:'notes',name:'odd.txt',code:'stored'}]);assert.equal(rows.rows.length,3);
 last.close();keeper.close();
});

test('a backup entry is the file with its CRC-32, read whole where the kinds say so and by its head otherwise',async()=>{
 const origin=localFilesOrigin({name:NAME}),keeper=testKeeper(),quiet=pcmWave({frames:4000,level:3}),note=Uint8Array.of(9,8,7);
 const store=await opener(origin,keeper,{whole:folder=>folder==='tunes'})();
 const n=await store.put({folder:'notes',name:'note.txt',bytes:note,stat:STAT}),s=await store.put({folder:'tunes',name:'quiet.wav',bytes:quiet,stat:STAT});
 const plain=await store.backupEntry(n.key);assert.deepEqual([plain.name,plain.id,plain.size,plain.crc],['note.txt',n.id,3,crc32(note)]);assert.ok(same(new Uint8Array(await plain.blob.arrayBuffer()),note));
 const song=await store.backupEntry(s.key);assert.deepEqual([song.id,song.size,song.crc],[s.id,quiet.length,crc32(quiet)]);assert.ok(same(new Uint8Array(await song.blob.arrayBuffer()),quiet),'a backup takes the WAV, not the package');
 assert.equal(await store.backupEntry('notes\\none.txt'),null);
 // A plain file whose head no longer passes is refused by the head check; one whose bytes changed, by its content ID.
 origin.local().bytes.set(n.key,new Blob([Uint8Array.of(0xff,8,7)]));await assert.rejects(store.backupEntry(n.key),localFileCode('stored','kind'));
 origin.local().bytes.set(n.key,new Blob([Uint8Array.of(9,8,6)]));await assert.rejects(store.backupEntry(n.key),localFileCode('stored','checksum'));
 store.close();keeper.close();
});

test('a sound stored while the codec could not run is packed by a later conversion, and one that does not pack is tried once',async()=>{
 const origin=localFilesOrigin({name:NAME}),keeper=testKeeper(),quiet=pcmWave({frames:4000,level:3}),tiny=pcmWave({bits:8,frames:1,level:1});
 const without=await openLocalFilesStoreCore({name:NAME,indexedDB:origin.indexedDB,limits:LOCAL_FILE_LIMITS,keeper:{...keeper,pack:async()=>undefined},kinds:kinds()});
 const a=await without.put({folder:'tunes',name:'quiet.wav',bytes:quiet,stat:STAT}),b=await without.put({folder:'tunes',name:'tiny.wav',bytes:tiny,stat:STAT});
 await without.put({folder:'notes',name:'note.txt',bytes:Uint8Array.of(1),stat:STAT});
 assert.deepEqual([a.packed,origin.local().files.get(a.key).plain,origin.local().files.get(b.key).plain],[undefined,undefined,undefined]);
 assert.ok(same(await stored(origin,a.key),quiet));without.close();
 const store=await opener(origin,keeper)();await store.convert();
 const rows=origin.local().files;
 assert.equal(rows.get(a.key).packed,true);assert.equal(browserSoundKept(await stored(origin,a.key)),true);assert.equal(rows.get(a.key).id,await sha256(quiet));
 assert.deepEqual([rows.get(b.key).packed,rows.get(b.key).plain],[undefined,true]);assert.ok(same(await stored(origin,b.key),tiny));
 assert.deepEqual(Object.keys(rows.get('notes\\note.txt')).sort(),['folder','id','key','name','size','stat'],'a file that is no sound is left as it is');
 assert.ok(same((await store.read(a.key)).bytes,quiet));assert.ok(same((await store.read(b.key)).bytes,tiny));
 // A second pass has nothing to do.
 let packs=0;store.close();
 const counting=await openLocalFilesStoreCore({name:NAME,indexedDB:origin.indexedDB,limits:LOCAL_FILE_LIMITS,keeper:{...keeper,pack:async(...args)=>{packs++;return keeper.pack(...args);}},kinds:kinds()});
 await counting.convert();assert.equal(packs,0);counting.close();keeper.close();
});
