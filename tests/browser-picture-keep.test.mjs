import test from 'node:test';import assert from 'node:assert/strict';
import {unzipSync} from '../web/vendor/fflate.js';
import {encodeBackupArchive} from '../web/browser-file-backup.js';
import {loadBrowserPictureJxl} from '../web/browser-picture-jxl.js';
import {createBrowserPictureKeeper,createBrowserPictureFiles,createBrowserPictureConversion,browserPictureKeepSlots,packBrowserPictureNow,unpackBrowserPictureNow,browserPictureKeptInfo,browserPictureKeptForm,browserPictureKeptCheck,browserPictureKeptBytes,browserPictureKeptSize,BROWSER_PICTURE_KEEP_SMALL_PIXELS} from '../web/browser-picture-keep.js';
import {openBrowserPictureStorage,browserPictureBackupEntries,browserPictureBackupPath,browserPictureBackupMember,browserPictureUploadMember,browserPictureUploadName,BROWSER_PICTURE_ROOT} from '../web/browser-picture-storage.js';
import {openBrowserNativePhotoStorage,createBrowserNativePhotoPersistence,BROWSER_PHOTO_DIRECTORY} from '../web/browser-native-photo-storage.js';
import {openBrowserNativeUploadStorage,createBrowserNativeUploadPersistence} from '../web/browser-native-upload-storage.js';
import {openBrowserLocalFilesStore,localFileKey} from '../web/browser-local-files-store.js';
import {createBrowserLocalFilesRuntime} from '../web/browser-local-files-runtime.js';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,BROWSER_PLAYER_BACKUP_FORMAT,BROWSER_PLAYER_BACKUP_VERSION} from '../web/browser-player-backup.js';
import {encodePhotoPng} from '../web/browser-photo-encoding.js';
import {skinBmp,wav} from './local-files-fixture.mjs';
// The player's pictures are kept in the browser as JPEG XL packages (browser-picture-keep.js) while the game, every
// download and every backup get the old-format bytes. The four stores run here as the real modules over a small
// in-memory model of IndexedDB, with a keeper that packs on the calling thread (a browser packs in a worker: real
// IndexedDB, the worker and the game reading a rebuilt picture are covered by the browser checks named in testing.md).
// Every picture is made here.
function memoryIndexedDB(){
 const stores=new Map();let made=false;
 const order=(a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a)<String(b)?-1:String(a)>String(b)?1:0,clone=v=>v instanceof Blob?v:structuredClone(v);
 const db={createObjectStore(name,{keyPath=null,autoIncrement=false}={}){made=true;stores.set(name,{keyPath,autoIncrement,next:1,rows:new Map()});return{createIndex(){}};},close(){},
  transaction(_names,mode){
   const draft=new Map([...stores].map(([name,s])=>[name,{...s,rows:new Map(s.rows)}])),queue=[];let done=false,running=false;
   const run=()=>{if(running)return;running=true;queueMicrotask(function step(){if(done)return;const next=queue.shift();if(next){next();queueMicrotask(step);return;}done=true;if(mode==='readwrite')for(const [name,s]of draft)stores.set(name,s);tx.oncomplete?.();});};
   const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});run();return request;};
   const tx={error:null,abort(){if(done)throw Object.assign(Error('finished'),{name:'InvalidStateError'});done=true;queueMicrotask(()=>tx.onabort?.());},
    objectStore(name){const s=draft.get(name),keys=()=>[...s.rows.keys()].sort(order);
     return{getAll:()=>ask(()=>keys().map(k=>clone(s.rows.get(k)))),getAllKeys:()=>ask(keys),get:k=>ask(()=>clone(s.rows.get(k))),getKey:k=>ask(()=>s.rows.has(k)?k:undefined),delete:k=>ask(()=>{s.rows.delete(k);}),
      put:(value,key)=>ask(()=>{const row=clone(value);let k=key??(s.keyPath?row[s.keyPath]:undefined);if(k===undefined&&s.autoIncrement){k=s.next++;row[s.keyPath]=k;}s.rows.set(k,row);return k;}),
      index:field=>({get:k=>ask(()=>clone([...s.rows.values()].find(row=>row[field]===k)))}),
      openCursor(){const list=keys(),request={};let at=0;const emit=()=>{queue.push(()=>{request.result=at<list.length?{value:clone(s.rows.get(list[at])),continue(){at++;emit();}}:null;request.onsuccess?.();});run();};emit();return request;}};}};
   run();return tx;}};
 return{rows:name=>[...(stores.get(name)?.rows.values()??[])],store:name=>stores.get(name).rows,indexedDB:{open(){const request={};queueMicrotask(()=>{request.result=db;if(!made)request.onupgradeneeded?.();request.onsuccess?.();});return request;}}};
}
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
// A 24-bit BMP of a smooth picture; tail: bytes after the pixels, as paint programs write. With a width that is a
// multiple of four and no tail it is the BMP the picture picker stores (normalizeBrowserPicture).
function bmp24(width,height,seed=0,{tail=0}={}){const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height+tail),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=(x*2+seed*40)&255;b[o+1]=(y*3+seed)&255;b[o+2]=((x+y)>>1)&255;}return b;}
// An 8-bit BMP with a 256-colour table (what a player may choose for a frame; the picker normalizes it to 24 bits).
function bmp8(width,height){const stride=(width+3)&~3,b=new Uint8Array(54+1024+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54+1024,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,8,true);
 for(let k=0;k<256;k++)b.set([k,255-k,k>>1,0],54+k*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)b[54+1024+y*stride+x]=(x+y)&255;return b;}
const inline=()=>createBrowserPictureKeeper({Worker:null,inline:true,quiet:0});
const plain={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]};
const none={async loadFiles(){return[];},async restoreFiles(entries){return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}},others=()=>({pets:none,playscenes:none,photos:none});
const members=async file=>unzipSync(new Uint8Array(await file.arrayBuffer())),manifestOf=zip=>JSON.parse(new TextDecoder().decode(zip['backup.json']));
const noPackages=zip=>{for(const [name,bytes]of Object.entries(zip))assert.ok(!(bytes[0]===0x50&&bytes[1]===0x5a&&bytes[2]===0x4a&&bytes[3]===0x58)&&!(bytes[0]===0xff&&bytes[1]===0x0a)&&!/jxl/i.test(name),name+' is an old-format file');};

test('a package is the exact BMP again; a picture that does not pack, or would not be smaller, stays as it is',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 for(const bytes of [bmp24(64,48,1),bmp24(37,21,2,{tail:2}),bmp8(96,64)]){
  const packed=packBrowserPictureNow(bytes);assert.ok(packed&&packed.length<bytes.length);assert.ok(same(unpackBrowserPictureNow(packed),bytes));
  const info=browserPictureKeptInfo(packed);assert.deepEqual([info.sha256,info.size],[await sha(bytes),bytes.length]);assert.ok(same(info.head,bytes.subarray(0,info.head.length)));
  const form=await browserPictureKeptForm(packed);assert.deepEqual(Object.keys(form),['jxl','sum','size']);assert.equal(browserPictureKeptSize(form),bytes.length);
  assert.equal(await browserPictureKeptCheck(form,await sha(bytes)),true);assert.equal(await browserPictureKeptCheck(form,'0'.repeat(64)),false);
  assert.ok(same(await browserPictureKeptBytes(form,await sha(bytes),inline()),bytes));
 }
 const tiny=bmp8(4,2),compressed=bmp24(8,8);new DataView(compressed.buffer).setUint32(30,1,true);
 assert.equal(packBrowserPictureNow(tiny),null,'its package would be larger than the bitmap');assert.equal(packBrowserPictureNow(compressed),null);assert.equal(packBrowserPictureNow(Uint8Array.of(1,2,3)),null);
 assert.equal(browserPictureKeptSize({bytes:tiny}),tiny.length);assert.equal(browserPictureKeptSize({}),null);assert.equal(browserPictureKeptSize({bytes:tiny,jxl:tiny}),null);
 assert.throws(()=>browserPictureKeptInfo(tiny),e=>e.reason==='corrupt');
});

test('a keeper runs at most its slots at once, packs in the background only on a free slot, and bounds a phone',async()=>{
 assert.equal(browserPictureKeepSlots({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',hardwareConcurrency:12}),2);
 for(const phone of [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148',hardwareConcurrency:6},{userAgent:'Mozilla/5.0 (Linux; Android 14) Mobile',hardwareConcurrency:8},{userAgentData:{mobile:true},hardwareConcurrency:8},{userAgent:'x',hardwareConcurrency:4},{userAgent:'x',hardwareConcurrency:16,deviceMemory:4},{},undefined])assert.equal(browserPictureKeepSlots(phone),1);
 // A stand-in worker that answers each job after a moment: only the queue is under test.
 let running=0,most=0,made=0,ended=0;const log=[];
 class Worker{constructor(){made++;}postMessage({op,bytes}){running++;most=Math.max(most,running);log.push('start '+op);setTimeout(()=>{running--;log.push('end '+op);this.onmessage({data:{bytes}});},15);}terminate(){ended++;}}
 const job=bmp24(8,8);
 for(const slots of [1,2]){
  running=most=0;const keeper=createBrowserPictureKeeper({Worker,locks:null,slots,quiet:0});assert.equal(keeper.slots,slots);
  const answers=await Promise.all(Array.from({length:6},()=>keeper.unpack(job)));assert.equal(most,slots);assert.ok(answers.every(a=>same(a,job)));keeper.close();
 }
 // A background pack waits while an unpack holds the only slot, and an unpack asked meanwhile is served.
 log.length=0;const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,quiet:0}),first=keeper.unpack(job),packed=keeper.pack(job,{background:true}),second=keeper.unpack(job);
 await Promise.all([first,second]);assert.deepEqual(log,['start unpack','end unpack','start unpack','end unpack']);assert.ok(same(await packed,job));assert.deepEqual(log.slice(4),['start pack','end pack']);
 // One slot: a picture over a megapixel is not packed there (undefined: left for later), nor is anything without a worker.
 const large=new Uint8Array(54+1028*1024*3),d=new DataView(large.buffer);large.set(bmp24(4,4).subarray(0,54));d.setInt32(18,1028,true);d.setInt32(22,1024,true);d.setUint32(2,large.length,true);
 assert.ok(1028*1024>BROWSER_PICTURE_KEEP_SMALL_PIXELS);assert.equal(await keeper.pack(large,{background:true}),undefined);assert.equal(await keeper.pack(Uint8Array.of(1,2,3)),null,'not a bitmap: never packed');keeper.close();
 const workerless=createBrowserPictureKeeper({Worker:null,quiet:0});assert.equal(await workerless.pack(job),undefined);
 await loadBrowserPictureJxl({encoder:true});const real=packBrowserPictureNow(bmp24(64,48));assert.ok(same(await workerless.unpack(real),bmp24(64,48)),'unpacking runs on the calling thread where no worker starts');
 // A worker that cannot start: the keeper falls back for good, and a job that fails in a worker rejects with its reason.
 class Broken{constructor(){made++;}postMessage(){queueMicrotask(()=>this.onerror({message:'no module workers'}));}terminate(){}}
 const before=made,fallback=createBrowserPictureKeeper({Worker:Broken,locks:null,slots:2,quiet:0});assert.ok(same(await fallback.unpack(real),bmp24(64,48)));assert.ok(same(await fallback.unpack(real),bmp24(64,48)));assert.equal(made,before+1,'tried once');assert.equal(await fallback.pack(job),undefined);
 class Refusing{postMessage(){queueMicrotask(()=>this.onmessage({data:{error:{message:'Unusable picture (checksum).',reason:'checksum'}}}));}terminate(){}}
 await assert.rejects(createBrowserPictureKeeper({Worker:Refusing,locks:null,quiet:0}).unpack(real),e=>e.reason==='checksum');
});

test('frame pictures: committed as BMP, kept as a package, read back and mounted as the same BMP; an uploaded BMP is given back exactly and a PNG leaves as the game\'s BMP',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});
 const A=bmp24(64,48,1),upload=bmp24(63,48,1,{tail:2}),B=bmp24(32,24,2),C=bmp24(4,1,3),idA=await sha(A),idB=await sha(B),idC=await sha(C);
 // A BMP file that is not the normalized picture, a PNG (nothing kept), a BMP that already is the normalized picture, a tiny one.
 const file=await store.commit({picture:A,upload:{name:'my:photo.bmp',bytes:upload}});assert.equal(file.path,BROWSER_PICTURE_ROOT+'\\'+idA+'.bmp');assert.ok(same(file.bytes,A));
 await store.commit({picture:B,upload:null});await store.commit({picture:C,upload:{name:'c.bmp',bytes:C}});
 assert.deepEqual(Object.keys(model.store('pictures').get(idA)).sort(),['bytes','id','time','upload'],'committed as its BMP at once');assert.deepEqual(Object.keys(model.store('pictures').get(idC)).sort(),['bytes','id','time'],'the same bytes are not kept twice');
 await store.convert();
 const rowA=model.store('pictures').get(idA),rowB=model.store('pictures').get(idB),rowC=model.store('pictures').get(idC);
 assert.deepEqual(Object.keys(rowA).sort(),['id','jxl','size','sum','time','upload']);assert.deepEqual(Object.keys(rowA.upload).sort(),['id','jxl','name','size','sum']);assert.deepEqual([rowA.size,rowA.upload.size,rowA.upload.name,rowA.upload.id],[A.length,upload.length,'my_photo.bmp',await sha(upload)]);
 assert.ok(rowA.jxl.length<A.length/4&&rowA.upload.jxl.length<upload.length/4);assert.deepEqual(Object.keys(rowB).sort(),['id','jxl','size','sum','time']);
 assert.deepEqual(Object.keys(rowC).sort(),['bytes','id','plain','time'],'a picture that does not pack keeps its BMP and is not tried again');assert.equal(rowC.plain,true);
 // The names the frames use, and the bytes the game reads, are unchanged.
 const files=await store.loadFiles();assert.deepEqual(files.map(f=>f.path).sort(),[idA,idB,idC].map(id=>BROWSER_PICTURE_ROOT+'\\'+id+'.bmp').sort());
 for(const [id,bytes]of [[idA,A],[idB,B],[idC,C]])assert.ok(same(files.find(f=>f.path.includes(id)).bytes,bytes));
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',BROWSER_PICTURE_ROOT],currentDirectory:'C:\\Petz'}),mounts=await store.mountFiles();
 assert.deepEqual(mounts.map(m=>typeof m.load==='function'?'package':'bitmap').sort(),['bitmap','package','package']);for(const m of mounts)fs.mountFile(m);
 for(const [id,bytes]of [[idA,A],[idB,B],[idC,C]])assert.ok(same(fs.fileBytes(BROWSER_PICTURE_ROOT+'\\'+id+'.bmp'),bytes),'the game opens the BMP');
 // Committing a stored picture again keeps its package (and its upload) and takes the new time.
 const again=await store.commit({picture:A,upload:{name:'other.bmp',bytes:bmp24(62,48,1,{tail:1})}});assert.ok(same(again.bytes,A));const kept=model.store('pictures').get(idA);assert.ok(kept.jxl&&!kept.bytes);assert.equal(kept.upload.name,'my_photo.bmp');
 // Back Up: the BMP the game reads, the file the player chose, nothing in JPEG XL.
 const backup=await exportBrowserPlayerBackup({...others(),framePictures:store}),zip=await members(backup.file),manifest=manifestOf(zip);noPackages(zip);
 assert.equal(backup.framePictures,3);assert.ok(same(zip[browserPictureBackupMember(idA)],A));assert.ok(same(zip[browserPictureUploadMember(idA)],upload),'the uploaded BMP, byte for byte');assert.ok(same(zip[browserPictureBackupMember(idB)],B));assert.ok(same(zip[browserPictureBackupMember(idC)],C));
 assert.equal(Object.keys(zip).length,5);assert.equal(manifest.framePictures.version,2);assert.deepEqual(manifest.framePictures.uploads,[{id:await sha(upload),name:'my_photo.bmp',picture:idA,size:upload.length}]);
 // Restore into an empty browser: BMP rows again, the upload with them; they pack there, and back up to the same archive.
 const target=memoryIndexedDB(),restored=await openBrowserPictureStorage({name:'r',indexedDB:target.indexedDB,keeper});
 assert.deepEqual((await restoreBrowserPlayerBackup({...others(),framePictures:restored,file:backup.file})).framePictures,{imported:3,duplicates:0,kept:0,total:3});
 assert.ok(same(target.store('pictures').get(idA).bytes,A));assert.ok(same(target.store('pictures').get(idA).upload.bytes,upload));
 await restored.convert();assert.ok(target.store('pictures').get(idA).jxl&&target.store('pictures').get(idA).upload.jxl);
 assert.ok(same(new Uint8Array(await(await exportBrowserPlayerBackup({...others(),framePictures:restored})).file.arrayBuffer()),new Uint8Array(await backup.file.arrayBuffer())));
 // A store without a kept upload still writes version 1.
 const only=memoryIndexedDB(),small=await openBrowserPictureStorage({name:'s',indexedDB:only.indexedDB,keeper});await small.commit(B);await small.convert();
 const v1=manifestOf(await members((await exportBrowserPlayerBackup({...others(),framePictures:small})).file));assert.deepEqual(Object.keys(v1.framePictures),['version','files']);assert.equal(v1.framePictures.version,1);
});

test('frame pictures: the old stored form keeps working and is converted; a conversion that is interrupted or overtaken leaves the picture intact',async()=>{
 const A=bmp24(64,48,4),B=bmp24(32,32,5),idA=await sha(A),idB=await sha(B),model=memoryIndexedDB();
 // A browser that stored pictures before: {id, bytes, time}, read by a store that cannot pack (no worker, as in a browser without one).
 const idle=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper:createBrowserPictureKeeper({Worker:null,quiet:0})});
 await idle.restoreFiles([{id:idA,time:5,blob:new Blob([A])},{id:idB,time:6,blob:new Blob([B])}]);assert.deepEqual(model.store('pictures').get(idA),{id:idA,bytes:A,time:5});
 await idle.convert();assert.deepEqual(model.store('pictures').get(idA),{id:idA,bytes:A,time:5},'nothing is packed, nothing is marked, nothing is lost');
 assert.deepEqual((await idle.mountFiles()).map(f=>[f.path,f.stat.mtime,same(f.bytes,f.path.includes(idA)?A:B)]),[[BROWSER_PICTURE_ROOT+'\\'+idB+'.bmp',6,true],[BROWSER_PICTURE_ROOT+'\\'+idA+'.bmp',5,true]]);idle.close();
 // The store closes while a picture is being packed: the BMP row is as it was.
 const real=inline();let release,asked;const waiting=new Promise(resolve=>asked=resolve),slow={...real,pack:async bytes=>{asked();await new Promise(resolve=>release=resolve);return real.pack(bytes);}};
 const stopped=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper:slow}),pass=stopped.convert();await waiting;stopped.close();release();await pass;
 assert.deepEqual(model.store('pictures').get(idA),{id:idA,bytes:A,time:5});assert.deepEqual(model.store('pictures').get(idB),{id:idB,bytes:B,time:6});
 // The row is rewritten only while it still holds that BMP: one that was packed meanwhile is not written twice.
 let first=true;const racing={...real,pack:async bytes=>{const packed=await real.pack(bytes);if(first){first=false;const row=model.store('pictures').get(idA);model.store('pictures').set(idA,{id:idA,time:9,...await browserPictureKeptForm(packed)});assert.ok(row.bytes);}return packed;}};
 const store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper:racing});await store.convert();
 assert.equal(model.store('pictures').get(idA).time,9,'the newer row stays');assert.ok(model.store('pictures').get(idB).jxl,'the next picture is converted');
 const files=await store.loadFiles();assert.ok(same(files.find(f=>f.path.includes(idA)).bytes,A)&&same(files.find(f=>f.path.includes(idB)).bytes,B));
 // An older backup (BMP members, version 1) restores and packs.
 const C=bmp24(48,32,6),idC=await sha(C),zip=new File([encodeBackupArchive('backup.json',{...plain,framePictures:{version:1,files:[{id:idC,path:browserPictureBackupPath(idC),size:C.length,ctime:7,mtime:7}]}},{[browserPictureBackupMember(idC)]:C})],'old.zip');
 assert.deepEqual((await restoreBrowserPlayerBackup({...others(),framePictures:store,file:zip})).framePictures,{imported:1,duplicates:0,kept:0,total:1});assert.deepEqual(model.store('pictures').get(idC),{id:idC,bytes:C,time:7});
 await store.convert();assert.ok(model.store('pictures').get(idC).jxl);assert.ok(same((await store.loadFiles()).find(f=>f.path.includes(idC)).bytes,C));
});

test('frame pictures: a damaged package is reported as a damaged picture is, at a start, in loadFiles and in Back Up; a package that does not unpack opens as a missing file',async()=>{
 const keeper=inline(),A=bmp24(64,48,7),idA=await sha(A),fresh=async()=>{const model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});await store.commit(A);await store.convert();return{model,store,row:model.store('pictures').get(idA)};};
 const refuses=async store=>{await assert.rejects(store.loadFiles(),/Stored picture checksum mismatch\./);await assert.rejects(store.mountFiles(),/Stored picture checksum mismatch\./);await assert.rejects(exportBrowserPlayerBackup({...others(),framePictures:store}),/A stored frame picture is damaged\./);};
 // One changed byte of the package: found by the package's own SHA-256, before anything is decoded.
 {const {store,row}=await fresh();row.jxl[row.jxl.length-5]^=1;await refuses(store);}
 // A package of another picture under this name, a stated size that is not the bitmap's, a row with both forms or none.
 {const {store,model,row}=await fresh();model.store('pictures').set(idA,{...row,...await browserPictureKeptForm(packBrowserPictureNow(bmp24(64,48,8)))});await refuses(store);}
 {const {store,row}=await fresh();row.size++;await refuses(store);}
 for(const change of [row=>{row.bytes=A;},row=>{delete row.jxl;}]){const {store,row}=await fresh();change(row);await assert.rejects(store.loadFiles(),/Invalid stored picture\./);await assert.rejects(store.mountFiles(),/Invalid stored picture\./);}
 // Damage the package's own sum agrees with (the stream cut short): loadFiles and Back Up report it; the game's open finds no file.
 {const {store,row}=await fresh(),cut=row.jxl.slice(0,row.jxl.length-20);Object.assign(row,{jxl:cut,sum:await sha(cut)});
  await assert.rejects(store.loadFiles(),/Stored picture checksum mismatch\./);await assert.rejects(exportBrowserPlayerBackup({...others(),framePictures:store}),/A stored frame picture is damaged\./);
  const reported=[],lazy=createBrowserPictureFiles({keeper,failed:(path,error)=>reported.push([path,error.reason])}),fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',BROWSER_PICTURE_ROOT],currentDirectory:'C:\\Petz'}),path=BROWSER_PICTURE_ROOT+'\\'+idA+'.bmp';
  await keeper.ready();fs.mountFile(lazy.file({path,size:A.length,packed:cut}));assert.equal(fs.fileExists(path),true);assert.equal(fs.fileBytes(path),null,'as a missing file');assert.equal(fs.fileExists(path),false);assert.equal(reported.length,1);assert.equal(reported[0][0],path);}
 // A damaged kept upload stops Back Up; the game still starts with the picture.
 {const model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});await store.commit({picture:A,upload:{name:'a.bmp',bytes:bmp24(63,48,7,{tail:2})}});await store.convert();
  const row=model.store('pictures').get(idA);row.upload.jxl[row.upload.jxl.length-3]^=1;assert.equal((await store.mountFiles()).length,1);await assert.rejects(exportBrowserPlayerBackup({...others(),framePictures:store}),/A stored frame picture is damaged\./);}
});

test('without the picture decoder a start goes on: a packed frame picture or upload is listed and opens as a missing file, reported',async()=>{
 const keeper=inline(),A=bmp24(64,48,7),idA=await sha(A),picture=bmp8(96,64),stat={ctime:3,mtime:4};
 const frames=memoryIndexedDB(),framesStore=await openBrowserPictureStorage({name:'t',indexedDB:frames.indexedDB,keeper});await framesStore.commit(A);await framesStore.convert();
 const uploads=memoryIndexedDB(),uploadsStore=await openBrowserNativeUploadStorage({name:'u',indexedDB:uploads.indexedDB,keeper});await uploadsStore.commit({folder:'Uploads',name:'Backdrop.bmp',bytes:picture,stat,expectedId:null});await uploadsStore.convert();
 assert.ok(frames.store('pictures').get(idA).jxl&&uploads.rows('files')[0].jxl);
 const fail=()=>{throw Error('The JPEG XL decoder is not loaded (loadBrowserPictureJxl).');},missing={...keeper,ready:async()=>fail(),unpack:async()=>fail(),unpackNow:fail};
 const warned=[],reported=[],{warn,error}=console;console.warn=(...a)=>warned.push(String(a[0]));console.error=(...a)=>reported.push(String(a[0]));
 try{
  const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',BROWSER_PICTURE_ROOT,'C:\\Uploads','C:\\Petz\\Resource\\Playscene Editor'],currentDirectory:'C:\\Petz'}),path=BROWSER_PICTURE_ROOT+'\\'+idA+'.bmp';
  for(const file of await (await openBrowserPictureStorage({name:'t',indexedDB:frames.indexedDB,keeper:missing})).mountFiles())fs.mountFile(file);
  const kept=await createBrowserNativeUploadPersistence({store:await openBrowserNativeUploadStorage({name:'u',indexedDB:uploads.indexedDB,keeper:missing}),filesystem:fs});
  assert.equal(fs.fileExists(path),true);assert.equal(fs.fileBytes(path),null,'the frame picture opens as a missing file');
  assert.equal(fs.fileExists('C:\\Uploads\\Backdrop.bmp'),true);assert.equal(fs.fileBytes('C:\\Uploads\\Backdrop.bmp'),null,'the upload opens as a missing file');
  assert.equal(warned.filter(text=>/the picture decoder did not load/.test(text)).length,2);assert.equal(reported.filter(text=>/A stored picture could not be opened/.test(text)).length,2);
  kept.dispose();
 }finally{console.warn=warn;console.error=error;}
 assert.ok(frames.store('pictures').get(idA).jxl&&uploads.rows('files')[0].jxl,'nothing stored changed');
});

test('rebuilt ahead: warm() unpacks in the keeper within its budget, and the game\'s open takes those bytes without unpacking again',async()=>{
 await loadBrowserPictureJxl({encoder:true});const real=inline(),A=bmp24(64,48,1),B=bmp24(64,48,2),C=bmp24(64,48,3);let now=0,ahead=0;
 const keeper={...real,unpack:async packed=>{ahead++;return real.unpack(packed);},unpackNow:packed=>{now++;return real.unpackNow(packed);}};
 const lazy=createBrowserPictureFiles({keeper,budget:A.length*2}),files=[A,B,C].map((bytes,i)=>lazy.file({path:'C:\\p\\'+i+'.bmp',size:bytes.length,packed:packBrowserPictureNow(bytes)}));
 assert.ok(same(files[1].load(),B));assert.deepEqual([now,ahead],[1,0],'opened before it was rebuilt ahead: unpacked on the spot');
 await lazy.warm();assert.deepEqual([now,ahead],[1,2],'the two that were not opened yet');assert.ok(same(files[0].load(),A)&&same(files[2].load(),C));assert.equal(now,1);
 const tight=createBrowserPictureFiles({keeper,budget:A.length}),two=[A,B].map((bytes,i)=>tight.file({path:'C:\\q\\'+i+'.bmp',size:bytes.length,packed:packBrowserPictureNow(bytes)}));
 ahead=0;await tight.warm();assert.equal(ahead,1,'no more than the budget waits unopened');assert.ok(same(two[1].load(),B));assert.equal(now,2);
});

test('the frame pictures section with uploads is checked like the rest of a backup',async()=>{
 const keeper=inline(),A=bmp24(64,48,1),B=bmp24(32,24,2),given=bmp24(63,48,1,{tail:2}),idA=await sha(A),idB=await sha(B),idU=await sha(given);
 const files=[{id:idA,path:browserPictureBackupPath(idA),size:A.length,ctime:7,mtime:7},{id:idB,path:browserPictureBackupPath(idB),size:B.length,ctime:8,mtime:8}],upload={id:idU,name:'photo.bmp',picture:idA,size:given.length};
 const good={[browserPictureBackupMember(idA)]:A,[browserPictureBackupMember(idB)]:B,[browserPictureUploadMember(idA)]:given},archive=(section,parts=good)=>new File([encodeBackupArchive('backup.json',{...plain,framePictures:section},parts)],'x.zip');
 const refuses=async(section,parts,text)=>{const model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});let asked=0;await assert.rejects(restoreBrowserPlayerBackup({...others(),framePictures:store,file:archive(section,parts),beforeRestore:async()=>{asked++;return true;}}),text);assert.equal(asked,0);assert.equal(model.rows('pictures').length,0);};
 const model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});
 assert.deepEqual((await restoreBrowserPlayerBackup({...others(),framePictures:store,file:archive({version:2,files,uploads:[upload]})})).framePictures,{imported:2,duplicates:0,kept:0,total:2});assert.deepEqual(model.store('pictures').get(idA).upload,{id:idU,size:given.length,name:'photo.bmp',bytes:given});
 await refuses({version:1,files,uploads:[upload]},good,/form this game does not read/);await refuses({version:2,files},good,/form this game does not read/);await refuses({version:3,files,uploads:[upload]},good,/form this game does not read/);
 for(const uploads of [[],{},null,[null],[{...upload,extra:1}],[{id:idU,name:'photo.bmp',picture:idA}],[{...upload,picture:'f'.repeat(64)}],[{...upload,id:idA}],[upload,upload],[{...upload,name:'a/b.bmp'}],[{...upload,name:''}],[{...upload,name:7}],[{...upload,size:53}],[{...upload,size:16*1024*1024+1}],[{...upload,id:idU.toUpperCase()}]])await refuses({version:2,files,uploads},good,/missing or malformed entries/);
 await refuses({version:2,files,uploads:[{...upload,size:given.length+1}]},good,/size mismatch/);
 const changed=given.slice();changed[60]^=1;await refuses({version:2,files,uploads:[upload]},{...good,[browserPictureUploadMember(idA)]:changed},/checksum mismatch/);
 const text=new TextEncoder().encode('<script>alert(1)</script>'.repeat(4));await refuses({version:2,files,uploads:[{...upload,id:await sha(text),size:text.length}]},{...good,[browserPictureUploadMember(idA)]:text},/holds a picture the game cannot use/);
 // Every upload member is a listed upload and every listed upload a member; it lives only under its picture's name.
 const {[browserPictureUploadMember(idA)]:_gone,...without}=good;await refuses({version:2,files,uploads:[upload]},without,/do not match its backup\.json list/);await refuses({version:1,files},good,/do not match its backup\.json list/);
 await refuses({version:2,files,uploads:[upload]},{...without,[browserPictureUploadMember(idB)]:given},/do not match its backup\.json list/);
 // The byte limit counts the uploads.
 const none=async()=>assert.fail('no member is read');await assert.rejects(browserPictureBackupEntries({version:2,files,uploads:[upload]},none,{files:5,totalBytes:A.length+B.length+given.length-1}),/take more than/);
 assert.equal(browserPictureUploadName('C:\\a\\b:c?.bmp'),'C__a_b_c_.bmp');assert.equal(browserPictureUploadName(''),'picture.bmp');assert.equal(browserPictureUploadName('x'.repeat(300)).length,240);
});

test('photos: a BMP photo is kept as a package and read, mounted and backed up as its exact bytes; PNG photos stay as they are',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserNativePhotoStorage({name:'t',indexedDB:model.indexedDB,keeper});
 const photo=bmp24(160,120,3,{tail:2}),png=encodePhotoPng(bmp24(16,12,1).subarray(14)),small=bmp24(2,2,1),stat={ctime:10,mtime:11};
 const head=await store.commit({name:'petz0.bmp',bytes:photo,stat,expectedId:null});await store.commit({name:'petz0.png',bytes:png,stat,expectedId:null});await store.commit({name:'Petz1.BMP',bytes:small,stat,expectedId:null});
 assert.equal(head.id,await sha(photo));await store.convert();
 const rows=model.rows('files');assert.deepEqual(rows.map(r=>[r.name,r.jxl?'package':'bytes',r.plain===true]),[['petz0.bmp','package',false],['petz0.png','bytes',false],['Petz1.BMP','bytes',true]]);assert.equal(rows[0].size,photo.length);assert.ok(rows[0].jxl.length<photo.length/4);assert.equal(rows[0].id,head.id);
 const files=await store.loadFiles();assert.deepEqual(files.map(f=>[f.name,f.id]),[['petz0.bmp',await sha(photo)],['petz0.png',await sha(png)],['Petz1.BMP',await sha(small)]]);assert.ok(same(files[0].bytes,photo)&&same(files[1].bytes,png)&&same(files[2].bytes,small));
 // A crash report's attachment budgets a packed photo by its BMP's size.
 const reserved=[];await store.loadFiles({budget:{count(){},reserve(n){reserved.push(n);}}});assert.deepEqual(reserved,[photo.length,png.length,small.length]);
 // A start: the folder lists the photo with its size (the free-name search), and a read gets the BMP.
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});await createBrowserNativePhotoPersistence({store,filesystem:fs});await keeper.ready();
 const out=new Uint8Array(320),handle=fs.hostServices.findFirstFileA(BROWSER_PHOTO_DIRECTORY+'\\petz0.bmp',out);assert.notEqual(handle,-1);assert.equal(new DataView(out.buffer).getUint32(32,true),photo.length);fs.hostServices.findClose(handle);
 assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.bmp'),photo));assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.png'),png));
 // Back Up and Restore: the exact files; the restored BMP packs again.
 const backup=await exportBrowserPlayerBackup({pets:none,playscenes:none,photos:store}),zip=await members(backup.file);noPackages(zip);assert.ok(same(zip['Photos/petz0.bmp'],photo)&&same(zip['Photos/petz0.png'],png)&&same(zip['Photos/Petz1.BMP'],small));
 const target=memoryIndexedDB(),restored=await openBrowserNativePhotoStorage({name:'r',indexedDB:target.indexedDB,keeper});assert.deepEqual((await restoreBrowserPlayerBackup({pets:none,playscenes:none,photos:restored,file:backup.file})).photos,{imported:3,duplicates:0,kept:0,total:3});
 assert.ok(same(target.rows('files')[0].bytes,photo));await restored.convert();assert.ok(target.rows('files')[0].jxl);assert.ok(same((await restored.loadFiles())[0].bytes,photo));
 // A packed photo is replaced only by a writer that names its content, and the new bytes are packed in their turn.
 const next=bmp24(160,120,9);await assert.rejects(store.commit({name:'petz0.bmp',bytes:next,stat,expectedId:null}),/conflicts with a newer browser copy/);
 const replaced=await store.commit({name:'petz0.bmp',bytes:next,stat,expectedId:head.id});assert.equal(replaced.ordinal,head.ordinal);assert.ok(same(model.rows('files')[0].bytes,next));await store.convert();assert.ok(model.rows('files')[0].jxl);assert.ok(same((await store.loadFiles())[0].bytes,next));
 // A damaged package is a damaged photo.
 model.rows('files')[0].jxl[40]^=1;await assert.rejects(store.loadFiles(),/Stored photo checksum mismatch\./);await assert.rejects(store.mountFiles(),/Stored photo checksum mismatch\./);
});

test('uploads: a bitmap in C:\\Uploads is kept as a package and returned exactly; other files and the Editor\'s sounds stay as they are',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserNativeUploadStorage({name:'t',indexedDB:model.indexedDB,keeper});
 const picture=bmp8(96,64),pet=Uint8Array.from({length:600},(_,i)=>i*7&255),sound=wav({seconds:0.05}),stat={ctime:3,mtime:4};
 const head=await store.commit({folder:'Uploads',name:'Backdrop.bmp',bytes:picture,stat,expectedId:null});await store.commit({folder:'Uploads',name:'Friend.pet',bytes:pet,stat,expectedId:null});await store.commit({folder:'Playscene Editor',name:'Bark.wav',bytes:sound,stat,expectedId:null});
 await store.convert();assert.deepEqual(model.rows('files').map(r=>[r.name,r.jxl?'package':'bytes']),[['Backdrop.bmp','package'],['Friend.pet','bytes'],['Bark.wav','bytes']]);
 const files=await store.loadFiles();assert.ok(same(files[0].bytes,picture)&&same(files[1].bytes,pet)&&same(files[2].bytes,sound));assert.equal(files[0].id,await sha(picture));
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Uploads','C:\\Petz\\Resource\\Playscene Editor'],currentDirectory:'C:\\Petz'}),kept=await createBrowserNativeUploadPersistence({store,filesystem:fs});
 assert.ok(same(fs.fileBytes('C:\\Uploads\\Backdrop.bmp'),picture),'the Editor opens the bitmap as it was chosen');assert.ok(same(fs.fileBytes('C:\\Uploads\\Friend.pet'),pet));
 const backup=await exportBrowserPlayerBackup({pets:none,playscenes:none,photos:none,uploads:store}),zip=await members(backup.file);noPackages(zip);assert.ok(same(zip['Uploads/Backdrop.bmp'],picture)&&same(zip['Playscene Editor/Bark.wav'],sound));
 // A file the game deletes leaves the store, packed or not.
 assert.equal(fs.removeFile('C:\\Uploads\\Backdrop.bmp'),1);await kept.settled();assert.deepEqual(model.rows('files').map(r=>r.name),['Friend.pet','Bark.wav']);kept.dispose();
 const old=memoryIndexedDB(),before=await openBrowserNativeUploadStorage({name:'o',indexedDB:old.indexedDB,keeper:createBrowserPictureKeeper({Worker:null,quiet:0})});await before.commit({folder:'Uploads',name:'Old.bmp',bytes:picture,stat,expectedId:null});await before.convert();assert.ok(same(old.rows('files')[0].bytes,picture),'kept as it was where nothing packs');
 const after=await openBrowserNativeUploadStorage({name:'o',indexedDB:old.indexedDB,keeper});await after.convert();assert.ok(old.rows('files')[0].jxl);assert.ok(same((await after.loadFiles())[0].bytes,picture));
 old.rows('files')[0].jxl[30]^=1;await assert.rejects(after.loadFiles(),/Stored upload checksum mismatch\./);
});

test('Local Files: a Case skin is kept as a package; the window, the game on either runtime, a download and a backup get its BMP',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper}),stat={mtime:1,ctime:1};
 const skin=skinBmp([220,120,40],{trailing:2}),song=wav({seconds:0.05}),key=localFileKey('skinz','Sunset.bmp');
 await store.put({folder:'skinz',name:'Sunset.bmp',bytes:skin,stat});const stored=await store.put({folder:'songz',name:'Tune.wav',bytes:song,stat});
 assert.equal(model.store('bytes').get(key).size,skin.length);await store.convert();
 assert.equal(model.store('files').get(key).packed,true);assert.ok(model.store('bytes').get(key).size<skin.length/4,'the store holds the package');assert.equal(model.store('files').get(stored.key).packed,undefined);assert.equal(model.store('bytes').get(stored.key).size,stored.size);
 // The list and the bounds still count the BMP.
 assert.deepEqual((await store.list()).map(r=>[r.name,r.size,r.id===undefined]),[['Sunset.bmp',skin.length,false],['Tune.wav',stored.size,false]]);
 const read=await store.read(key);assert.ok(same(read.bytes,skin),'a download is the file that was added');assert.equal(read.id,await sha(skin));
 // Back Up: the BMP as a member; Restore: a BMP again, packed afterwards.
 const entry=await store.backupEntry(key);assert.equal(entry.size,skin.length);assert.ok(same(new Uint8Array(await entry.blob.arrayBuffer()),skin));
 const backup=await exportBrowserPlayerBackup({...others(),localFiles:store}),zip=await members(backup.file);noPackages(zip);assert.ok(same(zip['Local Files/Skinz/Sunset.bmp'],skin));
 const target=memoryIndexedDB(),restored=await openBrowserLocalFilesStore({name:'r',indexedDB:target.indexedDB,keeper});assert.equal((await restoreBrowserPlayerBackup({...others(),localFiles:restored,file:backup.file})).localFiles.imported,2);
 assert.equal(target.store('bytes').get(key).size,skin.length);await restored.convert();assert.equal(target.store('files').get(key).packed,true);assert.ok(same((await restored.read(key)).bytes,skin));
 // The game, in a worker (the file is read and unpacked when it is first opened) and on the page (read at the start).
 const blobs=new Map();for(const [k,blob]of model.store('bytes'))blobs.set(blob,await blob.arrayBuffer());
 for(const readSync of [blob=>blobs.get(blob),null]){
  const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'}),runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:()=>openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper}),readSync,keeper});
  const started=await runtime.start();assert.deepEqual(started.failed,[]);assert.ok(same(fs.fileBytes('C:\\Petz\\Skinz\\Sunset.bmp'),skin),readSync?'worker':'page');assert.deepEqual(runtime.snapshot().failed,[]);
 }
 // A rename keeps the package; replacing the skin stores the new BMP, which is packed in its turn.
 const renamed=await store.rename({key,name:'Dusk.bmp'}),moved=localFileKey('skinz','Dusk.bmp');assert.equal(renamed.packed,true);assert.equal(model.store('files').get(moved).packed,true);assert.ok(same((await store.read(moved)).bytes,skin));
 const other=skinBmp([10,160,160]);await store.put({folder:'skinz',name:'Dusk.bmp',bytes:other,stat,replace:true});assert.equal(model.store('files').get(moved).packed,undefined);assert.ok(same((await store.read(moved)).bytes,other));
 await store.convert();assert.equal(model.store('files').get(moved).packed,true);assert.ok(same((await store.read(moved)).bytes,other));
 // A damaged package is a damaged file: named, left out, and the game starts.
 const whole=new Uint8Array(await model.store('bytes').get(moved).arrayBuffer());whole[whole.length-9]^=1;model.store('bytes').set(moved,new Blob([whole]));
 await assert.rejects(store.read(moved),e=>e.code==='stored');await assert.rejects(store.backupEntry(moved),e=>e.code==='stored');
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'}),runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:()=>openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper}),readSync:blob=>whole.buffer,keeper});
 await runtime.start();assert.equal(fs.fileBytes('C:\\Petz\\Skinz\\Dusk.bmp'),null);assert.deepEqual(runtime.snapshot().failed.map(f=>f.name),['Dusk.bmp']);
});

test('the conversion runner takes one picture after the other, never rejects, and skips what cannot be packed now',async()=>{
 await loadBrowserPictureJxl({encoder:true});const log=[],values={a:{id:'a',bytes:bmp24(64,48)},b:null,c:{id:'c',bytes:bmp24(64,48,2)},d:{id:'d',bytes:Uint8Array.of(1)}};
 const convert=createBrowserPictureConversion({keeper:{pack:async bytes=>{log.push('pack');return bytes.length===1?null:bytes[54]?undefined:packBrowserPictureNow(bytes);}},pending:async()=>Object.keys(values),read:async token=>values[token],write:async(token,value,form)=>{log.push('write '+token+' '+(form?'package':'plain'));if(token==='d')throw Error('closed');}});
 await convert();assert.deepEqual(log,['pack','write a package','pack','pack','write d plain']);log.length=0;await convert(['c','a']);assert.deepEqual(log,['pack','pack','write a package']);
});
