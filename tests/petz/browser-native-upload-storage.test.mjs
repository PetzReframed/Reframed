import test from 'node:test';import assert from 'node:assert/strict';
import {unzipSync} from '../../web/vendor/fflate.js';
import {encodeBackupArchive} from '../../web/shared/browser-file-backup.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserNativeUploadPersistence,browserUploadBackupEntries,BROWSER_UPLOAD_FOLDERS} from '../../web/petz/browser-native-upload-storage.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup} from '../../web/petz/browser-player-backup.js';
// The durable store is real IndexedDB in tests/petz/check_browser_native_uploads.py (an uploaded bitmap and sound return
// after a reload, and a backup round trip keeps them); here a recording store checks the startup restore, the commit
// and removal driver, the backup entries and the player backup's uploads section.
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const wav=tail=>Uint8Array.from([...'RIFF\x10\0\0\0WAVE'].map(c=>c.charCodeAt(0)).concat(tail));
const SOUNDS=BROWSER_UPLOAD_FOLDERS['Playscene Editor'];
function store(files=[]){const writes=[];let n=0;return{writes,async loadFiles(){return files;},
 async commit(write){writes.push(['commit',write.folder,write.name,write.expectedId]);const id=String(++n).repeat(64).slice(0,64);return{...write,key:write.folder+'\\'+write.name.toLowerCase(),id};},
 async remove(write){writes.push(['remove',write.folder,write.name,write.expectedId]);return true;}};}
const filesystem=()=>createBrowserRuntimeFilesystem({files:[{path:SOUNDS+'\\Bird1.wav',bytes:wav([1])}],directories:['C:\\Petz','C:\\Uploads'],currentDirectory:'C:\\Petz'});
const stored=async(folder,name,bytes)=>({folder,name,key:folder+'\\'+name.toLowerCase(),id:await sha(bytes),bytes,stat:{ctime:10,mtime:11},path:BROWSER_UPLOAD_FOLDERS[folder]+'\\'+name});

test('stored uploads return to C:\\Uploads and the Playscene Editor folder before startup; a shipped file is kept',async()=>{
 const fs=filesystem(),files=[await stored('Uploads','back.bmp',Uint8Array.of(0x42,0x4d,1)),await stored('Playscene Editor','Rain.wav',wav([2])),await stored('Playscene Editor','Bird1.wav',wav([9]))];
 await createBrowserNativeUploadPersistence({store:store(files),filesystem:fs});
 assert.deepEqual(fs.fileBytes('C:\\Uploads\\back.bmp'),Uint8Array.of(0x42,0x4d,1));assert.deepEqual(fs.fileBytes(SOUNDS+'\\Rain.wav'),wav([2]));
 assert.deepEqual(fs.fileBytes(SOUNDS+'\\Bird1.wav'),wav([1]));}); //never replaced

test('a picked file is committed (replacing its own earlier copy), and a file the game deletes is removed from the store',async()=>{
 const fs=filesystem(),s=store([await stored('Uploads','back.bmp',Uint8Array.of(1))]),kept=await createBrowserNativeUploadPersistence({store:s,filesystem:fs});
 const put=(path,bytes)=>{fs.mountFile({path,bytes,stat:{ctime:1,mtime:2}});kept.added(path,bytes,{ctime:1,mtime:2});};
 put('C:\\Uploads\\back.bmp',Uint8Array.of(2));put(SOUNDS+'\\Rain.wav',wav([3]));put('C:\\Uploads\\Cat.pet',Uint8Array.of(4));await kept.settled();
 assert.deepEqual(s.writes,[['commit','Uploads','back.bmp',await sha(Uint8Array.of(1))],['commit','Playscene Editor','Rain.wav',null],['commit','Uploads','Cat.pet',null]]);
 s.writes.length=0;fs.removeFile('C:\\Uploads\\back.bmp');fs.removeFile(SOUNDS+'\\Bird1.wav');await kept.settled(); //Bird1.wav was never stored
 assert.deepEqual(s.writes,[['remove','Uploads','back.bmp','1'.repeat(64)]]);
 assert.throws(()=>kept.added('C:\\Petz\\other.bmp',Uint8Array.of(1),{ctime:0,mtime:0}),/Uploads or Playscene Editor/);kept.dispose();});

test('backup entries name Uploads\\<name> or Resource\\Playscene Editor\\<name> with exact bytes; sounds must be RIFF/WAVE',async()=>{
 const bitmap=Uint8Array.of(0x42,0x4d,7),sound=wav([5]),files=new Map([[await sha(bitmap),bitmap],[await sha(sound),sound]]);
 const row=(path,bytes,id)=>({id,path,size:bytes.length,ctime:1,mtime:2});
 const entries=await browserUploadBackupEntries([row('Uploads\\back.bmp',bitmap,await sha(bitmap)),row('Resource\\Playscene Editor\\Rain.wav',sound,await sha(sound))],files);
 assert.deepEqual(entries.map(e=>[e.key,e.folder,e.name]),[['Uploads\\back.bmp','Uploads','back.bmp'],['Playscene Editor\\rain.wav','Playscene Editor','Rain.wav']]);
 await assert.rejects(browserUploadBackupEntries([row('Resource\\Area\\x.env',bitmap,await sha(bitmap))],files),/Upload backup paths/);
 await assert.rejects(browserUploadBackupEntries([row('Uploads\\a\\b.bmp',bitmap,await sha(bitmap))],files),/Upload backup paths/);
 await assert.rejects(browserUploadBackupEntries([row('Resource\\Playscene Editor\\back.wav',bitmap,await sha(bitmap))],files),/RIFF\/WAVE/);});

test('the player backup carries the uploads as Uploads/<name> and Playscene Editor/<name>; a backup without them still restores',async()=>{
 const bitmap=Uint8Array.of(0x42,0x4d,7),sound=wav([5]),calls=[];
 const recording=(kind,files)=>({async loadFiles(){return files;},async restoreFiles(entries){calls.push([kind,entries.map(e=>e.name)]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});
 const uploads=[{folder:'Uploads',name:'back.bmp',id:await sha(bitmap),bytes:bitmap,stat:{ctime:1,mtime:2}},{folder:'Playscene Editor',name:'Rain.wav',id:await sha(sound),bytes:sound,stat:{ctime:3,mtime:4}}];
 const stores={pets:recording('pets',[]),playscenes:recording('playscenes',[]),photos:recording('photos',[]),uploads:recording('uploads',uploads)};
 const backup=await exportBrowserPlayerBackup(stores);assert.equal(backup.uploads,2);
 const members=unzipSync(new Uint8Array(await backup.file.arrayBuffer())),manifest=JSON.parse(new TextDecoder().decode(members['backup.json']));
 assert.deepEqual(Object.keys(members),['backup.json','Uploads/back.bmp','Playscene Editor/Rain.wav']);assert.deepEqual(members['Uploads/back.bmp'],bitmap);
 assert.deepEqual(manifest.uploads.map(e=>[e.path,e.size,e.ctime,e.mtime]),[['Uploads\\back.bmp',3,1,2],['Resource\\Playscene Editor\\Rain.wav',sound.length,3,4]]);
 const result=await restoreBrowserPlayerBackup({...stores,file:backup.file});assert.deepEqual(result.uploads,{imported:2,duplicates:0,kept:0,total:2});assert.deepEqual(calls.at(-1),['uploads',['back.bmp','Rain.wav']]);
 // an older backup (no uploads section) restores, with an empty uploads result
 const {uploads:_,...older}=manifest;const old=new File([encodeBackupArchive('backup.json',older,{})],'old.zip');
 assert.deepEqual((await restoreBrowserPlayerBackup({...stores,file:old})).uploads,{imported:0,duplicates:0,kept:0,total:0});
 // without an uploads store the export and the restore result keep their earlier shape
 const {uploads:__,...plain}=stores;const earlier=await exportBrowserPlayerBackup(plain);assert.equal(earlier.uploads,undefined);
 assert.deepEqual(Object.keys(await restoreBrowserPlayerBackup({...plain,file:earlier.file})),['pets','playscenes','photos']);
 await assert.rejects(restoreBrowserPlayerBackup({...plain,file:backup.file}),/uploads store/);});
