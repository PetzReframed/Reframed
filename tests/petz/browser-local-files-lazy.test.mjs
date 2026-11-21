import test from 'node:test';import assert from 'node:assert/strict';
import {unzipSync,zipSync} from '../../web/vendor/fflate.js';
import {identifyLocalFile,checkLocalFile,checkLocalFileHead,checkStoredLocalFile,LOCAL_FILE_HEAD_BYTES,LocalFileError} from '../../web/petz/browser-local-files-types.js';
import {openBrowserLocalFilesStore,localFileKey} from '../../web/petz/browser-local-files-store.js';
import {createBrowserLocalFilesRuntime,listLocalFilesFolder} from '../../web/petz/browser-local-files-runtime.js';
import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserNativeReadFilePlatform} from '../../web/petz/browser-native-read-file-platform.js';
import {createBackupArchiveWriter,openBackupArchive,encodeBackupArchive,decodeBackupArchive} from '../../web/shared/browser-file-backup.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup} from '../../web/petz/browser-player-backup.js';
import {skinBmp,wav} from './local-files-fixture.mjs';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
// A large Local Files store: a game start in a worker reads a stored file only when the game opens it, and Back Up and
// Restore hold one file at a time. The store runs over an in-memory IndexedDB model (local-files-idb-model.mjs); a
// worker's FileReaderSync is stood in for by the Blobs' bytes, taken beforehand (Node has no synchronous Blob read).
const SKINZ='C:\\Petz\\Skinz',SONGZ='C:\\Petz\\Resource\\Songz',now={mtime:1,ctime:1};
const stored=(name,bytes)=>identifyLocalFile(name,bytes).bytes; //the form the store keeps
const verdict=work=>{try{work();return'ok';}catch(error){return error instanceof LocalFileError?'refused':'error: '+error;}};

test('a stored skin or song is judged by its header and size exactly as by the whole file',()=>{
 const down=skinBmp([7,8,9]);new DataView(down.buffer).setInt32(22,-600,true); //rows top-down
 const cases=[['skinz','Sunset.bmp',skinBmp()],['skinz','Down.bmp',down],['skinz','Tail.bmp',skinBmp([4,5,6],{trailing:999})],['skinz','Small.bmp',skinBmp([1,1,1],{width:64,height:64})],
  ['songz','Mono.wav',stored('Mono.wav',wav({seconds:0.05}))],['songz','Odd.wav',stored('Odd.wav',wav({seconds:0.0501}))],['songz','Stereo.wav',stored('Stereo.wav',wav({rate:44100,channels:2,bits:16,seconds:0.05}))],
  ['songz','Raw.wav',wav({seconds:0.05,extra:true})],['songz','Mod.wav',Uint8Array.of(0x4d,0x5a,0,0)],['songz','Cut.wav',stored('Cut.wav',wav({seconds:0.05})).slice(0,40)]];
 let compared=0;
 for(const [folder,name,bytes]of cases){
  // The file as stored, one byte shorter and one longer, and each of its first bytes changed in turn.
  const variants=[bytes,bytes.subarray(0,bytes.length-1),Uint8Array.from([...bytes,0])];
  for(let at=0;at<Math.min(bytes.length,LOCAL_FILE_HEAD_BYTES);at++){const changed=bytes.slice();changed[at]^=0x41;variants.push(changed);}
  for(const whole of variants){
   const full=verdict(()=>checkLocalFile(folder,name,whole));
   assert.equal(verdict(()=>checkLocalFileHead(folder,name,whole.subarray(0,LOCAL_FILE_HEAD_BYTES),whole.length)),full,`${name}, ${whole.length} bytes`);
   // The check of stored bytes gives the same verdict, and a refusal the whole check's reason.
   const code=work=>{try{work();return null;}catch(error){return error.code;}};
   assert.equal(code(()=>checkStoredLocalFile(folder,name,whole)),code(()=>checkLocalFile(folder,name,whole)),`${name}, ${whole.length} bytes`);compared++;
  }
 }
 assert.ok(compared>500);
 // A name the folder would not give, another folder, a folder whose files are read whole (breeds) are refused.
 for(const [folder,name]of [['skinz','Sunset.png'],['songz','mod_x.wav'],['catz','Sunset.bmp'],['area','Rain.wav'],['nowhere','Rain.wav']])assert.equal(verdict(()=>checkLocalFileHead(folder,name,skinBmp().subarray(0,64),skinBmp().length)),'refused',folder+' '+name);
});

test('the filesystem lists a lazily mounted file with its size and reads it once, when it is first opened or read',()=>{
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',SONGZ],currentDirectory:'C:\\Petz'}),song=Uint8Array.of(1,2,3,4,5),reads=[];
 fs.mountFile({path:SONGZ+'\\Song.wav',size:5,load:()=>{reads.push('song');return song;}});
 fs.mountFile({path:SONGZ+'\\Gone.wav',size:3,load:()=>{reads.push('gone');return null;}});
 fs.mountFile({path:SONGZ+'\\Short.wav',size:9,load:()=>{reads.push('short');return Uint8Array.of(1);}});
 fs.mountFile({path:SONGZ+'\\Kept.wav',bytes:Uint8Array.of(7,7),owned:true});
 assert.deepEqual(listLocalFilesFolder(fs,SONGZ),[{name:'Song.wav',size:5},{name:'Gone.wav',size:3},{name:'Short.wav',size:9},{name:'Kept.wav',size:2}],'listed in mount order with their sizes');
 assert.equal(fs.fileExists(SONGZ+'\\Song.wav'),true);assert.deepEqual(reads,[],'nothing is read by a listing');
 const files=createBrowserNativeReadFilePlatform({filesystem:fs}).hostServices,open=path=>files.createFileA(path,0x80000000,1,null,3,0,null);
 const handle=open(SONGZ+'\\song.WAV'),out=new Uint8Array(5),count={field0:0};
 assert.notEqual(handle,0xffffffff);assert.equal(files.readFile(handle,out,5,count,null),1);assert.equal(files.closeHandle(handle),1);assert.deepEqual(out,song);
 assert.deepEqual(fs.fileBytes(SONGZ+'\\Song.wav'),song);assert.equal(fs.hostServices.fclose(fs.hostServices.fopen(SONGZ+'\\Song.wav','rb')),0);assert.deepEqual(reads,['song'],'read once');
 assert.equal(isRuntimeFilesystemSnapshot(song),true,'kept without a copy');
 // A file whose bytes cannot be had opens as a missing file and is gone from its folder.
 assert.equal(open(SONGZ+'\\Gone.wav'),0xffffffff);assert.equal(fs.getLastError(),2);assert.equal(fs.fileExists(SONGZ+'\\Gone.wav'),false);
 assert.equal(fs.fileBytes(SONGZ+'\\Short.wav'),null);assert.equal(open(SONGZ+'\\Gone.wav'),0xffffffff);assert.deepEqual(reads,['song','gone','short']);
 assert.deepEqual(listLocalFilesFolder(fs,SONGZ).map(r=>r.name),['Song.wav','Kept.wav']);
 // owned: the given array is the file; a later mount replaces a lazy file without reading it; a removed one is not read.
 const kept=Uint8Array.of(7,7);fs.mountFile({path:SONGZ+'\\Owned.wav',bytes:kept,owned:true});assert.equal(isRuntimeFilesystemSnapshot(kept),true);
 fs.mountFile({path:SONGZ+'\\Late.wav',size:4,load:()=>{reads.push('late');return Uint8Array.of(1,1,1,1);}});fs.mountFile({path:SONGZ+'\\Late.wav',bytes:Uint8Array.of(2,2)});
 fs.mountFile({path:SONGZ+'\\Away.wav',size:4,load:()=>{reads.push('away');return Uint8Array.of(1,1,1,1);}});assert.equal(fs.removeFile(SONGZ+'\\Away.wav'),1);
 assert.deepEqual(fs.fileBytes(SONGZ+'\\Late.wav'),Uint8Array.of(2,2));assert.equal(open(SONGZ+'\\Away.wav'),0xffffffff);assert.deepEqual(reads,['song','gone','short']);
});

// A store with songs and a skin, as File > Local Files... keeps them; answers its model and the Blobs' bytes.
async function playerStore(files){
 const model=memoryIndexedDB(),store=await openBrowserLocalFilesStore({indexedDB:model.indexedDB});
 try{for(const [folder,name,bytes]of files)await store.put({folder,name,bytes,stat:now});}finally{store.close();}
 const bytesOf=new Map();for(const value of model.data.bytes.values())if(value instanceof Blob)bytesOf.set(value,await value.arrayBuffer());
 return{...model,bytesOf,open:()=>openBrowserLocalFilesStore({indexedDB:model.indexedDB})};
}
const library=()=>[['songz','Rain.wav',stored('Rain.wav',wav({seconds:0.05,hertz:300}))],['songz','Off.wav',stored('Off.wav',wav({seconds:0.05,hertz:400}))],['songz','Wind.wav',stored('Wind.wav',wav({rate:44100,channels:2,bits:16,seconds:0.05}))],['skinz','Sunset.bmp',skinBmp()]];
const gameFolders=()=>createBrowserRuntimeFilesystem({files:[{path:SONGZ+'\\Blinky.wav',bytes:Uint8Array.of(9)}],directories:['C:\\Petz',SKINZ],currentDirectory:'C:\\Petz'});

test('a start in a worker lists the skins and songs that are on and reads none of them until the game opens one',async()=>{
 const files=library(),player=await playerStore(files),asked=[],reads=[];
 assert.ok([...player.data.bytes.values()].every(value=>value instanceof Blob),'the store keeps each file as a Blob');
 const open=async()=>{const store=await player.open();return{...store,handles:keys=>{asked.push(...keys);return store.handles(keys);}};};
 const readSync=blob=>{reads.push(blob.size);return player.bytesOf.get(blob);},fs=gameFolders();
 const report=await createBrowserLocalFilesRuntime({filesystem:fs,open,off:['songz\\off.wav'],readSync}).start();
 assert.deepEqual(reads,[],'nothing is read at the start');assert.deepEqual(asked,['skinz\\sunset.bmp','songz\\rain.wav','songz\\wind.wav'],'a file that is off is never even looked at');
 assert.deepEqual(listLocalFilesFolder(fs,SONGZ),[{name:'Blinky.wav',size:1},{name:'Rain.wav',size:files[0][2].length},{name:'Wind.wav',size:files[2][2].length}]);
 assert.deepEqual(report.mounted.map(m=>m.name),['Sunset.bmp','Rain.wav','Wind.wav']);assert.deepEqual(report.hidden.map(h=>h.name),['Off.wav']);assert.deepEqual(report.failed,[]);
 // The game's first open reads the file, once; the bytes are the player's.
 assert.deepEqual(fs.fileBytes(SONGZ+'\\Rain.wav'),files[0][2]);assert.deepEqual(fs.fileBytes(SONGZ+'\\Rain.wav'),files[0][2]);assert.equal(reads.length,1,'one read: the song\'s stored form, its sound package');
 // On the page (no synchronous read) every file that is on is read at the start instead: the game finds the same.
 const page=gameFolders(),eager=await createBrowserLocalFilesRuntime({filesystem:page,open:player.open,off:['songz\\off.wav'],readSync:null}).start();
 assert.deepEqual(listLocalFilesFolder(page,SONGZ),listLocalFilesFolder(fs,SONGZ));assert.deepEqual(eager.mounted,report.mounted);
 for(const [folder,name,bytes]of files.filter(f=>f[1]!=='Off.wav')){const path=(folder==='skinz'?SKINZ:SONGZ)+'\\'+name;assert.deepEqual(page.fileBytes(path),bytes);assert.deepEqual(fs.fileBytes(path),bytes);}
});

test('a start leaves out a file whose record, size or header is wrong, and turns bytes stored as an array into a Blob',async()=>{
 const files=library(),player=await playerStore(files),bytes=player.data.bytes;
 // Rain: stored as an array, as before files were kept as Blobs. Wind: its header changed. Sunset: its Blob a byte short.
 for(const key of ['songz\\rain.wav','songz\\wind.wav'])delete player.data.files.get(key).packed; //rows as they were before songs were kept as sound packages
 bytes.set('songz\\rain.wav',files[0][2].slice());const wind=files[2][2].slice();wind[22]=6;bytes.set('songz\\wind.wav',new Blob([wind]));bytes.set('skinz\\sunset.bmp',new Blob([files[3][2].subarray(1)]));
 for(const value of bytes.values())if(value instanceof Blob)player.bytesOf.set(value,await value.arrayBuffer());
 const fs=gameFolders(),report=await createBrowserLocalFilesRuntime({filesystem:fs,open:player.open,readSync:blob=>player.bytesOf.get(blob)??null}).start();
 assert.deepEqual(report.failed,[{folder:'skinz',name:'Sunset.bmp',code:'stored'},{folder:'songz',name:'Wind.wav',code:'stored'}]);
 assert.deepEqual(report.mounted.map(m=>m.name),['Off.wav','Rain.wav']);assert.equal(fs.fileExists(SONGZ+'\\Wind.wav'),false);
 const converted=player.data.bytes.get('songz\\rain.wav');assert.ok(converted instanceof Blob,'kept as a Blob from now on');assert.deepEqual(new Uint8Array(await converted.arrayBuffer()),files[0][2]);
});

test('Back Up makes its ZIP of parts and Restore takes it a member at a time; a compressed ZIP and an earlier backup restore too',async()=>{
 const files=library(),player=await playerStore(files),recording=()=>({async loadFiles(){return[];},async restoreFiles(e){return{imported:e.length,duplicates:0,kept:0,total:e.length};}});
 const stores={pets:recording(),playscenes:recording(),photos:recording()},local=await player.open(),reads=[];
 const made=await exportBrowserPlayerBackup({...stores,localFiles:{...local,list:()=>local.list(),backupEntry:key=>{reads.push(key);return local.backupEntry(key);}}});local.close();
 assert.deepEqual(reads,['skinz\\sunset.bmp','songz\\off.wav','songz\\rain.wav','songz\\wind.wav'],'each file is read once');
 // A standard ZIP, the manifest first as before: any ZIP tool and the bounded reader of earlier backups read it.
 const members=unzipSync(new Uint8Array(await made.file.arrayBuffer()));
 assert.deepEqual(Object.keys(members),['backup.json','Local Files/Skinz/Sunset.bmp','Local Files/Songz/Off.wav','Local Files/Songz/Rain.wav','Local Files/Songz/Wind.wav']);
 assert.deepEqual(members['Local Files/Songz/Wind.wav'],files[2][2]);assert.equal(made.localFileBytes,files.reduce((n,f)=>n+f[2].length,0));
 const whole=await decodeBackupArchive(made.file,'backup.json',/^(?:backup\.json|Local Files\/[A-Za-z]+\/[^/]+)$/);assert.deepEqual(whole.members.get('Local Files/Skinz/Sunset.bmp'),files[3][2]);
 // Restored into another browser's store: the same bytes, kept as Blobs.
 const restore=async file=>{const target=memoryIndexedDB(),store=await openBrowserLocalFilesStore({indexedDB:target.indexedDB});try{const result=await restoreBrowserPlayerBackup({...stores,localFiles:store,file});const back=[];for(const [folder,name]of files)back.push((await store.read(localFileKey(folder,name))).bytes);return{result,back,blobs:[...target.data.bytes.values()].every(v=>v instanceof Blob)};}finally{store.close();}};
 for(const file of [made.file,new File([zipSync(members,{level:6})],'deflated.zip'),new File([encodeBackupArchive('backup.json',JSON.parse(new TextDecoder().decode(members['backup.json'])),Object.fromEntries(Object.entries(members).filter(([path])=>path!=='backup.json')))],'earlier.zip')]){
  const {result,back,blobs}=await restore(file);assert.deepEqual(result.localFiles,{imported:4,duplicates:0,kept:0,total:4},file.name);assert.deepEqual(back,files.map(f=>f[2]),file.name);assert.equal(blobs,true,file.name);
 }
});

test('the member-at-a-time reader refuses what the whole-archive reader refuses',async()=>{
 const paths=/^(?:backup\.json|Pets\/[^/]+)$/,good=encodeBackupArchive('backup.json',{a:1},{'Pets/a.pet':Uint8Array.of(1,2,3),'Pets/b.pet':Uint8Array.of(4,5)});
 const opened=await openBackupArchive(new File([good],'g.zip'),'backup.json',paths);
 assert.deepEqual(opened.manifest,{a:1});assert.deepEqual([...opened.members.keys()],['Pets/a.pet','Pets/b.pet']);assert.deepEqual(await opened.members.get('Pets/b.pet').read(),Uint8Array.of(4,5));
 assert.deepEqual(new Uint8Array(await opened.members.get('Pets/a.pet').blob().arrayBuffer()),Uint8Array.of(1,2,3),'a stored member is a slice of the file');
 const both=async(bytes,label)=>{const file=new File([bytes],'x.zip');let whole='ok',parts='ok';try{await decodeBackupArchive(file,'backup.json',paths);}catch(error){whole=error.message;}
  try{const archive=await openBackupArchive(file,'backup.json',paths);for(const member of archive.members.values())await member.read();}catch(error){parts=error.message;}
  assert.match(parts,/^Invalid file library backup: /,label);assert.match(whole,/^Invalid file library backup: /,label);};
 const at=(needle,from=0)=>{for(let i=from;i<good.length;i++)if(needle.every((b,j)=>good[i+j]===b))return i;return -1;},name=[...new TextEncoder().encode('Pets/a.pet')];
 await both(Uint8Array.from([0,...good]),'prefixed data');
 const local=good.slice();local[at(name)+5]^=1;await both(local,'a local name that is not the directory\'s');
 const data=good.slice();data[at(name)+name.length]^=0xff;await both(data,'a member whose CRC does not match');
 await both(good.slice(0,good.length-1),'cut short');
 await both(encodeBackupArchive('backup.json',{a:1},{'Pets/a.pet':Uint8Array.of(1)}).map((b,i,all)=>i===all.length-22+10||i===all.length-22+8?0xff:b),'an end record with ZIP64 counts');
 await assert.rejects(openBackupArchive(new File([good],'g.zip'),'backup.json',/^backup\.json$/),/unsafe, unexpected, or duplicate ZIP path/);
 // The writer checks what it is given.
 const writer=createBackupArchiveWriter();assert.throws(()=>writer.add('x',{blob:new Blob([Uint8Array.of(1)]),size:2,crc:0}),/stored size mismatch/);assert.throws(()=>writer.finish(),/archive size limit/);
});

test('a file read a piece at a time gives the SHA-256 WebCrypto gives and the CRC-32 of the whole',async()=>{
 const {createSha256,crc32,crc32Update,readBlobInPieces}=await import('../../web/shared/browser-file-backup.js');
 const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 let seed=7;const random=n=>Uint8Array.from({length:n},()=>(seed=(seed*1103515245+12345)>>>0)>>>24);
 for(const length of [0,1,3,55,56,63,64,65,119,120,127,128,1000,65536,1000003]){
  const bytes=random(length);
  for(const piece of [1,7,64,4096,1<<20]){
   const sha=createSha256();let crc=0;
   for(let at=0;at<length;at+=piece){sha.update(bytes.subarray(at,at+piece));crc=crc32Update(crc,bytes.subarray(at,at+piece));}
   assert.equal(sha.hex(),await hex(bytes),`SHA-256 of ${length} bytes in pieces of ${piece}`);assert.equal(crc,crc32(bytes),`CRC-32 of ${length} bytes in pieces of ${piece}`);
  }
  // From a Blob, through one reused buffer smaller than the file.
  const sha=createSha256();let crc=0,seen=0;await readBlobInPieces(new Blob([bytes]),piece=>{sha.update(piece);crc=crc32Update(crc,piece);seen+=piece.length;},4096);
  assert.deepEqual([seen,sha.hex(),crc],[length,await hex(bytes),crc32(bytes)],`${length} bytes from a Blob`);
 }
});
