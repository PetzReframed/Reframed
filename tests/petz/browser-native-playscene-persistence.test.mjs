import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';
import {NATIVE_RUNTIME_AREA_SIGNATURE} from '../../web/petz/native-runtime-area-file-filter.js';
import {openBrowserNativePlaysceneStorage,createBrowserNativePlayscenePersistence,BROWSER_PLAYSCENE_DIRECTORY} from '../../web/petz/browser-native-playscene-storage.js';
// The durable store is real IndexedDB in tests/petz/check_browser_native_playscene_storage.py;
// here a recording store checks the restore and close-commit driver.
const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),SHIPPED='C:\\Petz\\Resource\\Area\\Kitchen.env';
const filesystem=(onOutputClose)=>createBrowserRuntimeFilesystem({files:[{path:SHIPPED,bytes:Uint8Array.of(77,90)}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz',onOutputClose});
function store(files=[]){const commits=[];let fail=null;return{commits,failNext:e=>{fail=e;},async loadFiles(){return files;},async commit(write){if(fail){const e=fail;fail=null;throw e;}commits.push(write);const id=String(commits.length).repeat(64).slice(0,64);return{...write,id,path:BROWSER_PLAYSCENE_DIRECTORY+'\\'+write.name};}};}
function save(fs,path,bytes){const h=fs.hostServices,out=h.constructNativeEditorFileOutput(z(path),0x82,h.getNativePetSaveFileOpenProtection(),1);h.writeNativeEditorFileOutput(out,bytes,bytes.length);h.closeNativeEditorFileOutput(out);h.destroyNativeEditorFileOutput(out);}

function sceneBytes(){
 const signature=new TextEncoder().encode(NATIVE_RUNTIME_AREA_SIGNATURE);
 const bytes=new Uint8Array(9+signature.length),view=new DataView(bytes.buffer);
 view.setUint32(0,0x05000000,true);view.setUint32(4,signature.length,true);
 bytes.set(signature,8);return bytes;
}
test('IndexedDB scene mounts keep full verified records, compact subviews and reject a damaged scene before mounting',async()=>{
 const input=sceneBytes(),id=Buffer.from(await crypto.subtle.digest('SHA-256',input)).toString('hex');
 const wide=new Uint8Array(input.length+32);wide.set(input,12);
 const rows=[stored('A.env',id,input),stored('B.env',id,wide.subarray(12,12+input.length))].map((row,i)=>({...row,ordinal:i+1}));
 let lastRead;
 const db={close(){},transaction(){
  const tx={objectStore:()=>({getAll(){const req={};
   queueMicrotask(()=>{lastRead=structuredClone(rows);req.result=lastRead;req.onsuccess();queueMicrotask(()=>tx.oncomplete());});return req;
  }})};return tx;
 }};
 const store=await openBrowserNativePlaysceneStorage({indexedDB:{open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}}});
 try{
  const fs=filesystem(),p=await createBrowserNativePlayscenePersistence({store,filesystem:fs});
  assert.deepEqual(p.list().map(f=>f.name),['A.env','B.env']);
  assert.ok(isRuntimeFilesystemSnapshot(lastRead[0].bytes));
  assert.equal(isRuntimeFilesystemSnapshot(lastRead[1].bytes),false);
  const [first,second]=await store.mountFiles();
  assert.equal(first.bytes,lastRead[0].bytes);assert.equal(second.bytes.buffer.byteLength,input.length);
  assert.deepEqual(second.bytes,input);
  const publicFiles=await store.loadFiles();assert.equal(publicFiles[0].owned,undefined);
  publicFiles[0].bytes.fill(0);assert.deepEqual(fs.fileBytes(first.path),input);
  rows[1].id='0'.repeat(64);const fresh=filesystem();
  await assert.rejects(createBrowserNativePlayscenePersistence({store,filesystem:fresh}),/checksum mismatch/);
  assert.equal(fresh.fileExists(first.path),false);
 }finally{store.close();}
});
test('startup keeps the verified custom playscene buffer while deletion returns independent bytes',async()=>{
 const fs=filesystem(),file=stored('Garden.env'),owned={...file,owned:true};
 const s={mountFiles:async()=>[owned],loadFiles:()=>assert.fail('mountFiles owns the verified result'),remove:async()=>{}};
 const persistence=await createBrowserNativePlayscenePersistence({store:s,filesystem:fs});
 assert.ok(isRuntimeFilesystemSnapshot(file.bytes));
 const stream=fs.hostServices.constructNativePetSaveFileInput(z(file.path),0xa1,0x1a4,1);
 const removed=await persistence.remove(file.name);
 assert.deepEqual(removed,file);assert.notEqual(removed.bytes,file.bytes);
 removed.bytes.fill(255);
 assert.deepEqual(stream.copyOriginal(),Uint8Array.of(0,0,0,5));
 fs.hostServices.destroyNativePetSaveFileInput(stream);
});
test('deleting through the game can discard a room without reading its mounted bytes',async()=>{
 const fs=filesystem(),file=stored('Discard.env');let mounted=false,removed;
 const owned={...file,owned:true,get bytes(){assert.equal(mounted,false);return file.bytes;}};
 const s={mountFiles:async()=>[owned],remove:async request=>{removed=request;}};
 const p=await createBrowserNativePlayscenePersistence({store:s,filesystem:fs});mounted=true;
 assert.equal(await p.remove(file.name,{returnFile:false}),undefined);
 assert.deepEqual(removed,{name:file.name,expectedId:file.id});assert.equal(fs.fileExists(file.path),false);
});
test('a queued Local Files import mounts the same snapshot it submitted for the durable save',async()=>{
 const fs=filesystem(),gate=deferred(),entered=deferred();
 let saved;const s={loadFiles:async()=>[],async commit({name,bytes,stat}){
  saved=bytes.slice();entered.resolve();await gate.promise;
  return {...stored(name),stat};
 }};
 const p=await createBrowserNativePlayscenePersistence({store:s,filesystem:fs});
 const input=sceneBytes(),original=input.slice(),pending=p.put('Garden.env',input);
 input[0]=7;await entered.promise;input[1]=8;gate.resolve();
 const head=await pending;
 assert.deepEqual(saved,original);assert.deepEqual(fs.fileBytes(head.path),saved);
});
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

const stored=(name,id='a'.repeat(64),bytes=Uint8Array.of(0,0,0,5))=>({name,key:name.toLowerCase(),id,path:BROWSER_PLAYSCENE_DIRECTORY+'\\'+name,bytes,stat:{ctime:1,mtime:2}});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
test('delete waits for the queued native save and uses its newly committed head before removing mounted bytes',async()=>{
 let persistence;const fs=filesystem(file=>persistence.closed(file)),gate=deferred(),events=[],old=stored('A.env');
 const s={loadFiles:async()=>[old],commit:async write=>{events.push(['save',write.expectedId]);await gate.promise;return{...old,...write,id:'b'.repeat(64)};},remove:async arg=>{events.push(['delete',arg]);assert.equal(fs.fileExists(old.path),true);}};
 persistence=await createBrowserNativePlayscenePersistence({store:s,filesystem:fs});
 save(fs,old.path,Uint8Array.of(9));const deleting=persistence.remove('a.env');await Promise.resolve();assert.deepEqual(events,[['save',old.id]]);assert.equal(fs.fileExists(old.path),true);
 gate.resolve();await deleting;await persistence.settled();assert.deepEqual(events,[['save',old.id],['delete',{name:'A.env',expectedId:'b'.repeat(64)}]]);assert.equal(fs.fileExists(old.path),false);
 await assert.rejects(persistence.remove('A.env'),/owned browser-saved/);
});
test('durable deletion failure retains mounted bytes and the same head for an explicit retry; other files stay intact',async()=>{
 const a=stored('A.env'),b=stored('B.env','b'.repeat(64),Uint8Array.of(7)),fs=filesystem(),failure=Error('durable delete aborted'),seen=[],errors=[];let reject=true;
 const s={loadFiles:async()=>[a,b],remove:async arg=>{seen.push(arg);if(reject)throw failure;}};
 const persistence=await createBrowserNativePlayscenePersistence({store:s,filesystem:fs,onFailure:e=>errors.push(e)});
 await assert.rejects(persistence.remove(a.name),e=>e===failure);assert.deepEqual(fs.fileBytes(a.path),a.bytes);assert.deepEqual(fs.fileBytes(b.path),b.bytes);assert.deepEqual(errors,[],'recoverable Delete does not invoke fatal background-save callback');
 assert.equal(persistence.owns('a.env'),true);reject=false;await persistence.remove(a.name);assert.equal(persistence.owns(a.name),false);assert.deepEqual(seen,[{name:a.name,expectedId:a.id},{name:a.name,expectedId:a.id}]);assert.equal(fs.fileExists(a.path),false);assert.deepEqual(fs.fileBytes(b.path),b.bytes);assert.deepEqual(fs.fileBytes(SHIPPED),Uint8Array.of(77,90));
});
test('shipped-name collision, unowned mounted custom file and unsafe filenames never reach durable deletion',async()=>{
 const fs=filesystem(),foreign=stored('Foreign.env');fs.mountFile(foreign);let calls=0;
 const persistence=await createBrowserNativePlayscenePersistence({store:{loadFiles:async()=>[stored('Kitchen.env')],remove:async()=>{calls++;}},filesystem:fs});
 for(const name of['Kitchen.env','Foreign.env','Absent.env'])assert.equal(persistence.owns(name),false);
 assert.equal(persistence.owns('../A.env'),false);
 for(const name of['Kitchen.env','Foreign.env','Absent.env'])await assert.rejects(persistence.remove(name),/owned browser-saved/);
 await assert.rejects(persistence.remove('../Kitchen.env'),/filename/);assert.equal(calls,0);assert.deepEqual(fs.fileBytes(SHIPPED),Uint8Array.of(77,90));assert.deepEqual(fs.fileBytes(foreign.path),foreign.bytes);
});
test('failed queued save prevents deletion and retains the mounted file',async()=>{
 let persistence;const fs=filesystem(file=>persistence.closed(file)),a=stored('A.env'),failure=Error('save failed');let removes=0;
 persistence=await createBrowserNativePlayscenePersistence({store:{loadFiles:async()=>[a],commit:async()=>{throw failure;},remove:async()=>{removes++;}},filesystem:fs});
 save(fs,a.path,Uint8Array.of(9));await assert.rejects(persistence.remove(a.name),e=>e===failure);assert.equal(removes,0);assert.deepEqual(fs.fileBytes(a.path),Uint8Array.of(9));
});
