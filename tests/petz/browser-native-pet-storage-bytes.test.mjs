import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {openBrowserFileLibrary} from '../../web/petz/browser-file-library.js';
import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {openBrowserNativePetStorage} from '../../web/petz/browser-native-pet-storage.js';
import {decodeFileBackup} from '../../web/shared/browser-file-backup.js';
import {ADOPTION_NAMES} from './test-pets.js';
// The stored pet's file is named after the role adopted (tests/petz/test-pets.js).
const PET_FILE=ADOPTION_NAMES.adopted+'.pet';

// Reuse the browser suite's validated synthetic pet. Its three root imports
// correspond to web/ on the server.
const fixtureUrl=new URL('./browser-file-library.test.js',import.meta.url);
const routes=registerHooks({resolve(specifier,context,next){
 if(context.parentURL===fixtureUrl.href&&specifier.startsWith('/'))return next(new URL('../../web'+specifier,import.meta.url).href);
 return next(specifier);
}});
let petFixture;
try{({petFixture}=await import(fixtureUrl));}finally{routes.deregister();}

test('loading the four browser file stores does not construct a decoder per filename byte',async t=>{
 const Decoder=globalThis.TextDecoder;let count=0;
 replaceGlobal(t,'TextDecoder',class extends Decoder{
  constructor(label,...options){super(label,...options);if(label==='windows-1252')count++;}
 });
 for(const store of ['pet','photo','playscene','upload']){
  await import('../../web/'+(store==='photo'?'shared':'petz')+'/browser-native-'+store+'-storage.js?filename-startup');
 }
 assert.ok(count<=1,'Windows-1252 decoders created when loading file stores: '+count);
});

test('ASCII paths initialize no decoder and extended storage names share one decode table',async t=>{
 const Decoder=globalThis.TextDecoder;let count=0,decoded=0;
 replaceGlobal(t,'TextDecoder',class extends Decoder{
  constructor(...args){super(...args);count++;}
  decode(...args){decoded++;return super.decode(...args);}
 });
 const {canEncodeStorageName,nativeStorageName,browserStorageName}=await import('../../web/shared/browser-storage-filename.js?lazy');
 assert.ok(canEncodeStorageName(PET_FILE));
 assert.equal(nativeStorageName('Room.env'),'Room.env');
 assert.equal(browserStorageName('Photo.jxl'),'Photo.jxl');
 assert.deepEqual([count,decoded],[0,0]);
 assert.ok(canEncodeStorageName('Zoé.pet'));
 assert.equal(nativeStorageName('René.pet'),'René.pet');
 assert.equal(nativeStorageName('Café.env'),'Café.env');
 assert.deepEqual([count,decoded],[1,1]);
});

test('storage filenames preserve every byte of the existing browser encoding and reject best-fit names',async()=>{
 const {canEncodeStorageName,nativeStorageName,browserStorageName}=await import('../../web/shared/browser-storage-filename.js');
 const decoder=new TextDecoder('windows-1252');
 const previous=new Map();
 for(let byte=0;byte<256;byte++)previous.set(decoder.decode(Uint8Array.of(byte)),byte);
 for(const [letter,byte] of previous){
  const name='pet'+letter+'.pet',native='pet'+String.fromCharCode(byte)+'.pet';
  assert.ok(canEncodeStorageName(name));
  assert.equal(nativeStorageName(name),native);
  assert.equal(browserStorageName(native),name);
 }
 for(const name of ['Ā.env','Ａ.jxl','😀.pet'])assert.equal(canEncodeStorageName(name),false);
});

function replaceGlobal(t,key,value){
 const previous=Object.getOwnPropertyDescriptor(globalThis,key);
 Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
}

// A saved head and its content-addressed pet library.
function reads(t,{emptyLibrary=false}={}){
 const bytes=petFixture(),name=PET_FILE,id=createHash('sha256').update(bytes).digest('hex');
 const blob={id,kind:'pet',size:bytes.length,name,importedAt:'2024-02-03T04:05:06.000Z',blob:new Blob([bytes])};
 const head={id,key:name.toLowerCase(),ordinal:1,name,stat:{mtime:45,ctime:23}};
 const heads=[head];
 let stored=emptyLibrary?undefined:blob;
 replaceGlobal(t,'indexedDB',{open(database){
  const open={};
  open.result={objectStoreNames:{length:1,contains:key=>key==='files'},close(){},transaction(){
   const tx={abort(){queueMicrotask(()=>tx.onabort?.());}};
   function request(value){
    const r={result:value};queueMicrotask(()=>{r.onsuccess?.();queueMicrotask(()=>tx.oncomplete?.());});return r;
   }
   tx.objectStore=()=>({keyPath:'id',autoIncrement:false,get:key=>request(stored?.id===key?stored:undefined),getAll:()=>request(heads),
    add(row){assert.equal(stored,undefined);stored=row;return request(row.id);},
    openCursor(){const r={};queueMicrotask(()=>{r.result={value:database.endsWith('.blobs')?blob:head,continue(){queueMicrotask(()=>{
     r.result=null;r.onsuccess();queueMicrotask(()=>tx.oncomplete?.());
    });}};r.onsuccess();});return r;}});
   return tx;
  }};
  queueMicrotask(()=>open.onsuccess());return open;
 }});
 return {bytes,id,blob,head,heads};
}

function addRosterHeads(heads,count){
 for(let i=1;i<count;i++){
  const name='Pet '+i+'.pet';
  heads.push({...heads[0],name,key:name.toLowerCase(),ordinal:i+1});
 }
}

test('starting with a saved roster keeps at most two pet Blob reads active and preserves head order',async t=>{
 const {bytes,blob,heads}=reads(t);
 addRosterHeads(heads,6);
 const store=await openBrowserNativePetStorage({name:'owned'});
 t.after(()=>store.close());
 const thirdStarted=Promise.withResolvers(),first=Promise.withResolvers();
 let readsStarted=0,active=0,peak=0;
 const original=blob.blob.arrayBuffer;
 t.mock.method(blob.blob,'arrayBuffer',async function(){
  const index=readsStarted++;
  active++;peak=Math.max(peak,active);
  try{
   if(index===0)await first.promise;
   else if(index===2)thirdStarted.resolve();
   return await original.call(this);
  }finally{active--;}
 });
 const loading=store.mountFiles();
 // The second read finishes its digest and frees its lane before the first read resumes.
 await thirdStarted.promise;first.resolve();
 const files=await loading;
 assert.equal(peak,2);
 assert.equal(readsStarted,heads.length);
 assert.deepEqual(files.map(f=>f.name),heads.map(h=>h.name));
 for(const file of files){assert.equal(file.owned,true);assert.deepEqual(file.bytes,bytes);}
 assert.equal(new Set(files.map(file=>file.bytes.buffer)).size,heads.length);
});

test('a failed roster read drains its sibling before releasing the shared lock and starting a retry',async t=>{
 const {bytes,heads}=reads(t);addRosterHeads(heads,5);
 const failing=Promise.withResolvers(),slow=Promise.withResolvers(),started=Promise.withResolvers();
 let calls=0,active=0,retry=false;
 const releases=[];
 replaceGlobal(t,'navigator',{locks:{async request(name,{mode},work){
  assert.equal(mode,'shared');
  try{return await work();}finally{releases.push(active);}
 }}});
 const error=new Error('Cannot read first pet');
 const library={async getFile(){
  const index=calls++;active++;
  try{
   if(!retry&&index===0){await failing.promise;throw error;}
   if(!retry&&index===1){started.resolve();await slow.promise;}
   return new File([bytes],'read.pet');
  }finally{active--;}
 }};
 const store=await openBrowserNativePetStorage({name:'external',library});
 t.after(()=>store.close());
 const failure=assert.rejects(store.loadFiles(),cause=>cause===error);
 await started.promise;failing.resolve();
 await new Promise(resolve=>setImmediate(resolve));
 const releasesWhileReading=releases.slice();
 slow.resolve();await failure;
 assert.deepEqual(releasesWhileReading,[]);
 assert.deepEqual(releases,[0]);
 assert.equal(calls,2);
 retry=true;
 assert.deepEqual((await store.loadFiles()).map(row=>row.name),heads.map(head=>head.name));
 assert.deepEqual(releases,[0,0]);
});

test('owned native pet reads return verified isolated bytes without creating temporary Files',async t=>{
 const {bytes,id,head,blob}=reads(t),store=await openBrowserNativePetStorage({name:'owned'});
 const NativeFile=globalThis.File;let temporaryFiles=0;
 replaceGlobal(t,'File',class extends NativeFile{constructor(...args){super(...args);temporaryFiles++;}});
 const events=[],budget={count(){events.push('count');},reserve(size){events.push(size);}};
 const [ordinary]=await store.loadFiles(),[bounded]=await store.loadFiles({budget});
 assert.deepEqual(events,['count',bytes.length]);
 for(const row of [ordinary,bounded]){
  assert.equal(row.id,id);assert.equal(row.name,head.name);assert.deepEqual(row.stat,head.stat);
  assert.deepEqual(row.bytes,bytes);assert.equal(row.owned,undefined);
 }
 assert.equal(temporaryFiles,0);
 const [mounted]=await store.mountFiles({budget});assert.equal(mounted.owned,true);
 structuredClone(mounted.bytes,{transfer:[mounted.bytes.buffer]});
 assert.equal(mounted.bytes.byteLength,0);bounded.bytes.fill(0);
 assert.deepEqual(ordinary.bytes,bytes);assert.deepEqual((await store.mountFiles())[0].bytes,bytes);
 assert.equal(temporaryFiles,0);
 const library=await openBrowserFileLibrary({name:'owned.blobs'}),file=await library.getFile(id);
 assert.equal(temporaryFiles,1);assert.equal(file.name,head.name);assert.equal(file.lastModified,Date.parse(blob.importedAt));
 assert.deepEqual(new Uint8Array(await file.arrayBuffer()),bytes);
 library.close();store.close();
});

test('a first pet import stores one Blob and a repeated import reuses it',async t=>{
 const {bytes,id}=reads(t,{emptyLibrary:true}),library=await openBrowserFileLibrary({name:'owned.blobs'});
 t.after(()=>library.close());
 const file=new File([bytes],PET_FILE),NativeBlob=globalThis.Blob;
 const sizes=[];
 replaceGlobal(t,'Blob',new Proxy(NativeBlob,{
  construct(target,args){const blob=Reflect.construct(target,args);sizes.push(blob.size);return blob;}
 }));
 const first=await library.importFile(file),again=await library.importFile(file);
 assert.equal(first.duplicate,false);
 assert.equal(first.entry.id,id);
 assert.equal(again.duplicate,true);
 assert.deepEqual(again.entry,first.entry);
 assert.deepEqual(await library.getFileBytes(id),bytes);
 assert.deepEqual(sizes,[bytes.length]);
});

test('importing identical pet bytes verifies the stored pet without constructing another Blob',async t=>{
 const {bytes,id,blob}=reads(t),library=await openBrowserFileLibrary({name:'owned.blobs'});
 t.after(()=>library.close());
 const file=new File([bytes],'Another name.pet');
 const NativeBlob=globalThis.Blob;
 let allocations=0,readsOfStoredPet=0;
 replaceGlobal(t,'Blob',new Proxy(NativeBlob,{
  construct(target,args){allocations++;return Reflect.construct(target,args);}
 }));
 t.mock.method(blob.blob,'arrayBuffer',function(){
  readsOfStoredPet++;
  return NativeBlob.prototype.arrayBuffer.call(this);
 });
 const result=await library.importFile(file);
 assert.equal(result.duplicate,true);
 assert.deepEqual([result.entry.id,result.entry.name,result.entry.importedAt],[id,blob.name,blob.importedAt]);
 assert.equal(readsOfStoredPet,1);
 assert.equal(allocations,0);
 blob.blob=new NativeBlob([new Uint8Array(bytes.length)]);
 await assert.rejects(library.importFile(file),/digest mismatch/);
 assert.equal(allocations,0);
});

test('native pet byte reads retain budget and digest rejection and injected File semantics',async t=>{
 const {bytes,blob,id}=reads(t),owned=await openBrowserNativePetStorage({name:'owned'});
 let blobReads=0;const original=Blob.prototype.arrayBuffer;
 t.mock.method(blob.blob,'arrayBuffer',function(){blobReads++;return original.call(this);});
 const budget={count(){},reserve(){throw Error('read cap');}};
 await assert.rejects(owned.loadFiles({budget}),/read cap/);assert.equal(blobReads,0);
 blob.blob=new Blob([new Uint8Array(bytes.length)]);
 await assert.rejects(owned.loadFiles(),/digest mismatch/);owned.close();
 const calls=[],library={getFile(...args){calls.push(args);return new File([bytes],'injected.pet');},
  getFileBytes(){assert.fail('an injected adapter owns its File interface');}};
 const injected=await openBrowserNativePetStorage({library,name:'external'});
 assert.equal(injected.mountFiles,undefined);
 assert.deepEqual((await injected.loadFiles())[0].bytes,bytes);
 const [row]=await injected.loadFiles({budget});assert.equal(row.owned,undefined);
 assert.deepEqual(calls,[[id],[id,{budget}]]);injected.close();
});

test('startup mounts the buffer verified from IndexedDB as its runtime filesystem snapshot',async t=>{
 const {bytes,blob}=reads(t),store=await openBrowserNativePetStorage({name:'owned'});
 t.after(()=>store.close());
 const buffers=[],original=Blob.prototype.arrayBuffer;
 t.mock.method(blob.blob,'arrayBuffer',async function(){const array=await original.call(this);buffers.push(array);return array;});
 const filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});
 const mount=filesystem.mountFile;
 let file;
 t.mock.method(filesystem,'mountFile',record=>{file=record;mount(record);});
 await createBrowserNativePetPersistence({store,filesystem});
 assert.equal(buffers.length,1);
 assert.equal(file.bytes.buffer,buffers[0]);
 assert.equal(isRuntimeFilesystemSnapshot(file.bytes),true);
 const copy=filesystem.fileBytes(file.path);copy.fill(0);
 assert.deepEqual(filesystem.fileBytes(file.path),bytes);
});

test('file library backup materializes the ZIP File once and preserves verified metadata and bytes',async t=>{
 const {bytes,id,blob}=reads(t),library=await openBrowserFileLibrary({name:'owned.blobs'});
 const NativeFile=globalThis.File,created=[];
 replaceGlobal(t,'File',class extends NativeFile{constructor(...args){super(...args);created.push(this.name);}});
 const zip=await library.exportBackup(),{files,manifest}=await decodeFileBackup(zip);
 assert.deepEqual(created,[zip.name]);assert.equal(zip.type,'application/zip');
 assert.deepEqual(files.get(id),bytes);
 const {blob:payload,...entry}=blob;
 assert.deepEqual(manifest.files,[entry]);library.close();
});
