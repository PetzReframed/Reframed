import test from 'node:test';import assert from 'node:assert/strict';
import {unzipSync} from '../../web/vendor/fflate.js';
import {encodeBackupArchive} from '../../web/shared/browser-file-backup.js';
import {loadBrowserPictureJxl,browserPictureJxlPixels,BROWSER_PICTURE_JXL_THUMB} from '../../web/shared/browser-picture-jxl.js';
import {createBrowserPictureKeeper,createBrowserPictureFiles,createBrowserPictureConversion,browserPictureKeepSlots,browserSoundKept,packBrowserSoundNow,packBrowserPictureNow,packBrowserPictureTurns,unpackBrowserPictureNow,browserPictureKeptInfo,browserPictureKeptForm,browserPictureKeptCheck,browserPictureKeptBytes,browserPictureKeptSize,BROWSER_PICTURE_KEEP_SLOTS} from '../../web/shared/browser-picture-keep.js';
import {openBrowserPictureStorage,validateBrowserPicture,browserPictureBackupEntries,browserPictureBackupPath,browserPictureBackupMember,browserPictureUploadMember,browserPictureUploadName,BROWSER_PICTURE_ROOT} from '../../web/petz/browser-picture-storage.js';
import {openBrowserNativePhotoStorage,createBrowserNativePhotoPersistence,BROWSER_PHOTO_DIRECTORY} from '../../web/shared/browser-native-photo-storage.js';
import {openBrowserNativeUploadStorage,createBrowserNativeUploadPersistence} from '../../web/petz/browser-native-upload-storage.js';
import {openBrowserLocalFilesStore,localFileKey} from '../../web/petz/browser-local-files-store.js';
import {createBrowserLocalFilesRuntime} from '../../web/petz/browser-local-files-runtime.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,browserRestoreNotice,BROWSER_PLAYER_BACKUP_FORMAT,BROWSER_PLAYER_BACKUP_VERSION} from '../../web/petz/browser-player-backup.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {encodePhotoPng,encodePhotoGif} from '../../web/shared/browser-photo-encoding.js';
import {skinBmp,wav} from './local-files-fixture.mjs';
// The player's pictures are kept in the browser only as JPEG XL packages (browser-picture-keep.js), packed before they
// are written, while the game, every download and every backup get the old-format bytes. The four stores run here as
// the real modules over a small in-memory model of IndexedDB, with a keeper that packs on the calling thread (no
// worker, as a browser without module workers: a browser packs in a worker; real IndexedDB, the worker and the game
// reading a rebuilt picture are covered by the browser checks named in testing/pictures-and-converted-formats.md). Every picture is made here.
function memoryIndexedDB({onGetAll=()=>{}}={}){
 const stores=new Map();let made=false;
 const order=(a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a)<String(b)?-1:String(a)>String(b)?1:0,clone=v=>v instanceof Blob?v:structuredClone(v);
 const db={createObjectStore(name,{keyPath=null,autoIncrement=false}={}){made=true;stores.set(name,{keyPath,autoIncrement,next:1,rows:new Map()});return{createIndex(){}};},close(){},
  transaction(_names,mode){
   const draft=new Map([...stores].map(([name,s])=>[name,{...s,rows:new Map(s.rows)}])),queue=[];let done=false,running=false;
   const run=()=>{if(running)return;running=true;queueMicrotask(function step(){if(done)return;const next=queue.shift();if(next){next();queueMicrotask(step);return;}done=true;if(mode==='readwrite')for(const [name,s]of draft)stores.set(name,s);tx.oncomplete?.();});};
   const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});run();return request;};
   const tx={error:null,abort(){if(done)throw Object.assign(Error('finished'),{name:'InvalidStateError'});done=true;queueMicrotask(()=>tx.onabort?.());},
    objectStore(name){const s=draft.get(name),keys=()=>[...s.rows.keys()].sort(order);
     return{getAll:()=>ask(()=>{onGetAll();return keys().map(k=>clone(s.rows.get(k)));}),getAllKeys:()=>ask(keys),get:k=>ask(()=>clone(s.rows.get(k))),getKey:k=>ask(()=>s.rows.has(k)?k:undefined),delete:k=>ask(()=>{s.rows.delete(k);}),
      put:(value,key)=>ask(()=>{const row=clone(value);let k=key??(s.keyPath?row[s.keyPath]:undefined);if(k===undefined&&s.autoIncrement){k=s.next++;row[s.keyPath]=k;}s.rows.set(k,row);return k;}),
      index:field=>({get:k=>ask(()=>clone([...s.rows.values()].find(row=>row[field]===k))),
       getKey:k=>ask(()=>[...s.rows].find(([,row])=>row[field]===k)?.[0])}),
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
// The same 8-bit bitmap coded with run lengths (BI_RLE8): a file the packer cannot describe exactly.
const rle8=()=>{const b=bmp8(8,2),d=new DataView(b.buffer);d.setUint32(30,1,true);return b;};
const inline=()=>createBrowserPictureKeeper({Worker:null,quiet:0});

test('frame picture restore keeps a favorite and its label when another tab saves that picture during restore',async t=>{
 await loadBrowserPictureJxl({encoder:true});
 const model=memoryIndexedDB(),keeper=inline();
 const options={name:'race',indexedDB:model.indexedDB,keeper};
 const store=await openBrowserPictureStorage(options),peer=await openBrowserPictureStorage(options);
 t.after(()=>{peer.close();store.close();keeper.close();});
 const bytes=bmp24(8,8,1),id=await sha(bytes),blob=new Blob([bytes]);
 const read=blob.arrayBuffer.bind(blob);
 t.mock.method(blob,'arrayBuffer',async()=>{
  await (await peer.commit(bytes)).stored;
  await peer.annotate({id,label:'Keep me',favorite:true});
  return read();
 });
 const counts=await store.restoreFiles([{id,size:bytes.length,time:123,blob}]);
 assert.deepEqual(counts,{imported:0,duplicates:1,kept:0,total:1});
 const [saved]=await store.catalog();
 assert.deepEqual([saved.id,saved.favorite,saved.label],[id,true,'Keep me']);
 await assert.rejects(store.remove(id),error=>error.code==='favorite');
});

for(const kind of ['photos','uploads'])test(kind+' backup restore leaves the batch untouched if the codec fails partway',async t=>{
 await loadBrowserPictureJxl({encoder:true});
 const db=memoryIndexedDB(),keeper=inline(),uploads=kind==='uploads';
 const open=uploads?openBrowserNativeUploadStorage:openBrowserNativePhotoStorage;
 const store=await open({name:'race',indexedDB:db.indexedDB,keeper});
 t.after(()=>{store.close();keeper.close();});
 const entries=[];
 for(let i=0;i<2;i++){
  const name='image'+i+'.bmp',bytes=bmp24(8,8,i);
  entries.push({key:(uploads?'Uploads\\':'')+name,name,bytes,id:await sha(bytes),
   stat:{mtime:1,ctime:1},...(uploads?{folder:'Uploads'}:{})});
 }
 const pack=keeper.pack.bind(keeper);
 let calls=0;
 const interrupted=t.mock.method(keeper,'pack',(...args)=>++calls===2?undefined:pack(...args));
 await assert.rejects(store.restoreFiles(entries),error=>error.unavailable===true);
 assert.deepEqual(db.rows('files'),[]);
 interrupted.mock.restore();
 assert.deepEqual(await store.restoreFiles(entries),{imported:2,duplicates:0,kept:0,total:2});
});

for(const kind of ['photos','uploads'])test(kind+' backup restore keeps a conflicting filename added while packing',async t=>{
 await loadBrowserPictureJxl({encoder:true});
 const db=memoryIndexedDB(),keeper=inline(),uploads=kind==='uploads';
 const open=uploads?openBrowserNativeUploadStorage:openBrowserNativePhotoStorage;
 const store=await open({name:'race',indexedDB:db.indexedDB,keeper});
 t.after(()=>{store.close();keeper.close();});
 const name='new.bmp',key=(uploads?'Uploads\\':'')+name,stat={mtime:1,ctime:1};
 const original=bmp24(8,8,1),changed=bmp24(8,8,3);
 const entry={name,key,stat,id:await sha(original),bytes:original,...(uploads?{folder:'Uploads'}:{})};
 const pack=keeper.pack.bind(keeper);
 let inserted=false;
 t.mock.method(keeper,'pack',async(...args)=>{
  if(!inserted){
   inserted=true;
   await store.commit({...entry,bytes:changed,expectedId:null});
  }
  return pack(...args);
 });
 assert.deepEqual(await store.restoreFiles([entry]),{imported:0,duplicates:0,kept:1,total:1});
 assert.deepEqual((await store.loadFiles())[0].bytes,changed);
});

for(const kind of ['photos','uploads'])test(kind+' backup restore accounts for a filename deleted while packing another picture',async t=>{
 await loadBrowserPictureJxl({encoder:true});
 let scans=0;
 const db=memoryIndexedDB({onGetAll:()=>scans++}),keeper=inline();
 const uploads=kind==='uploads',open=uploads?openBrowserNativeUploadStorage:openBrowserNativePhotoStorage;
 const store=await open({name:'race',indexedDB:db.indexedDB,keeper});
 t.after(()=>{store.close();keeper.close();});
 const A=bmp24(8,8,1),B=bmp24(9,6,2),stat={mtime:1,ctime:1};
 const entry=async(name,bytes)=>({name,bytes,stat,id:await sha(bytes),
  key:(uploads?'Uploads\\':'')+name, ...(uploads?{folder:'Uploads'}:{})});
 const old=await entry('old.bmp',A),other=await entry('other.bmp',B);
 await store.commit({...old,expectedId:null});
 await store.commit({...other,expectedId:null});
 const stores={pets:none,playscenes:none,photos:none,[kind]:store};
 const {file}=await exportBrowserPlayerBackup(stores);
 assert.equal(await store.remove({...other,expectedId:other.id}),true);
 scans=0;
 const originalPack=keeper.pack.bind(keeper);
 let packs=0;
 t.mock.method(keeper,'pack',async(...args)=>{
  if(++packs===1){
   assert.equal(await store.remove({...old,expectedId:old.id}),true);
  }
  return originalPack(...args);
 });
 const restored=await restoreBrowserPlayerBackup({...stores,file});
 assert.deepEqual(restored[kind],{imported:2,duplicates:0,kept:0,total:2});
 assert.equal(scans,0,'a restore should look up only the archive filenames');
 const files=await store.loadFiles();
 assert.deepEqual(files.map(row=>[row.name,row.bytes]),[[old.name,A],[other.name,B]]);
 assert.equal(packs,2);
});

const plain={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]};
const none={async loadFiles(){return[];},async restoreFiles(entries){return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}},others=()=>({pets:none,playscenes:none,photos:none});
const members=async file=>unzipSync(new Uint8Array(await file.arrayBuffer())),manifestOf=zip=>JSON.parse(new TextDecoder().decode(zip['backup.json']));
const noPackages=zip=>{for(const [name,bytes]of Object.entries(zip))assert.ok(!(bytes[0]===0x50&&bytes[1]===0x5a&&(bytes[2]===0x4a&&bytes[3]===0x58||bytes[2]===0x53&&bytes[3]===0x46))&&!(bytes[0]===0xff&&bytes[1]===0x0a)&&!/jxl/i.test(name),name+' is an old-format file');};
// No record holds an old-format file: a BMP, PNG or GIF signature anywhere in its values.
const noOldForms=rows=>{const old=v=>v instanceof Uint8Array&&(v[0]===0x42&&v[1]===0x4d||v[0]===0x89&&v[1]===0x50||v[0]===0x47&&v[1]===0x49);for(const row of rows){assert.ok(!old(row.bytes),'bytes');assert.ok(!old(row.upload?.bytes),'upload bytes');assert.equal(row.plain,undefined);}};
const thumbOf=row=>browserPictureJxlPixels(row.thumb);

test('a package is the exact file again, whatever its size; a file the packer cannot describe gives a reason',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 for(const bytes of [bmp24(64,48,1),bmp24(37,21,2,{tail:2}),bmp8(96,64),bmp8(4,2)]){
  const packed=packBrowserPictureNow(bytes);assert.ok(packed);assert.ok(same(unpackBrowserPictureNow(packed),bytes));
  const info=browserPictureKeptInfo(packed);assert.deepEqual([info.sha256,info.size],[await sha(bytes),bytes.length]);assert.ok(same(info.head,bytes.subarray(0,info.head.length)));
  const form=await browserPictureKeptForm(packed);assert.deepEqual(Object.keys(form),['jxl','sum','size']);assert.equal(browserPictureKeptSize(form),bytes.length);
  assert.equal(await browserPictureKeptCheck(form,await sha(bytes)),true);assert.equal(await browserPictureKeptCheck(form,'0'.repeat(64)),false);
  assert.ok(same(await browserPictureKeptBytes(form,await sha(bytes),inline()),bytes));
 }
 assert.ok(packBrowserPictureNow(bmp8(4,2)).length>bmp8(4,2).length,'a package larger than its bitmap is kept all the same: it replaces the bitmap');
 assert.equal(packBrowserPictureNow(rle8()),null);assert.equal(packBrowserPictureNow(Uint8Array.of(1,2,3)),null);
 assert.deepEqual(await packBrowserPictureTurns(rle8()),{reason:'compression'});
 const made=await packBrowserPictureTurns(bmp24(200,100,1),{thumb:BROWSER_PICTURE_JXL_THUMB});assert.ok(same(unpackBrowserPictureNow(made.packed),bmp24(200,100,1)));assert.deepEqual([browserPictureJxlPixels(made.thumb).width,browserPictureJxlPixels(made.thumb).height],[160,80]);
 assert.equal(browserPictureKeptSize({bytes:bmp8(4,2)}),bmp8(4,2).length);assert.equal(browserPictureKeptSize({}),null);assert.equal(browserPictureKeptSize({bytes:bmp8(4,2),jxl:bmp8(4,2)}),null);
 assert.throws(()=>browserPictureKeptInfo(bmp8(4,2)),e=>e.reason==='corrupt');
});

test('a keeper runs at most its slots at once, packs in the background only on a free slot, and packs every size on a phone too',async()=>{
 assert.equal(browserPictureKeepSlots({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',hardwareConcurrency:12}),BROWSER_PICTURE_KEEP_SLOTS);
 for(const phone of [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148',hardwareConcurrency:6},{userAgent:'Mozilla/5.0 (Linux; Android 14) Mobile',hardwareConcurrency:8},{userAgentData:{mobile:true},hardwareConcurrency:8},{userAgent:'x',hardwareConcurrency:4},{userAgent:'x',hardwareConcurrency:16,deviceMemory:4},{},undefined])assert.equal(browserPictureKeepSlots(phone),1);
 // A stand-in worker that answers each job after a moment: only the queue is under test.
 let running=0,most=0,made=0;const log=[];
 class Worker{constructor(){made++;}postMessage({op,bytes}){running++;most=Math.max(most,running);log.push('start '+op);setTimeout(()=>{running--;log.push('end '+op);this.onmessage({data:{bytes}});},15);}terminate(){}}
 const job=bmp24(8,8);
 for(const slots of [1,2,3,4]){
  running=most=0;const keeper=createBrowserPictureKeeper({Worker,locks:null,slots,quiet:0});assert.equal(keeper.slots,slots);
  const answers=await Promise.all(Array.from({length:8},()=>keeper.unpack(job)));assert.equal(most,slots);assert.ok(answers.every(a=>same(a,job)));keeper.close();
 }
 // A background pack waits while an unpack holds the only slot, and an unpack asked meanwhile is served.
 log.length=0;const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,quiet:0}),first=keeper.unpack(job),packed=keeper.pack(job,{background:true}),second=keeper.unpack(job);
 await Promise.all([first,second]);assert.deepEqual(log,['start unpack','end unpack','start unpack','end unpack']);assert.ok(same((await packed).packed,job));assert.deepEqual(log.slice(4),['start pack','end pack']);
 // One slot: a picture over a megapixel is packed there too (in bands, browser-picture-jxl.js).
 const large=new Uint8Array(54+1028*1024*3),d=new DataView(large.buffer);large.set(bmp24(4,4).subarray(0,54));d.setInt32(18,1028,true);d.setInt32(22,1024,true);d.setUint32(2,large.length,true);
 assert.ok(same((await keeper.pack(large,{background:true})).packed,large));keeper.close();assert.equal(await keeper.pack(job),undefined,'closed: not now');
 // Without a worker every job runs on the calling thread, packing too.
 await loadBrowserPictureJxl({encoder:true});const workerless=createBrowserPictureKeeper({Worker:null,quiet:0}),real=packBrowserPictureNow(bmp24(64,48));
 const own=await workerless.pack(bmp24(64,48),{thumb:32});assert.ok(same(unpackBrowserPictureNow(own.packed),bmp24(64,48)));assert.equal(browserPictureJxlPixels(own.thumb).width,32);
 assert.deepEqual(await workerless.pack(rle8()),{reason:'compression'});assert.ok(same(await workerless.unpack(real),bmp24(64,48)));
 assert.ok((await workerless.thumb(real,{side:16})).length>0);
 // A worker that cannot start: the keeper falls back for good, and a job that fails in a worker rejects with its reason.
 class Broken{constructor(){made++;}postMessage(){queueMicrotask(()=>this.onerror({message:'no module workers'}));}terminate(){}}
 const before=made,fallback=createBrowserPictureKeeper({Worker:Broken,locks:null,slots:2,quiet:0});assert.ok(same(await fallback.unpack(real),bmp24(64,48)));assert.ok(same(await fallback.unpack(real),bmp24(64,48)));assert.equal(made,before+1,'tried once');assert.ok((await fallback.pack(job)).packed);
 class Refusing{postMessage(){queueMicrotask(()=>this.onmessage({data:{error:{message:'Unusable picture (checksum).',reason:'checksum'}}}));}terminate(){}}
 await assert.rejects(createBrowserPictureKeeper({Worker:Refusing,locks:null,quiet:0}).unpack(real),e=>e.reason==='checksum');
 class Packing{postMessage({op}){queueMicrotask(()=>this.onmessage({data:op==='pack'?{bytes:null,thumb:null,reason:'stream'}:{bytes:null}}));}terminate(){}}
 assert.deepEqual(await createBrowserPictureKeeper({Worker:Packing,locks:null,quiet:0}).pack(job),{reason:'stream'});
});

// No codec or wall-clock delay: exercise a worker that never answers and an occupied origin lock.
const keeperTurn=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function keeperClock(){let serial=0;const tasks=new Map();return{tasks,setTimeout(fn,ms){const id=++serial;tasks.set(id,{fn,ms});return id;},clearTimeout(id){tasks.delete(id);},expire(ms){for(const [id,task]of [...tasks])if(task.ms===ms){tasks.delete(id);task.fn();}}};}
test('keeper owns active workers through garbage collection and closes them without external worker references',async()=>{
 const {spawnSync}=await import('node:child_process');
 const script=`import assert from 'node:assert/strict';import {createBrowserPictureKeeper} from ${JSON.stringify(new URL('../../web/shared/browser-picture-keep.js',import.meta.url).href)};
  let reference,ended=0;class Worker{constructor(){reference=new WeakRef(this);}postMessage(){}terminate(){ended++;}}
  const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1}),pending=keeper.unpack(Uint8Array.of(1)),stopped=assert.rejects(pending,/closed/i);
  for(let i=0;i<8;i++){await new Promise(resolve=>setImmediate(resolve));globalThis.gc();assert.ok(reference.deref(),'active Worker must remain reachable');}
  keeper.close();await stopped;assert.equal(ended,1);`;
 const result=spawnSync(process.execPath,['--expose-gc','--input-type=module','-e',script],{encoding:'utf8',timeout:10000});
 assert.equal(result.status,0,result.stderr||String(result.error));
});
test('keeper cancellation terminates a silent worker, ignores late answers and releases its local slot',{timeout:3000},async()=>{
 const workers=[];class Worker{constructor(){workers.push(this);}postMessage(){this.late=this.onmessage;this.lateError=this.onerror;}terminate(){this.ended=true;}}
 const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1}),controller=new AbortController();
 const first=keeper.unpack(Uint8Array.of(1),{signal:controller.signal}),failed=assert.rejects(first,/stop picture/);await keeperTurn();
 controller.abort(Error('stop picture'));await failed;assert.equal(workers[0].ended,true);
 workers[0].late({data:{bytes:Uint8Array.of(99)}});workers[0].lateError({message:'stale failure'});
 const next=keeper.unpack(Uint8Array.of(2));await keeperTurn();assert.equal(workers.length,2);workers[1].onmessage({data:{bytes:Uint8Array.of(2)}});
 assert.deepEqual(await next,Uint8Array.of(2));keeper.close();
});
test('keeper timeout and close end silent foreground work without retrying it inline',{timeout:3000},async()=>{
 const clock=keeperClock(),workers=[];class Worker{constructor(){workers.push(this);}postMessage(){}terminate(){this.ended=true;}}
 const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,clock,timeout:120000});
 const first=keeper.unpack(Uint8Array.of(1)),failed=assert.rejects(first,e=>e.name==='TimeoutError');await keeperTurn();clock.expire(120000);await failed;assert.equal(workers[0].ended,true);
 const second=keeper.unpack(Uint8Array.of(2)),stopped=assert.rejects(second,/closed/i);await keeperTurn();keeper.close();await stopped;assert.equal(workers[1].ended,true);assert.equal(clock.tasks.size,0);
 await assert.rejects(keeper.unpack(Uint8Array.of(3)),/closed/i);
});
test('keeper cancellation, timeout and close abort queued Web Locks and refuse late grants',{timeout:3000},async()=>{
 for(const mode of ['abort','timeout','close']){
  let queued,starts=0;const clock=keeperClock(),locks={request(_name,options,work){if(options.ifAvailable)return Promise.resolve(work(null));queued={options,work};return new Promise(()=>{});}};
  class Worker{constructor(){starts++;}postMessage(){}terminate(){}}
  const keeper=createBrowserPictureKeeper({Worker,locks,slots:1,clock,timeout:120000}),controller=new AbortController(),pending=keeper.unpack(Uint8Array.of(1),{signal:controller.signal});
  const failed=assert.rejects(pending,e=>mode==='timeout'?e.name==='TimeoutError':mode==='close'?/closed/i.test(e.message):/stop lock/.test(e.message));
  await keeperTurn();if(mode==='abort')controller.abort(Error('stop lock'));else if(mode==='timeout')clock.expire(120000);else keeper.close();await failed;assert.equal(queued.options.signal.aborted,true);
  await assert.rejects(Promise.resolve().then(()=>queued.work({name:'late'})));assert.equal(starts,0);assert.equal(clock.tasks.size,0);keeper.close();
 }
});
test('canceling a locally queued picture does not block or overlap the following job',{timeout:3000},async()=>{
 const workers=[];class Worker{constructor(){workers.push(this);}postMessage(){this.calls=(this.calls??0)+1;}terminate(){}}
 const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1}),first=keeper.unpack(Uint8Array.of(1));await keeperTurn();
 const controller=new AbortController(),second=keeper.unpack(Uint8Array.of(2),{signal:controller.signal}),failed=assert.rejects(second,/skip queued/),third=keeper.unpack(Uint8Array.of(3));await keeperTurn();
 controller.abort(Error('skip queued'));await failed;assert.equal(workers.length,1);assert.equal(workers[0].calls,1);
 workers[0].onmessage({data:{bytes:Uint8Array.of(1)}});await first;await keeperTurn();assert.equal(workers[0].calls,2);workers[0].onmessage({data:{bytes:Uint8Array.of(3)}});assert.deepEqual(await third,Uint8Array.of(3));keeper.close();
});

test('frame pictures: packed before they are written, with a thumbnail; read back and mounted as the same BMP; an uploaded BMP is given back exactly and a PNG leaves as the game\'s BMP',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});
 const A=bmp24(64,48,1),upload=bmp24(63,48,1,{tail:2}),B=bmp24(32,24,2),C=bmp24(4,1,3),idA=await sha(A),idB=await sha(B),idC=await sha(C);
 // The game gets its file at once; the row is written once the picture is packed.
 const file=await store.commit({picture:A,upload:{name:'my:photo.bmp',bytes:upload}});assert.equal(file.path,BROWSER_PICTURE_ROOT+'\\'+idA+'.bmp');assert.ok(same(file.bytes,A));assert.ok(file.stored instanceof Promise);
 await file.stored;await (await store.commit({picture:B,upload:null})).stored;await (await store.commit({picture:C,upload:{name:'c.bmp',bytes:C}})).stored;
 noOldForms(model.rows('pictures'));
 const rowA=model.store('pictures').get(idA),rowB=model.store('pictures').get(idB),rowC=model.store('pictures').get(idC);
 assert.deepEqual(Object.keys(rowA).sort(),['id','jxl','size','sum','thumb','time','upload']);assert.deepEqual(Object.keys(rowA.upload).sort(),['id','jxl','name','size','sum']);assert.deepEqual([rowA.size,rowA.upload.size,rowA.upload.name,rowA.upload.id],[A.length,upload.length,'my_photo.bmp',await sha(upload)]);
 assert.ok(rowA.jxl.length<A.length/4&&rowA.upload.jxl.length<upload.length/4);assert.deepEqual(Object.keys(rowB).sort(),['id','jxl','size','sum','thumb','time']);
 assert.deepEqual(Object.keys(rowC).sort(),['id','jxl','size','sum','thumb','time'],'a tiny picture is a package too, and the same bytes are not kept twice');
 assert.deepEqual([thumbOf(rowA).width,thumbOf(rowA).height],[64,48],'a picture under the thumbnail size is its own thumbnail');
 // The names the frames use, and the bytes the game reads, are unchanged.
 const files=await store.loadFiles();assert.deepEqual(files.map(f=>f.path).sort(),[idA,idB,idC].map(id=>BROWSER_PICTURE_ROOT+'\\'+id+'.bmp').sort());
 for(const [id,bytes]of [[idA,A],[idB,B],[idC,C]])assert.ok(same(files.find(f=>f.path.includes(id)).bytes,bytes));
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',BROWSER_PICTURE_ROOT],currentDirectory:'C:\\Petz'}),mounts=await store.mountFiles();
 assert.deepEqual(mounts.map(m=>typeof m.load==='function'?'package':'bitmap'),['package','package','package']);for(const m of mounts)fs.mountFile(m);
 for(const [id,bytes]of [[idA,A],[idB,B],[idC,C]])assert.ok(same(fs.fileBytes(BROWSER_PICTURE_ROOT+'\\'+id+'.bmp'),bytes),'the game opens the BMP');
 // Committing a stored picture again keeps its package (and its upload) and takes the new time.
 const again=await store.commit({picture:A,upload:{name:'other.bmp',bytes:bmp24(62,48,1,{tail:1})}});await again.stored;assert.ok(same(again.bytes,A));const kept=model.store('pictures').get(idA);assert.ok(kept.jxl&&!kept.bytes);assert.equal(kept.upload.name,'my_photo.bmp');
 // A chosen BMP the packer cannot describe is not kept; its picture is.
 const D=bmp24(16,8,9),idD=await sha(D),warned=[],{warn}=console;console.warn=text=>warned.push(String(text));try{await (await store.commit({picture:D,upload:{name:'rle.bmp',bytes:rle8()}})).stored;}finally{console.warn=warn;}
 assert.equal(model.store('pictures').get(idD).upload,undefined);assert.equal(warned.length,1);
 // Back Up: the BMP the game reads, the file the player chose, nothing in JPEG XL.
 const backup=await exportBrowserPlayerBackup({...others(),framePictures:store}),zip=await members(backup.file),manifest=manifestOf(zip);noPackages(zip);
 assert.equal(backup.framePictures,4);assert.ok(same(zip[browserPictureBackupMember(idA)],A));assert.ok(same(zip[browserPictureUploadMember(idA)],upload),'the uploaded BMP, byte for byte');assert.ok(same(zip[browserPictureBackupMember(idB)],B));assert.ok(same(zip[browserPictureBackupMember(idC)],C));
 assert.equal(Object.keys(zip).length,6);assert.equal(manifest.framePictures.version,2);assert.deepEqual(manifest.framePictures.uploads,[{id:await sha(upload),name:'my_photo.bmp',picture:idA,size:upload.length}]);
 // Restore into an empty browser: packed before they are written, the upload with them; they back up to the same archive.
 const target=memoryIndexedDB(),restored=await openBrowserPictureStorage({name:'r',indexedDB:target.indexedDB,keeper});
 assert.deepEqual((await restoreBrowserPlayerBackup({...others(),framePictures:restored,file:backup.file})).framePictures,{imported:4,duplicates:0,kept:0,total:4});
 noOldForms(target.rows('pictures'));assert.ok(target.store('pictures').get(idA).jxl&&target.store('pictures').get(idA).upload.jxl&&target.store('pictures').get(idA).thumb);
 assert.ok(same(new Uint8Array(await(await exportBrowserPlayerBackup({...others(),framePictures:restored})).file.arrayBuffer()),new Uint8Array(await backup.file.arrayBuffer())));
 // A store without a kept upload still writes version 1.
 const only=memoryIndexedDB(),small=await openBrowserPictureStorage({name:'s',indexedDB:only.indexedDB,keeper});await (await small.commit(B)).stored;
 const v1=manifestOf(await members((await exportBrowserPlayerBackup({...others(),framePictures:small})).file));assert.deepEqual(Object.keys(v1.framePictures),['version','files']);assert.equal(v1.framePictures.version,1);
 // settled(): every row being written.
 const late=await store.commit(bmp24(48,40,5));await store.settled();assert.ok(model.store('pictures').get(await sha(late.bytes)).jxl);
});

test('frame pictures: rows stored before this form are packed after a start, given thumbnails, and a pass that is interrupted or overtaken leaves the picture intact',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const A=bmp24(64,48,4),B=bmp24(32,32,5),idA=await sha(A),idB=await sha(B),model=memoryIndexedDB();
 // A browser that stored pictures before: {id, bytes, time}, a plain one, and a package without a thumbnail.
 const legacy=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper:inline()});legacy.close();
 const P=bmp24(40,30,6),idP=await sha(P),form=await browserPictureKeptForm(packBrowserPictureNow(P));
 model.store('pictures').set(idA,{id:idA,bytes:A,time:5});model.store('pictures').set(idB,{id:idB,bytes:B,time:6,plain:true});model.store('pictures').set(idP,{id:idP,time:7,...form});
 const idle=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper:inline()});
 assert.deepEqual((await idle.mountFiles()).map(f=>[f.path,f.stat.mtime]),[[BROWSER_PICTURE_ROOT+'\\'+idP+'.bmp',7],[BROWSER_PICTURE_ROOT+'\\'+idB+'.bmp',6],[BROWSER_PICTURE_ROOT+'\\'+idA+'.bmp',5]]);
 // The store closes while a picture is being packed: the BMP row is as it was.
 const real=inline();let release,asked;const waiting=new Promise(resolve=>asked=resolve),slow={...real,pack:async(bytes,o)=>{asked();await new Promise(resolve=>release=resolve);return real.pack(bytes,o);}};
 const stopped=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper:slow}),pass=stopped.convert();await waiting;stopped.close();release();await pass;
 assert.deepEqual(model.store('pictures').get(idA),{id:idA,bytes:A,time:5});
 // The row is rewritten only while it still holds that BMP: one that was packed meanwhile is not written twice.
 let first=true;const racing={...real,pack:async(bytes,o)=>{const made=await real.pack(bytes,o);if(first&&same(bytes,A)){first=false;model.store('pictures').set(idA,{id:idA,time:9,...await browserPictureKeptForm(made.packed),thumb:made.thumb});}return made;}};
 idle.close();const store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper:racing});await store.convert();
 assert.equal(model.store('pictures').get(idA).time,9,'the newer row stays');noOldForms(model.rows('pictures'));assert.ok(model.rows('pictures').every(row=>row.thumb instanceof Uint8Array),'every picture has its thumbnail');
 const files=await store.loadFiles();for(const [id,bytes]of [[idA,A],[idB,B],[idP,P]])assert.ok(same(files.find(f=>f.path.includes(id)).bytes,bytes));
 // An older backup (BMP members, version 1) restores packed.
 const C=bmp24(48,32,6),idC=await sha(C),zip=new File([encodeBackupArchive('backup.json',{...plain,framePictures:{version:1,files:[{id:idC,path:browserPictureBackupPath(idC),size:C.length,ctime:7,mtime:7}]}},{[browserPictureBackupMember(idC)]:C})],'old.zip');
 assert.deepEqual((await restoreBrowserPlayerBackup({...others(),framePictures:store,file:zip})).framePictures,{imported:1,duplicates:0,kept:0,total:1});
 assert.ok(model.store('pictures').get(idC).jxl&&!model.store('pictures').get(idC).bytes);assert.ok(same((await store.loadFiles()).find(f=>f.path.includes(idC)).bytes,C));
});

test('frame pictures: a damaged package is reported as a damaged picture is, at a start, in loadFiles and in Back Up; a package that does not unpack opens as a missing file',async()=>{
 const keeper=inline(),A=bmp24(64,48,7),idA=await sha(A),fresh=async()=>{const model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});await (await store.commit(A)).stored;return{model,store,row:model.store('pictures').get(idA)};};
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
 {const model=memoryIndexedDB(),store=await openBrowserPictureStorage({name:'t',indexedDB:model.indexedDB,keeper});await (await store.commit({picture:A,upload:{name:'a.bmp',bytes:bmp24(63,48,7,{tail:2})}})).stored;
  const row=model.store('pictures').get(idA);row.upload.jxl[row.upload.jxl.length-3]^=1;assert.equal((await store.mountFiles()).length,1);await assert.rejects(exportBrowserPlayerBackup({...others(),framePictures:store}),/A stored frame picture is damaged\./);}
});

test('without the picture decoder a start goes on: a packed frame picture or upload is listed and opens as a missing file, reported',async()=>{
 const keeper=inline(),A=bmp24(64,48,7),idA=await sha(A),picture=bmp8(96,64),stat={ctime:3,mtime:4};
 const frames=memoryIndexedDB(),framesStore=await openBrowserPictureStorage({name:'t',indexedDB:frames.indexedDB,keeper});await (await framesStore.commit(A)).stored;
 const uploads=memoryIndexedDB(),uploadsStore=await openBrowserNativeUploadStorage({name:'u',indexedDB:uploads.indexedDB,keeper});await uploadsStore.commit({folder:'Uploads',name:'Backdrop.bmp',bytes:picture,stat,expectedId:null});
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

test('rebuilt ahead: warmed and cold frame pictures enforce the same normalized BMP check',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const padded=bmp24(3,2),normal=bmp24(4,2),bad=await browserPictureKeptForm(packBrowserPictureNow(padded));
 assert.equal(await browserPictureKeptCheck(bad,await sha(padded)),true);
 assert.equal(normal.length,bad.size);
 let warmReads=0,coldReads=0;
 const errors=[],files=createBrowserPictureFiles({budget:bad.size,failed:(path,error)=>errors.push([path,error.message]),
  keeper:{async unpack(bytes){warmReads++;return unpackBrowserPictureNow(bytes);},
   unpackNow(bytes){coldReads++;return unpackBrowserPictureNow(bytes);}}});
 const file=(path,packed)=>files.file({path,size:bad.size,packed,check:validateBrowserPicture});
 const warm=file('warm.bmp',bad.jxl),cold=file('cold.bmp',bad.jxl);
 await files.warm();
 assert.equal(warm.load(),null);assert.equal(cold.load(),null);
 assert.deepEqual(errors.map(([path])=>path),['warm.bmp','cold.bmp']);
 assert.match(errors[0][1],/normalized BMP/);assert.equal(errors[1][1],errors[0][1]);
 const next=file('next.bmp',packBrowserPictureNow(normal));
 await files.warm();assert.deepEqual(next.load(),normal);
 assert.deepEqual([warmReads,coldReads],[2,1]);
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
 assert.deepEqual((await restoreBrowserPlayerBackup({...others(),framePictures:store,file:archive({version:2,files,uploads:[upload]})})).framePictures,{imported:2,duplicates:0,kept:0,total:2});
 const kept=model.store('pictures').get(idA).upload;assert.deepEqual([kept.id,kept.size,kept.name],[idU,given.length,'photo.bmp']);assert.ok(same(unpackBrowserPictureNow(kept.jxl),given));noOldForms(model.rows('pictures'));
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

test('photos: BMP, PNG and GIF photos are packed before they are written, with thumbnails, and read, mounted and backed up as their exact bytes',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserNativePhotoStorage({name:'t',indexedDB:model.indexedDB,keeper});
 const photo=bmp24(160,120,3,{tail:2}),png=encodePhotoPng(bmp24(16,12,1).subarray(14)),gif=encodePhotoGif(bmp24(20,10,2).subarray(14)),small=bmp24(2,2,1),stat={ctime:10,mtime:11};
 const head=await store.commit({name:'petz0.bmp',bytes:photo,stat,expectedId:null});await store.commit({name:'petz0.png',bytes:png,stat,expectedId:null});await store.commit({name:'petz0.gif',bytes:gif,stat,expectedId:null});await store.commit({name:'Petz1.BMP',bytes:small,stat,expectedId:null});
 assert.equal(head.id,await sha(photo));noOldForms(model.rows('files'));
 const rows=model.rows('files');assert.deepEqual(rows.map(r=>[r.name,r.jxl?'package':'bytes',r.thumb instanceof Uint8Array]),[['petz0.bmp','package',true],['petz0.png','package',true],['petz0.gif','package',true],['Petz1.BMP','package',true]]);assert.equal(rows[0].size,photo.length);assert.ok(rows[0].jxl.length<photo.length/4);assert.equal(rows[0].id,head.id);
 assert.deepEqual([thumbOf(rows[0]).width,thumbOf(rows[0]).height],[160,120]);
 const files=await store.loadFiles();assert.deepEqual(files.map(f=>[f.name,f.id]),[['petz0.bmp',await sha(photo)],['petz0.png',await sha(png)],['petz0.gif',await sha(gif)],['Petz1.BMP',await sha(small)]]);assert.ok(same(files[0].bytes,photo)&&same(files[1].bytes,png)&&same(files[2].bytes,gif)&&same(files[3].bytes,small));
 // A crash report's attachment budgets a packed photo by its file's size.
 const reserved=[];await store.loadFiles({budget:{count(){},reserve(n){reserved.push(n);}}});assert.deepEqual(reserved,[photo.length,png.length,gif.length,small.length]);
 // A start: the folder lists the photo with its size (the free-name search), and a read gets the file.
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});await createBrowserNativePhotoPersistence({store,filesystem:fs});await keeper.ready();
 const out=new Uint8Array(320),handle=fs.hostServices.findFirstFileA(BROWSER_PHOTO_DIRECTORY+'\\petz0.bmp',out);assert.notEqual(handle,-1);assert.equal(new DataView(out.buffer).getUint32(32,true),photo.length);fs.hostServices.findClose(handle);
 assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.bmp'),photo));assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.png'),png));assert.ok(same(fs.fileBytes(BROWSER_PHOTO_DIRECTORY+'\\petz0.gif'),gif));
 // Back Up and Restore: the exact files; restored photos are packed before they are written.
 const backup=await exportBrowserPlayerBackup({pets:none,playscenes:none,photos:store}),zip=await members(backup.file);noPackages(zip);assert.ok(same(zip['Photos/petz0.bmp'],photo)&&same(zip['Photos/petz0.png'],png)&&same(zip['Photos/petz0.gif'],gif)&&same(zip['Photos/Petz1.BMP'],small));
 const target=memoryIndexedDB(),restored=await openBrowserNativePhotoStorage({name:'r',indexedDB:target.indexedDB,keeper});assert.deepEqual((await restoreBrowserPlayerBackup({pets:none,playscenes:none,photos:restored,file:backup.file})).photos,{imported:4,duplicates:0,kept:0,total:4});
 noOldForms(target.rows('files'));assert.ok(same((await restored.loadFiles())[2].bytes,gif));
 // A packed photo is replaced only by a writer that names its content, and the new bytes are packed before they are written.
 const next=bmp24(160,120,9);await assert.rejects(store.commit({name:'petz0.bmp',bytes:next,stat,expectedId:null}),/conflicts with a newer browser copy/);
 const replaced=await store.commit({name:'petz0.bmp',bytes:next,stat,expectedId:head.id});assert.equal(replaced.ordinal,head.ordinal);assert.ok(model.rows('files')[0].jxl);assert.ok(same((await store.loadFiles())[0].bytes,next));
 // A photo the packer cannot describe exactly (a bitmap with run lengths) cannot be stored: the commit fails, as a failed photo write does.
 await assert.rejects(store.commit({name:'petz9.bmp',bytes:rle8(),stat,expectedId:null}),/cannot keep petz9\.bmp as JPEG XL \(compression\)/);assert.equal(model.rows('files').length,4);
 // A damaged package is a damaged photo.
 model.rows('files')[0].jxl[40]^=1;await assert.rejects(store.loadFiles(),/Stored photo checksum mismatch\./);await assert.rejects(store.mountFiles(),/Stored photo checksum mismatch\./);
});

test('player restore notice names photos the codec could not store',async t=>{
 const keeper=inline(),model=memoryIndexedDB(),stat={ctime:3,mtime:4};
 const photos=await openBrowserNativePhotoStorage({name:'restore',indexedDB:model.indexedDB,keeper});
 t.after(()=>{photos.close();keeper.close();});
 t.mock.method(console,'warn',()=>{});
 const photo=bmp24(8,8,5),legacy=rle8();
 const rows=[{name:'Snapshot.bmp',id:await sha(photo),bytes:photo,stat},
  {name:'Old Album.bmp',id:await sha(legacy),bytes:legacy,stat}];
 const {file}=await exportBrowserPlayerBackup({...others(),photos:{async loadFiles(){return rows;}}});
 const result=await restoreBrowserPlayerBackup({...others(),photos,file});
 assert.deepEqual(result.photos,{imported:1,duplicates:0,kept:0,total:2,skipped:['Old Album.bmp']});
 const files=await photos.loadFiles();
 assert.equal(files[0].name,'Snapshot.bmp');
 assert.deepEqual(files[0].bytes,photo);
 assert.equal(browserRestoreNotice(result,createBrowserI18n()),
  'Restored 0 pets, 0 playscenes and 1 photo. 1 photo could not be stored and was left out: Old Album.bmp.');
});

for(const kind of ['photo','upload','frame'])test('startup converts mounted legacy '+kind+' pictures without rereading the entire library',async t=>{
 let scans=0;const later=[],model=memoryIndexedDB({onGetAll:()=>scans++}),codec=inline();
 const options={name:'migrate',indexedDB:model.indexedDB,keeper:{...codec,later:job=>later.push(job)}};
 const store=await ({photo:openBrowserNativePhotoStorage,upload:openBrowserNativeUploadStorage,frame:openBrowserPictureStorage}[kind])(options);
 t.after(()=>{store.close();codec.close();});
 const bytes=bmp24(8,8,3),id=await sha(bytes),stat={ctime:1,mtime:1};
 const records=model.store(kind==='frame'?'pictures':'files');
 const key=kind==='frame'?id:1;
 if(kind==='frame')records.set(key,{id,time:1,bytes,upload:{id,size:bytes.length,name:'Original.bmp',bytes}});
 else{
  const file=kind==='photo'?{name:'petz0.bmp',key:'petz0.bmp'}:{name:'Old.bmp',folder:'Uploads',key:'Uploads\\old.bmp'};
  records.set(key,{...file,id,ordinal:1,stat,bytes});
 }
 assert.equal((await store.mountFiles()).length,1);assert.equal(later.length,1);
 await later.shift()();
 const converted=model.store(kind==='frame'?'pictures':'files').get(key);
 assert.ok(converted.jxl,'the mounted legacy picture was converted');
 if(kind==='frame')assert.ok(converted.upload.jxl,'the original upload was converted too');
 assert.equal(scans,1,'mount already found the entries to convert');
 assert.equal((await store.mountFiles()).length,1);
 assert.equal(later.length,0,'a fully converted library schedules no extra read');
 if(kind!=='upload'){
  delete model.store(kind==='frame'?'pictures':'files').get(key).thumb;
  await store.mountFiles();assert.equal(later.length,1);
  await later.shift()();
  assert.ok(model.store(kind==='frame'?'pictures':'files').get(key).thumb,'a packed file still gets a missing thumbnail');
  assert.equal(scans,3);
 }
});

test('photos stored before this form, BMP, PNG and GIF, are packed after a start and given thumbnails; the old bytes go only once the package rebuilds them',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),stat={ctime:10,mtime:11},photo=bmp24(64,48,3),png=encodePhotoPng(bmp24(16,12,1).subarray(14)),gif=encodePhotoGif(bmp24(20,10,2).subarray(14));
 (await openBrowserNativePhotoStorage({name:'t',indexedDB:model.indexedDB,keeper})).close();
 const rows=[['petz0.bmp',photo,{plain:true}],['petz0.png',png,{}],['petz0.gif',gif,{}]];let ordinal=1;
 for(const [name,bytes,extra]of rows)model.store('files').set(ordinal,{ordinal:ordinal++,key:name,name,id:await sha(bytes),bytes,stat,...extra});
 const store=await openBrowserNativePhotoStorage({name:'t',indexedDB:model.indexedDB,keeper});await store.convert();
 noOldForms(model.rows('files'));assert.ok(model.rows('files').every(row=>row.jxl&&row.thumb));const files=await store.loadFiles();for(const [i,[,bytes]]of rows.entries())assert.ok(same(files[i].bytes,bytes));
 // A stored photo that the packer cannot describe exactly (a bitmap with run lengths) stays as it is, said on the console.
 const other=memoryIndexedDB();(await openBrowserNativePhotoStorage({name:'o',indexedDB:other.indexedDB,keeper})).close();
 other.store('files').set(1,{ordinal:1,key:'petz5.bmp',name:'petz5.bmp',id:await sha(rle8()),bytes:rle8(),stat});
 const warned=[],{warn}=console;console.warn=text=>warned.push(String(text));try{await (await openBrowserNativePhotoStorage({name:'o',indexedDB:other.indexedDB,keeper})).convert();}finally{console.warn=warn;}
 assert.ok(other.rows('files')[0].bytes);assert.equal(warned.length,1);assert.match(warned[0],/cannot be kept as JPEG XL/);
});

test('uploads: a bitmap in C:\\Uploads is packed before it is written and returned exactly, and so is the Editor\'s PCM sound; other files stay as they are',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserNativeUploadStorage({name:'t',indexedDB:model.indexedDB,keeper});
 const picture=bmp8(96,64),pet=Uint8Array.from({length:600},(_,i)=>i*7&255),sound=wav({seconds:0.05}),stat={ctime:3,mtime:4};
 const head=await store.commit({folder:'Uploads',name:'Backdrop.bmp',bytes:picture,stat,expectedId:null});await store.commit({folder:'Uploads',name:'Friend.pet',bytes:pet,stat,expectedId:null});await store.commit({folder:'Playscene Editor',name:'Bark.wav',bytes:sound,stat,expectedId:null});
 assert.equal(head.id,await sha(picture));assert.deepEqual(model.rows('files').map(r=>[r.name,r.jxl?'package':'bytes']),[['Backdrop.bmp','package'],['Friend.pet','bytes'],['Bark.wav','package']]);
 const files=await store.loadFiles();assert.ok(same(files[0].bytes,picture)&&same(files[1].bytes,pet)&&same(files[2].bytes,sound));
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Uploads','C:\\Petz\\Resource\\Playscene Editor'],currentDirectory:'C:\\Petz'}),kept=await createBrowserNativeUploadPersistence({store,filesystem:fs});
 assert.ok(same(fs.fileBytes('C:\\Uploads\\Backdrop.bmp'),picture),'the Editor opens the bitmap as it was chosen');assert.ok(same(fs.fileBytes('C:\\Uploads\\Friend.pet'),pet));
 const backup=await exportBrowserPlayerBackup({pets:none,playscenes:none,photos:none,uploads:store}),zip=await members(backup.file);noPackages(zip);assert.ok(same(zip['Uploads/Backdrop.bmp'],picture)&&same(zip['Playscene Editor/Bark.wav'],sound));
 // A bitmap the packer cannot describe is not kept (the game still has it), and said; the others are.
 // So is a PNG or GIF chosen past the dialog's filter that the photo writers did not make: no picture is stored as itself.
 const png=Uint8Array.of(0x89,0x50,0x4e,0x47,13,10,26,10,...Array(40).fill(1)),gif=new TextEncoder().encode('GIF89a'+'x'.repeat(40));
 const warned=[],{warn}=console;console.warn=text=>warned.push(String(text));try{for(const [name,bytes]of [['Coded.bmp',rle8()],['Shot.png',png],['Shot.gif',gif]]){fs.mountFile({path:'C:\\Uploads\\'+name,bytes});kept.added('C:\\Uploads\\'+name,bytes,stat);}await kept.settled();}finally{console.warn=warn;}
 assert.ok(!model.rows('files').some(r=>/^(Coded\.bmp|Shot\.png|Shot\.gif)$/.test(r.name)));assert.equal(warned.length,3);
 // A file the game deletes leaves the store.
 assert.equal(fs.removeFile('C:\\Uploads\\Backdrop.bmp'),1);await kept.settled();assert.deepEqual(model.rows('files').map(r=>r.name),['Friend.pet','Bark.wav']);kept.dispose();
 // One stored as its bytes before this form is packed after a start.
 const old=memoryIndexedDB();(await openBrowserNativeUploadStorage({name:'o',indexedDB:old.indexedDB,keeper})).close();old.store('files').set(1,{ordinal:1,key:'Uploads\\old.bmp',folder:'Uploads',name:'Old.bmp',id:await sha(picture),bytes:picture,stat,plain:true});
 const after=await openBrowserNativeUploadStorage({name:'o',indexedDB:old.indexedDB,keeper});await after.convert();noOldForms(old.rows('files'));assert.ok(same((await after.loadFiles())[0].bytes,picture));
 old.rows('files')[0].jxl[30]^=1;await assert.rejects(after.loadFiles(),/Stored upload checksum mismatch\./);
});

for(const change of ['delete','replace','codec failure'])test('Local Files restore rechecks skins changed in another tab during packing: '+change,async()=>{
 const model=memoryIndexedDB(),options={name:'t',indexedDB:model.indexedDB},codec=inline(),stat={ctime:1,mtime:2};
 let entered,release;
 const waiting=new Promise(resolve=>{entered=resolve;}),gate=new Promise(resolve=>{release=resolve;});
 let packs=0;
 const keeper={...codec,async pack(bytes){
  if(++packs===1){entered();await gate;}
  if(change==='codec failure'&&packs===2)throw Error('second skin codec failed');
  return codec.pack(bytes);
 }};
 const tab=await openBrowserLocalFilesStore({...options,keeper:codec}),restore=await openBrowserLocalFilesStore({...options,keeper});
 try{
  const skin=async(name,color)=>{const bytes=skinBmp(color);return{folder:'skinz',name,key:localFileKey('skinz',name),stat,size:bytes.length,id:await sha(bytes),bytes};};
  const a=await skin('A.bmp',[240,16,32]),b=await skin('B.bmp',[32,64,200]);
  await tab.put(a);
  const work=restore.restoreFiles([a,b]);await waiting;
  assert.deepEqual((await tab.list()).map(row=>row.key),[a.key]);
  await tab.remove(a.key);
  let replacement;
  if(change==='replace'){replacement=await skin('A.bmp',[7,23,95]);await tab.put(replacement);}
  release();
  if(change==='codec failure'){
   await assert.rejects(work,/second skin codec failed/);assert.deepEqual(await tab.list(),[]);
  }else{
   assert.deepEqual(await work,{imported:replacement?1:2,duplicates:0,kept:replacement?1:0,total:2});
   for(const entry of [replacement??a,b]){const row=await tab.read(entry.key);assert.equal(row.id,entry.id);assert.ok(same(row.bytes,entry.bytes));}
  }
  assert.equal(packs,replacement?1:2);
 }finally{release();tab.close();restore.close();}
});

test('Local Files: a Case skin is packed before it is written; the window, the game on either runtime, a download and a backup get the BMP',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper}),stat={mtime:1,ctime:1};
 const skin=skinBmp([220,120,40],{trailing:2}),song=wav({seconds:0.05}),key=localFileKey('skinz','Sunset.bmp');
 await store.put({folder:'skinz',name:'Sunset.bmp',bytes:skin,stat});const stored=await store.put({folder:'songz',name:'Tune.wav',bytes:song,stat});
 assert.equal(model.store('files').get(key).packed,true);assert.ok(model.store('bytes').get(key).size<skin.length/4,'the store holds the package from the start');assert.equal(model.store('files').get(stored.key).packed,true,'a song is kept as its sound package');assert.ok(model.store('bytes').get(stored.key).size<stored.size);
 // The list and the bounds still count the BMP.
 assert.deepEqual((await store.list()).map(r=>[r.name,r.size,r.id===undefined]),[['Sunset.bmp',skin.length,false],['Tune.wav',stored.size,false]]);
 const read=await store.read(key);assert.ok(same(read.bytes,skin),'a download is the file that was added');assert.equal(read.id,await sha(skin));
 // Back Up: the BMP as a member; Restore: packed before it is written.
 const entry=await store.backupEntry(key);assert.equal(entry.size,skin.length);assert.ok(same(new Uint8Array(await entry.blob.arrayBuffer()),skin));
 const backup=await exportBrowserPlayerBackup({...others(),localFiles:store}),zip=await members(backup.file);noPackages(zip);assert.ok(same(zip['Local Files/Skinz/Sunset.bmp'],skin));
 const target=memoryIndexedDB(),restored=await openBrowserLocalFilesStore({name:'r',indexedDB:target.indexedDB,keeper});assert.equal((await restoreBrowserPlayerBackup({...others(),localFiles:restored,file:backup.file})).localFiles.imported,2);
 assert.equal(target.store('files').get(key).packed,true);assert.ok(target.store('bytes').get(key).size<skin.length/4);assert.ok(same((await restored.read(key)).bytes,skin));
 // The game, in a worker (the file is read and unpacked when it is first opened) and on the page (read at the start).
 const blobs=new Map();for(const [,blob]of model.store('bytes'))blobs.set(blob,await blob.arrayBuffer());
 for(const readSync of [blob=>blobs.get(blob),null]){
  const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'}),runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:()=>openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper}),readSync,keeper});
  const started=await runtime.start();assert.deepEqual(started.failed,[]);assert.ok(same(fs.fileBytes('C:\\Petz\\Skinz\\Sunset.bmp'),skin),readSync?'worker':'page');assert.deepEqual(runtime.snapshot().failed,[]);
 }
 // A rename keeps the package; replacing the skin stores the new one's package.
 const renamed=await store.rename({key,name:'Dusk.bmp'}),moved=localFileKey('skinz','Dusk.bmp');assert.equal(renamed.packed,true);assert.equal(model.store('files').get(moved).packed,true);assert.ok(same((await store.read(moved)).bytes,skin));
 const other=skinBmp([10,160,160]);await store.put({folder:'skinz',name:'Dusk.bmp',bytes:other,stat,replace:true});assert.equal(model.store('files').get(moved).packed,true);assert.ok(same((await store.read(moved)).bytes,other));
 // A skin stored as its BMP before this form (plain or not) is packed after a start.
 model.store('files').set(localFileKey('skinz','Old.bmp'),{key:localFileKey('skinz','Old.bmp'),folder:'skinz',name:'Old.bmp',id:await sha(skin),size:skin.length,stat,plain:true});model.store('bytes').set(localFileKey('skinz','Old.bmp'),new Blob([skin]));
 await store.convert();assert.equal(model.store('files').get(localFileKey('skinz','Old.bmp')).packed,true);assert.equal(model.store('files').get(localFileKey('skinz','Old.bmp')).plain,undefined);assert.ok(same((await store.read(localFileKey('skinz','Old.bmp'))).bytes,skin));
 // A damaged package is a damaged file: named, left out, and the game starts.
 const whole=new Uint8Array(await model.store('bytes').get(moved).arrayBuffer());whole[whole.length-9]^=1;model.store('bytes').set(moved,new Blob([whole]));
 await assert.rejects(store.read(moved),e=>e.code==='stored');await assert.rejects(store.backupEntry(moved),e=>e.code==='stored');
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'}),runtime=createBrowserLocalFilesRuntime({filesystem:fs,open:()=>openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper}),readSync:()=>whole.buffer,keeper});
 await runtime.start();assert.equal(fs.fileBytes('C:\\Petz\\Skinz\\Dusk.bmp'),null);assert.ok(runtime.snapshot().failed.map(f=>f.name).includes('Dusk.bmp'));
});

test('the conversion runner takes one picture after the other, never rejects, gives packages their thumbnails and reports what cannot be packed',async()=>{
 await loadBrowserPictureJxl({encoder:true});const log=[],packed=packBrowserPictureNow(bmp24(64,48,3)),values={a:{id:'a',bytes:bmp24(64,48)},b:null,c:{id:'c',bytes:bmp24(64,48,2)},d:{id:'d',bytes:Uint8Array.of(1)},e:{id:'e',jxl:packed,sum:'s'}};
 const keeper={pack:async(bytes,{thumb})=>{log.push('pack '+thumb);return bytes.length===1?{reason:'corrupt'}:bytes[54]?undefined:{packed:packBrowserPictureNow(bytes),thumb:Uint8Array.of(9)};},thumb:async(jxl,{side})=>{log.push('thumb '+side);return Uint8Array.of(7);}};
 const convert=createBrowserPictureConversion({keeper,thumb:token=>token==='a'?16:32,refused:(token,reason)=>log.push('refused '+token+' '+reason),pending:async()=>Object.keys(values),read:async token=>values[token],write:async(token,value,form)=>{log.push('write '+token+' '+Object.keys(form).join(','));}});
 await convert();assert.deepEqual(log,['pack 16','write a jxl,sum,size,thumb','pack 32','pack 32','refused d corrupt','thumb 32','write e thumb']);
 log.length=0;await convert(['c','a']);assert.deepEqual(log,['pack 32','pack 16','write a jxl,sum,size,thumb']);
});

// Sounds (browser-sound-flac.js) take the same keeper and the same stores. Every sound is made here: a tone packs
// smaller, noise does not, and a file whose format tag is not PCM is not packed at all.
const noisy=(seconds=0.05)=>{const out=wav({seconds});let seed=9;for(let i=44;i<out.length;i++)out[i]=(seed=(seed*1103515245+12345)>>>0)>>>24;return out;};
const blobBytes=async blob=>new Uint8Array(await blob.arrayBuffer());

test('sounds go through the same keeper: a PCM WAV becomes a smaller sound package and comes back exactly; one that is not smaller or not PCM gives a reason; a damaged package is refused',async()=>{
 const keeper=inline(),tone=wav({seconds:0.2});
 for(const bytes of [tone,wav({rate:44100,channels:2,bits:16,seconds:0.1,extra:true})]){
  const made=await keeper.pack(bytes),id=await sha(bytes);assert.ok(browserSoundKept(made.packed)&&made.packed.length<bytes.length);assert.equal(made.thumb,null);
  assert.ok(same(await keeper.unpack(made.packed),bytes));assert.ok(same(keeper.unpackNow(made.packed),bytes));
  const form=await browserPictureKeptForm(made.packed),info=browserPictureKeptInfo(made.packed);assert.deepEqual(Object.keys(form),['jxl','sum','size']);assert.equal(browserPictureKeptSize(form),bytes.length);
  assert.deepEqual([info.sha256,info.size],[id,bytes.length]);assert.ok(info.head.length>=44&&same(info.head,bytes.subarray(0,info.head.length)));
  assert.equal(await browserPictureKeptCheck(form,id),true);assert.equal(await browserPictureKeptCheck(form,'0'.repeat(64)),false);assert.ok(same(await browserPictureKeptBytes(form,id,keeper),bytes));
 }
 assert.deepEqual(packBrowserSoundNow(noisy()),{reason:'larger'});assert.deepEqual(await keeper.pack(noisy()),{reason:'larger'});assert.deepEqual(await keeper.pack(wav({seconds:0.05,tag:17})),{reason:'sound'});
 const {packed}=await keeper.pack(tone),flipped=packed.slice();flipped[flipped.length-2]^=1;
 for(const bad of [flipped,packed.slice(0,packed.length-3),packed.slice(0,40)]){await assert.rejects(keeper.unpack(bad),e=>typeof e.reason==='string');assert.throws(()=>keeper.unpackNow(bad),e=>typeof e.reason==='string');}
 // The conversion runner marks a sound that stays as its bytes instead of reporting it.
 const log=[],values={a:{id:'a',bytes:tone},b:{id:'b',bytes:noisy()}},convert=createBrowserPictureConversion({keeper,pending:async()=>Object.keys(values),read:async token=>values[token],write:async(token,_value,form)=>{log.push('write '+token+' '+Object.keys(form).join(','));},plain:async token=>{log.push('plain '+token);},refused:token=>log.push('refused '+token)});
 await convert();assert.deepEqual(log,['write a jxl,sum,size','plain b']);
});

test('Local Files: a song is kept as its sound package where that is smaller; the window, the game on either runtime, a download, a backup and a restore get the WAV; a song stored before is packed after a start; a damaged package is refused',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),open=()=>openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper}),store=await open(),stat={mtime:1,ctime:1};
 const song=wav({seconds:0.2}),noise=noisy(),key=localFileKey('songz','Tune.wav'),loud=localFileKey('songz','Hiss.wav'),both=[[key,song],[loud,noise]];
 const put=await store.put({folder:'songz',name:'Tune.wav',bytes:song,stat});await store.put({folder:'songz',name:'Hiss.wav',bytes:noise,stat});
 assert.deepEqual([put.size,put.id,put.packed],[song.length,await sha(song),true]);
 const kept=await blobBytes(model.store('bytes').get(key));assert.ok(browserSoundKept(kept)&&kept.length<song.length,'no row holds the WAV');
 assert.deepEqual([model.store('files').get(loud).packed,model.store('files').get(loud).plain],[undefined,true]);assert.ok(same(await blobBytes(model.store('bytes').get(loud)),noise),'a package that is not smaller is not kept');
 // The list and the bounds count the WAV; a download and Back Up's entry are the WAV.
 assert.deepEqual((await store.list()).map(r=>[r.name,r.size]),[['Hiss.wav',noise.length],['Tune.wav',song.length]]);
 for(const [k,bytes]of both){assert.ok(same((await store.read(k)).bytes,bytes));const entry=await store.backupEntry(k);assert.equal(entry.size,bytes.length);assert.ok(same(await blobBytes(entry.blob),bytes));}
 const backup=await exportBrowserPlayerBackup({...others(),localFiles:store}),zip=await members(backup.file);noPackages(zip);assert.ok(same(zip['Local Files/Songz/Tune.wav'],song)&&same(zip['Local Files/Songz/Hiss.wav'],noise));
 const target=memoryIndexedDB(),restored=await openBrowserLocalFilesStore({name:'r',indexedDB:target.indexedDB,keeper});assert.equal((await restoreBrowserPlayerBackup({...others(),localFiles:restored,file:backup.file})).localFiles.imported,2);
 assert.equal(target.store('files').get(key).packed,true);assert.ok(browserSoundKept(await blobBytes(target.store('bytes').get(key))));assert.equal(target.store('files').get(loud).plain,true);
 for(const [k,bytes]of both)assert.ok(same((await restored.read(k)).bytes,bytes));
 // The game, in a worker (read and rebuilt when first opened) and on the page (read at the start); no picture decoder is asked for.
 const blobs=new Map();for(const [,blob]of model.store('bytes'))blobs.set(blob,await blob.arrayBuffer());
 const folders=()=>createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'}),SONGZ='C:\\Petz\\Resource\\Songz\\';
 // Each start asks the keeper to run its background conversion later (browser-local-files-runtime.js); the keeper's own
 // timer could fire while the rows below are being added and pack one of them first, uncounted. They are run here.
 const afterStart=[];
 for(const readSync of [blob=>blobs.get(blob),null]){
  const fs=folders(),runtime=createBrowserLocalFilesRuntime({filesystem:fs,open,readSync,keeper:{...keeper,later:work=>afterStart.push(work),ready:async()=>assert.fail('a song needs no picture decoder')}});
  assert.deepEqual((await runtime.start()).failed,[]);assert.ok(same(fs.fileBytes(SONGZ+'Tune.wav'),song)&&same(fs.fileBytes(SONGZ+'Hiss.wav'),noise),readSync?'worker':'page');assert.deepEqual(runtime.snapshot().failed,[]);
 }
 assert.equal(afterStart.length,2,'each start schedules one conversion');for(const work of afterStart)await work();
 // Songs stored as their WAV before this form: read as before, packed after a start; one that does not pack smaller is marked and not tried again.
 const old=localFileKey('songz','Old.wav'),raw=localFileKey('songz','Raw.wav');
 for(const [k,name,bytes]of [[old,'Old.wav',song],[raw,'Raw.wav',noise]]){model.store('files').set(k,{key:k,folder:'songz',name,id:await sha(bytes),size:bytes.length,stat});model.store('bytes').set(k,new Blob([bytes]));}
 assert.ok(same((await store.read(old)).bytes,song));
 let packs=0;const later=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper:{...keeper,pack:(bytes,options)=>{packs++;return keeper.pack(bytes,options);}}});
 await later.convert();assert.equal(packs,2);assert.equal(model.store('files').get(old).packed,true);assert.ok(browserSoundKept(await blobBytes(model.store('bytes').get(old))));assert.equal(model.store('files').get(raw).plain,true);
 await later.convert();assert.equal(packs,2,'nothing is tried twice');assert.ok(same((await later.read(old)).bytes,song)&&same((await later.read(raw)).bytes,noise));
 // A damaged package is a damaged file: refused by a read and by Back Up, opened as a missing file and named; a package of another song is found at the start.
 const whole=await blobBytes(model.store('bytes').get(key));whole[whole.length-2]^=1;model.store('bytes').set(key,new Blob([whole]));
 await assert.rejects(store.read(key),e=>e.code==='stored');await assert.rejects(store.backupEntry(key),e=>e.code==='stored');
 const fs=folders(),runtime=createBrowserLocalFilesRuntime({filesystem:fs,open,readSync:()=>whole.buffer,keeper});
 await runtime.start();assert.equal(fs.fileBytes(SONGZ+'Tune.wav'),null);assert.ok(runtime.snapshot().failed.map(f=>f.name).includes('Tune.wav'));
 model.store('bytes').set(key,new Blob([(await keeper.pack(wav({seconds:0.2,hertz:300}))).packed]));assert.deepEqual((await store.handles([key])).damaged.map(d=>d.name),['Tune.wav']);
});

test('uploads: the Editor\'s PCM sound is kept as its sound package and returned exactly; ADPCM and a sound that does not pack smaller stay as their bytes; a row stored before is packed after a start; a damaged package is refused',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),store=await openBrowserNativeUploadStorage({name:'t',indexedDB:model.indexedDB,keeper}),stat={ctime:3,mtime:4},stores={pets:none,playscenes:none,photos:none};
 const bark=wav({seconds:0.2}),coded=wav({seconds:0.05,tag:17}),noise=noisy(),sounds=[['Bark.wav',bark],['Coded.wav',coded],['Hiss.wav',noise]],FOLDER='C:\\Petz\\Resource\\Playscene Editor';
 for(const [name,bytes]of sounds)assert.equal((await store.commit({folder:'Playscene Editor',name,bytes,stat,expectedId:null})).id,await sha(bytes));
 const rows=model.rows('files');assert.deepEqual(rows.map(r=>[r.name,r.jxl?'package':'bytes',r.plain]),[['Bark.wav','package',undefined],['Coded.wav','bytes',true],['Hiss.wav','bytes',true]]);
 assert.ok(browserSoundKept(rows[0].jxl)&&rows[0].jxl.length<bark.length);assert.equal(rows[0].size,bark.length);
 assert.deepEqual((await store.loadFiles()).map(f=>same(f.bytes,sounds.find(([name])=>name===f.name)[1])),[true,true,true]);
 // The game: the Editor's open rebuilds the WAV; no picture decoder is asked for.
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Uploads',FOLDER],currentDirectory:'C:\\Petz'});
 const game=await openBrowserNativeUploadStorage({name:'t',indexedDB:model.indexedDB,keeper:{...keeper,ready:async()=>assert.fail('a sound needs no picture decoder')}}),kept=await createBrowserNativeUploadPersistence({store:game,filesystem:fs});
 for(const [name,bytes]of sounds)assert.ok(same(fs.fileBytes(FOLDER+'\\'+name),bytes),name);kept.dispose();
 // Back Up carries the WAV files; Restore packs them again.
 const backup=await exportBrowserPlayerBackup({...stores,uploads:store}),zip=await members(backup.file);noPackages(zip);for(const [name,bytes]of sounds)assert.ok(same(zip['Playscene Editor/'+name],bytes),name);
 const target=memoryIndexedDB(),restored=await openBrowserNativeUploadStorage({name:'r',indexedDB:target.indexedDB,keeper});
 assert.deepEqual((await restoreBrowserPlayerBackup({...stores,uploads:restored,file:backup.file})).uploads,{imported:3,duplicates:0,kept:0,total:3});
 assert.deepEqual(target.rows('files').map(r=>[r.name,r.jxl?'package':'bytes']),[['Bark.wav','package'],['Coded.wav','bytes'],['Hiss.wav','bytes']]);assert.ok(same((await restored.loadFiles())[0].bytes,bark));
 // Rows stored before this form: read as before, each tried once after a start.
 const old=memoryIndexedDB();(await openBrowserNativeUploadStorage({name:'o',indexedDB:old.indexedDB,keeper})).close();
 for(const [ordinal,name,bytes]of [[1,'Old.wav',bark],[2,'Older.wav',coded]])old.store('files').set(ordinal,{ordinal,key:'Playscene Editor\\'+name.toLowerCase(),folder:'Playscene Editor',name,id:await sha(bytes),bytes,stat});
 let packs=0;const after=await openBrowserNativeUploadStorage({name:'o',indexedDB:old.indexedDB,keeper:{...keeper,pack:(bytes,options)=>{packs++;return keeper.pack(bytes,options);}}});
 assert.ok(same((await after.loadFiles())[0].bytes,bark));await after.convert();await after.convert();assert.equal(packs,2,'each is tried once');
 assert.deepEqual(old.rows('files').map(r=>[r.jxl?'package':'bytes',r.plain]),[['package',undefined],['bytes',true]]);
 const back=await after.loadFiles();assert.ok(same(back[0].bytes,bark)&&same(back[1].bytes,coded));
 old.rows('files')[0].jxl[30]^=1;await assert.rejects(after.loadFiles(),/Stored upload checksum mismatch\./);
});

test('Local Files: a packed file the codec cannot rebuild now (its deadline, a closed keeper) is not called damaged; Back Up says to try again and nothing stored changes',async()=>{
 const keeper=inline(),model=memoryIndexedDB(),stat={mtime:1,ctime:1},song=wav({seconds:0.2}),key=localFileKey('songz','Tune.wav');
 const store=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper});await store.put({folder:'songz',name:'Tune.wav',bytes:song,stat});
 const kept=await blobBytes(model.store('bytes').get(key));assert.ok(browserSoundKept(kept));
 for(const failure of [new DOMException('Picture work timed out after 120 seconds.','TimeoutError'),new DOMException('The picture keeper is closed.','AbortError'),Object.assign(Error('The picture codec is unavailable.'),{unavailable:true})]){
  const late=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper:{...keeper,unpack:async()=>{throw failure;}}}),codec=e=>e.code==='store'&&e.detail==='codec';
  await assert.rejects(late.read(key),codec);await assert.rejects(late.backupEntry(key),codec);
  assert.deepEqual(await late.loadFiles(),{files:[],damaged:[{folder:'songz',name:'Tune.wav',code:'store'}]});
  await assert.rejects(exportBrowserPlayerBackup({...others(),localFiles:late}),error=>/could not be read just now: Tune\.wav/.test(error.message)&&!/damaged|Delete/.test(error.message));
  late.close();
 }
 assert.ok(same(await blobBytes(model.store('bytes').get(key)),kept),'nothing stored changed');assert.ok(same((await store.read(key)).bytes,song));
 // A package that is not the file's is still a damaged file, and Back Up names it so.
 const torn=kept.slice();torn[torn.length-2]^=1;model.store('bytes').set(key,new Blob([torn]));
 await assert.rejects(store.read(key),e=>e.code==='stored'&&e.detail==='checksum');await assert.rejects(exportBrowserPlayerBackup({...others(),localFiles:store}),/damaged: Tune\.wav/);
 store.close();
});

test('inline keeper pack, photo and unpack complete while setTimeout is paused, and a stalled second worker does not disable proven workers',{timeout:5000},async t=>{
 await loadBrowserPictureJxl({encoder:true});
 const bmp=bmp24(32,24,2),png=encodePhotoPng(bmp.subarray(14));
 const pausedClock={setTimeout:()=>0,clearTimeout(){}};
 const keeper=createBrowserPictureKeeper({Worker:null,locks:null,quiet:0,clock:pausedClock});
 t.after(()=>keeper.close());
 const timerMock=t.mock.method(globalThis,'setTimeout',()=>0);
 const packed=await keeper.pack(bmp,{thumb:16});
 assert.ok(packed?.packed&&packed.thumb);
 const photo=await keeper.photo(png,{thumb:16});
 assert.ok(photo?.file&&photo.thumb);
 const photoBack=await keeper.photo(photo.file,{thumb:16});
 assert.ok(photoBack?.file&&same(photoBack.file,photo.file)&&photoBack.thumb);
 const rebuilt=await keeper.unpack(packed.packed);
 assert.ok(same(rebuilt,bmp));
 timerMock.mock.restore();

 // Once Worker 1 has proven module workers work, a second worker that stalls at startup falls back once without disabling workers.
 // Worker 1 holds its first reply until Worker 2 exists, so the second job cannot reuse Worker 1 from the idle pool.
 const clock=keeperClock(),workers=[];let deliverFirst=null;
 class FlakySecondWorker{
  constructor(){this.index=workers.length;workers.push(this);}
  postMessage({bytes}){
   if(this.index===1)return;
   const reply=()=>{this.onmessage({data:{ready:true}});this.onmessage({data:{bytes:bytes.length>4?unpackBrowserPictureNow(bytes):bytes}});};
   if(!this.held){this.held=true;deliverFirst=reply;}else queueMicrotask(reply);
  }
  terminate(){this.ended=true;}
 }
 const warned=[],{warn}=console;console.warn=msg=>warned.push(String(msg));
 const pool=createBrowserPictureKeeper({Worker:FlakySecondWorker,locks:null,slots:2,quiet:0,clock,start:8000});
 try{
  const first=pool.unpack(packed.packed),second=pool.unpack(packed.packed);
  for(let i=0;i<10&&(workers.length<2||!deliverFirst);i++)await keeperTurn();
  assert.equal(workers.length,2,'the second job starts its own worker');
  deliverFirst();
  assert.ok(same(await first,bmp));
  clock.expire(8000);clock.expire(500);
  assert.ok(same(await second,bmp),'the stalled worker\'s job is decoded on the calling thread');
  assert.equal(workers[1].ended,true);
  const third=await pool.unpack(Uint8Array.of(42));
  assert.deepEqual(third,Uint8Array.of(42),'workers remain enabled after a single stalled worker');
  assert.equal(workers.length,2,'the proven worker is reused');
 }finally{
  console.warn=warn;
  pool.close();
 }
 assert.equal(warned.some(msg=>/not used on this visit/.test(msg)),false);
});
