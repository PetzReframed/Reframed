import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserNativePhotoPersistence,createBrowserPhotoOutputClose,BROWSER_PHOTO_DIRECTORY} from '../../web/shared/browser-native-photo-storage.js';
// The durable store is real IndexedDB in tests/petz/check_browser_native_photo.py
// (a reload keeps the photo and the next one takes the next number); here a
// recording store checks the startup restore and the fclose commit driver.
const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const bmp=tail=>{const b=new Uint8Array(14+tail.length),d=new DataView(b.buffer);b.set([0x42,0x4d]);d.setUint32(2,b.length,true);b.set(tail,14);return b;};
function store(files=[]){const commits=[];let fail=null;return{commits,failNext:e=>{fail=e;},async loadFiles(){return files;},async commit(write){if(fail){const e=fail;fail=null;throw e;}commits.push(write);const id=String(commits.length).repeat(64).slice(0,64);return{...write,key:write.name.toLowerCase(),id,path:BROWSER_PHOTO_DIRECTORY+'\\'+write.name};}};}
const filesystem=onOutputClose=>createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz',onOutputClose});
const stored=(name,bytes,id)=>({path:BROWSER_PHOTO_DIRECTORY+'\\'+name,name,key:name.toLowerCase(),id:id.repeat(64),bytes,stat:{ctime:10,mtime:11}});
// 417b30/418900's free-name search: "rb" probes of <root>\PetzPix\petz<n>.bmp.
function freeName(h){for(let n=0;;n++){const f=h.fopen(z(`C:\\Petz\\PetzPix\\petz${n}.bmp`),z('rb'));if(!f)return n;h.fclose(f);}}
function write(h,name,bytes){const f=h.fopen(z('C:\\Petz\\PetzPix\\'+name),z('wb'));assert.ok(f);assert.equal(h.fwrite(bytes,1,bytes.length,f),bytes.length);return h.fclose(f);}

test('stored photos return to C:\\Petz\\PetzPix before startup, so the free-name search continues after them',async()=>{
 const fs=filesystem(),files=[stored('petz0.bmp',bmp([1]),'a'),stored('petz1.bmp',bmp([2,3]),'b')];
 await createBrowserNativePhotoPersistence({store:store(files),filesystem:fs});
 assert.ok(fs.directoryExists(BROWSER_PHOTO_DIRECTORY));
 assert.deepEqual(fs.fileBytes('C:\\Petz\\PetzPix\\petz1.bmp'),bmp([2,3]));
 assert.equal(freeName(fs.hostServices),2,'the next photo is petz2.bmp, not petz0.bmp');
 // An empty store mounts nothing and leaves the folder to the original's CreateDirectoryA.
 const empty=filesystem();await createBrowserNativePhotoPersistence({store:store(),filesystem:empty});
 assert.equal(empty.directoryExists(BROWSER_PHOTO_DIRECTORY),false);assert.equal(freeName(empty.hostServices),0);
});

test('closing a "wb" photo file commits its exact bytes in close order; a rewritten name names its prior content',async()=>{
 let persistence=null;const closed=[],fs=filesystem(file=>{closed.push(file.path);persistence.closed(file);}),s=store([stored('petz0.bmp',bmp([9]),'a')]);
 let clock=1700000000123;persistence=await createBrowserNativePhotoPersistence({store:s,filesystem:fs,now:()=>clock});
 const first=bmp([4,5,6]),second=bmp([7]);
 assert.equal(write(fs.hostServices,'petz1.bmp',first),0);clock+=5000;write(fs.hostServices,'petz0.bmp',second);
 await persistence.settled();
 assert.deepEqual(closed,['C:\\Petz\\PetzPix\\petz1.bmp','C:\\Petz\\PetzPix\\petz0.bmp']);
 assert.deepEqual(s.commits.map(c=>({name:c.name,bytes:[...c.bytes],stat:c.stat,expectedId:c.expectedId})),[
  {name:'petz1.bmp',bytes:[...first],stat:{ctime:1700000000,mtime:1700000000},expectedId:null},
  {name:'petz0.bmp',bytes:[...second],stat:{ctime:10,mtime:1700000005},expectedId:'a'.repeat(64)}]);
 // Files outside PetzPix are not photos.
 const f=fs.hostServices.fopen(z('C:\\Petz\\other.bmp'),z('wb'));fs.hostServices.fclose(f);await persistence.settled();assert.equal(s.commits.length,2);
});

test('a failed commit is reported once and stops later commits; settled() rejects with it',async()=>{
 let persistence=null;const failures=[],fs=filesystem(file=>persistence.closed(file)),s=store();
 persistence=await createBrowserNativePhotoPersistence({store:s,filesystem:fs,onFailure:e=>failures.push(e.message)});
 fs.createDirectory(BROWSER_PHOTO_DIRECTORY);s.failNext(Error('Photo save conflicts with a newer browser copy.'));
 write(fs.hostServices,'petz0.bmp',bmp([1]));write(fs.hostServices,'petz1.bmp',bmp([2]));
 await assert.rejects(persistence.settled(),/conflicts/);
 assert.deepEqual(failures,['Photo save conflicts with a newer browser copy.']);assert.equal(s.commits.length,0);
});
import {browserPhotoBackupEntries} from '../../web/shared/browser-native-photo-storage.js';
import {encodePhotoPng,encodePhotoGif} from '../../web/shared/browser-photo-encoding.js';
const photoDib=()=>{const b=new Uint8Array(44),v=new DataView(b.buffer);v.setUint32(0,40,true);v.setInt32(4,1,true);v.setInt32(8,1,true);v.setUint16(12,1,true);v.setUint16(14,24,true);b.set([19,87,233],40);return b;};
test('PNG/GIF backup validation retains exact encoded bytes and rejects extension spoofing, corruption and duplicate heads',async()=>{
 for(const[extension,encode]of[['png',encodePhotoPng],['gif',encodePhotoGif]]){
  const bytes=encode(photoDib()),id=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex'),entry={id,path:'PetzPix\\petz0.'+extension,size:bytes.length,ctime:12,mtime:13},files=new Map([[id,bytes]]);
  const rows=await browserPhotoBackupEntries([entry],files);assert.deepEqual(rows[0].bytes,bytes);assert.notEqual(rows[0].bytes,bytes);assert.equal(rows[0].name,'petz0.'+extension);
  await assert.rejects(browserPhotoBackupEntries([{...entry,path:'PetzPix\\petz0.bmp'}],files));
  await assert.rejects(browserPhotoBackupEntries([entry,{...entry,path:entry.path.toUpperCase().replace('PETZPIX','PetzPix')}],files),/duplicate/);
  const corrupt=bytes.slice();corrupt[0]^=1;await assert.rejects(browserPhotoBackupEntries([entry],new Map([[id,corrupt]])));
 }
});
test('encoded formats use ordinary persistence close ordering and restore alongside BMP names',async()=>{
 let p;const s=store(),fs=filesystem(file=>p.closed(file));p=await createBrowserNativePhotoPersistence({store:s,filesystem:fs});fs.createDirectory(BROWSER_PHOTO_DIRECTORY);
 const png=encodePhotoPng(photoDib()),gif=encodePhotoGif(photoDib());write(fs.hostServices,'petz0.png',png);write(fs.hostServices,'petz0.gif',gif);await p.settled();assert.deepEqual(s.commits.map(x=>x.name),['petz0.png','petz0.gif']);assert.deepEqual(s.commits.map(x=>x.bytes),[png,gif]);
 const restored=filesystem();await createBrowserNativePhotoPersistence({store:store([stored('petz0.png',png,'a'),stored('petz0.gif',gif,'b')]),filesystem:restored});assert.deepEqual(restored.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.png'),png);assert.deepEqual(restored.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.gif'),gif);assert.equal(freeName(restored.hostServices),0,'other formats do not consume BMP filenames');
});
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup} from '../../web/petz/browser-player-backup.js';
test('actual player ZIP export/restore preserves BMP, PNG and GIF files without pet changes',async()=>{
 const values=[['legacy.bmp',bmp([1,2,3])],['camera.png',encodePhotoPng(photoDib())],['postcard.gif',encodePhotoGif(photoDib())]],rows=[];
 for(const[name,bytes]of values)rows.push({name,bytes,id:Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex'),stat:{ctime:123,mtime:456}});
 const empty={loadFiles:async()=>[],restoreFiles:async entries=>{assert.deepEqual(entries,[]);return{added:0,skipped:0};}},restored=[];
 const archive=await exportBrowserPlayerBackup({pets:empty,playscenes:empty,photos:{loadFiles:async()=>rows}});assert.equal(archive.photos,3);
 await restoreBrowserPlayerBackup({pets:empty,playscenes:empty,photos:{restoreFiles:async entries=>{restored.push(...entries);return{added:entries.length,skipped:0};}},file:archive.file});
 assert.deepEqual(restored.map(x=>[x.name,x.bytes,x.stat]),rows.map(x=>[x.name,x.bytes,x.stat]));
});
test('native camera output close borrows encoded downloads and snapshots raw fallbacks synchronously',async()=>{
 const downloads=[],record=item=>downloads.push(item);
 let resolve,storage,copies=0;
 const notifications=[];
 const close=createBrowserPhotoOutputClose({closed(file){notifications.push(file.path);return storage;},onFileDownload:record,keeping:()=>false});
 const withoutStore=createBrowserPhotoOutputClose({closed:()=>undefined,onFileDownload:record,keeping:()=>false});
 const raw=Uint8Array.of(137,80,78,71);
 raw.slice=function(){copies++;return Uint8Array.prototype.slice.call(this);};
 const file=name=>({path:BROWSER_PHOTO_DIRECTORY+'\\'+name,bytes:raw});
 const jxl=Uint8Array.of(255,10,34);
 storage=new Promise(done=>{resolve=done;});close(file('petz0.JXL'));
 assert.deepEqual(notifications,[file('petz0.JXL').path]);
 raw.fill(99);resolve(jxl);await Promise.resolve();
 assert.deepEqual(downloads,[{name:'petz0.JXL',bytes:jxl}]);assert.equal(downloads[0].bytes,jxl);
 storage=Promise.resolve(null);close(file('failed.jxl'));await Promise.resolve();
 assert.equal(downloads.length,1);
 const encodedCopies=copies;
 raw.fill(7);withoutStore(file('fallback.jxl'));raw.fill(8);
 storage=Promise.resolve(jxl);close(file('petz1.png'));raw.fill(9);
 assert.equal(copies-encodedCopies,2);await Promise.resolve();
 assert.deepEqual(downloads.slice(1).map(d=>[d.name,[...d.bytes]]),[['fallback.jxl',[7,7,7,7]],['petz1.png',[8,8,8,8]]]);
 assert.equal(encodedCopies,0,'a pending encoded result needs no raw PNG copy on close');
});

// What closed() answers is what a postcard's Save hands to the computer (browser-native-application.js onOutputClose).
test('closed() answers the file as stored: for a .jxl the game wrote as PNG the JPEG XL file the store made, else the bytes; null when not stored',async()=>{
 const made=Uint8Array.of(0xff,0x0a,1,2,3),s=store(),commit=s.commit;s.commit=async write=>({...await commit(write),...(write.name.endsWith('.jxl')?{file:made}:{})});
 let p;const answers=[],fs=filesystem(file=>answers.push(p.closed(file)));p=await createBrowserNativePhotoPersistence({store:s,filesystem:fs});fs.createDirectory(BROWSER_PHOTO_DIRECTORY);
 const png=encodePhotoPng(photoDib()),old=bmp([5]);write(fs.hostServices,'petz0.jxl',png);write(fs.hostServices,'petz0.bmp',old);
 assert.deepEqual(await Promise.all(answers),[made,old]);assert.deepEqual(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.jxl'),made,'the game\'s folder holds the JPEG XL file');
 assert.equal(p.closed({path:'C:\\Petz\\other.bmp',bytes:old}),null,'not a photo');
 const failed=[],q=await createBrowserNativePhotoPersistence({store:s,filesystem:filesystem(),onFailure:e=>failed.push(e.message)});s.failNext(Error('Photo save failed.'));
 assert.equal(await q.closed({path:BROWSER_PHOTO_DIRECTORY+'\\petz1.jxl',bytes:png}),null);assert.deepEqual(failed,['Photo save failed.']);
});
