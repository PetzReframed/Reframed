import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
import {createBrowserNativePlayscenePersistence,BROWSER_PLAYSCENE_DIRECTORY} from '../web/browser-native-playscene-storage.js';
// The durable store is real IndexedDB in tests/check_browser_native_playscene_storage.py;
// here a recording store checks the restore and close-commit driver.
const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),SHIPPED='C:\\Petz\\Resource\\Area\\Kitchen.env';
const filesystem=(onOutputClose)=>createBrowserRuntimeFilesystem({files:[{path:SHIPPED,bytes:Uint8Array.of(77,90)}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz',onOutputClose});
function store(files=[]){const commits=[];let fail=null;return{commits,failNext:e=>{fail=e;},async loadFiles(){return files;},async commit(write){if(fail){const e=fail;fail=null;throw e;}commits.push(write);const id=String(commits.length).repeat(64).slice(0,64);return{...write,id,path:BROWSER_PLAYSCENE_DIRECTORY+'\\'+write.name};}};}
function save(fs,path,bytes){const h=fs.hostServices,out=h.constructNativeEditorFileOutput(z(path),0x82,h.getNativePetSaveFileOpenProtection(),1);h.writeNativeEditorFileOutput(out,bytes,bytes.length);h.closeNativeEditorFileOutput(out);h.destroyNativeEditorFileOutput(out);}

test('binary ofstream close reports its published bytes once; a failed open reports nothing',()=>{
 const closed=[],fs=filesystem(file=>closed.push(file)),h=fs.hostServices,prot=h.getNativePetSaveFileOpenProtection();
 const out=h.constructNativeEditorFileOutput(z('C:\\Petz\\Resource\\Area\\A.env'),0x82,prot,1);h.writeNativeEditorFileOutput(out,Uint8Array.of(1,2),2);assert.equal(closed.length,0);
 h.closeNativeEditorFileOutput(out);h.destroyNativeEditorFileOutput(out);assert.deepEqual(closed.map(f=>[f.path,[...f.bytes]]),[['C:\\Petz\\Resource\\Area\\A.env',[1,2]]]);
 const missing=h.constructNativeEditorFileOutput(z('C:\\Petz\\None\\B.env'),0x82,prot,1);h.destroyNativeEditorFileOutput(missing);assert.equal(closed.length,1);
});

test('restore mounts stored playscenes in ordinal order before the scan and never replaces a shipped module',async()=>{
 const fs=filesystem(),files=[{path:'C:\\Petz\\Resource\\Area\\Browser Garden.env',name:'Browser Garden.env',key:'browser garden.env',id:'a'.repeat(64),bytes:Uint8Array.of(0,0,0,5),stat:{ctime:10,mtime:11}},{path:SHIPPED,name:'Kitchen.env',key:'kitchen.env',id:'b'.repeat(64),bytes:Uint8Array.of(0,0,0,5),stat:{ctime:1,mtime:1}},{path:'C:\\Petz\\Resource\\Area\\\x80.env',name:'\u20ac.env',key:'\u20ac.env',id:'c'.repeat(64),bytes:Uint8Array.of(9),stat:{ctime:2,mtime:3}}];
 await createBrowserNativePlayscenePersistence({store:store(files),filesystem:fs});
 const out=new Uint8Array(320),h=fs.hostServices,names=[],search=h.findFirstFileA('C:\\Petz\\Resource\\Area\\*.env',out),name=()=>String.fromCharCode(...out.subarray(44,out.indexOf(0,44)));names.push(name());while(h.findNextFileA(search,out))names.push(name());h.findClose(search);
 assert.deepEqual(names,['Kitchen.env','Browser Garden.env','\x80.env']);
 assert.deepEqual([...h.constructNativePetSaveFileInput(z(SHIPPED),0xa1,0x1a4,1).copyOriginal()],[77,90]);
 assert.deepEqual([...h.constructNativePetSaveFileInput(z('C:\\Petz\\Resource\\Area\\Browser Garden.env'),0xa1,0x1a4,1).copyOriginal()],[0,0,0,5]);
});

test('an empty store restores nothing and does not create the directory',async()=>{
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});
 await createBrowserNativePlayscenePersistence({store:store(),filesystem:fs});assert.equal(fs.directoryExists(BROWSER_PLAYSCENE_DIRECTORY),false);
});

test('each closed Resource\\Area .env is committed in order with its prior content and creation time',async()=>{
 let persistence;const fs=filesystem(file=>persistence.closed(file)),s=store([{path:'C:\\Petz\\Resource\\Area\\Old.env',name:'Old.env',key:'old.env',id:'d'.repeat(64),bytes:Uint8Array.of(0,0,0,5),stat:{ctime:-5,mtime:7}}]);let clock=2000_000;
 persistence=await createBrowserNativePlayscenePersistence({store:s,filesystem:fs,now:()=>clock});
 save(fs,'C:\\Petz\\Resource\\Area\\Old.env',Uint8Array.of(1));clock+=3000;save(fs,'C:\\Petz\\Resource\\Area\\old.env',Uint8Array.of(2));
 save(fs,'C:\\Petz\\Resource\\Area\\\x80 New.env',Uint8Array.of(3));save(fs,'C:\\Petz\\Other.env',Uint8Array.of(4));save(fs,'C:\\Petz\\Resource\\Area\\Note.txt',Uint8Array.of(5));
 await persistence.settled();
 assert.deepEqual(s.commits.map(c=>[c.name,[...c.bytes],c.stat,c.expectedId]),[['Old.env',[1],{ctime:-5,mtime:2000},'d'.repeat(64)],['old.env',[2],{ctime:-5,mtime:2003},'1'.repeat(64)],[new TextDecoder('windows-1252').decode(Uint8Array.of(0x80))+' New.env',[3],{ctime:2003,mtime:2003},null]]);
});

test('a failed durable commit is reported once, rejects settled and stops later commits',async()=>{
 let persistence;const failures=[],fs=filesystem(file=>persistence.closed(file)),s=store(),quota=new DOMException('Injected quota failure','QuotaExceededError');
 persistence=await createBrowserNativePlayscenePersistence({store:s,filesystem:fs,onFailure:e=>failures.push(e)});
 s.failNext(quota);save(fs,'C:\\Petz\\Resource\\Area\\A.env',Uint8Array.of(1));save(fs,'C:\\Petz\\Resource\\Area\\B.env',Uint8Array.of(2));
 await assert.rejects(persistence.settled(),/Injected quota failure/);assert.deepEqual(failures,[quota]);assert.equal(s.commits.length,0);
 assert.deepEqual([...fs.hostServices.constructNativePetSaveFileInput(z('C:\\Petz\\Resource\\Area\\B.env'),0xa1,0x1a4,1).copyOriginal()],[2]);
});
