import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
import {createBrowserNativePhotoPersistence,BROWSER_PHOTO_DIRECTORY} from '../web/browser-native-photo-storage.js';
// The durable store is real IndexedDB in tests/check_browser_native_photo.py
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
