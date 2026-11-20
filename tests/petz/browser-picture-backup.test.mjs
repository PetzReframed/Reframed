import test from 'node:test';import assert from 'node:assert/strict';
import {zipSync,unzipSync} from '../../web/vendor/fflate.js';
import {encodeBackupArchive} from '../../web/shared/browser-file-backup.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,browserRestoreNotice,BROWSER_PLAYER_BACKUP_FORMAT,BROWSER_PLAYER_BACKUP_VERSION} from '../../web/petz/browser-player-backup.js';
import {openBrowserPictureStorage,browserPictureBackupEntries,browserPictureBackupPath,browserPictureBackupMember,BROWSER_PICTURE_BACKUP_VERSION,BROWSER_PICTURE_BACKUP_LIMITS,BROWSER_PICTURE_ROOT} from '../../web/petz/browser-picture-storage.js';
import {createBrowserPictureKeeper,unpackBrowserPictureNow} from '../../web/shared/browser-picture-keep.js';
// The player backup's frame pictures section: the pictures a player put into picture frames (browser-picture-storage.js),
// each Frame Pictures/<SHA-256>.bmp, listed in backup.json's framePictures. The picture store here is the real module
// over a small in-memory model of its one IndexedDB object store; real IndexedDB, the File menu and the game showing a
// restored picture are covered by tests/petz/check_browser_frame_picture_backup.py. A restored picture is packed before it is
// written (browser-picture-keep.js; here on the calling thread), so its stored bytes are read back by unpacking it.
function memoryIndexedDB(){
 const rows=new Map();let made=false;
 const db={createObjectStore(){made=true;},close(){},transaction(_names,mode){
  const draft=new Map(rows),queue=[];let done=false;
  const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});return request;};
  const tx={error:null,abort(){done=true;queueMicrotask(()=>tx.onabort?.());},objectStore:()=>({getAll:()=>ask(()=>[...draft.keys()].sort().map(k=>structuredClone(draft.get(k)))),getAllKeys:()=>ask(()=>[...draft.keys()].sort()),get:k=>ask(()=>structuredClone(draft.get(k))),getKey:k=>ask(()=>draft.has(k)?k:undefined),put:v=>ask(()=>{draft.set(v.id,structuredClone(v));return v.id;})})};
  queueMicrotask(function step(){if(done)return;const next=queue.shift();if(next){next();queueMicrotask(step);return;}done=true;if(mode==='readwrite'){rows.clear();for(const [k,v]of draft)rows.set(k,v);}tx.oncomplete?.();});
  return tx;}};
 return{rows,indexedDB:{open(){const request={};queueMicrotask(()=>{request.result=db;if(!made)request.onupgradeneeded?.();request.onsuccess?.();});return request;}}};
}
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
// The BMP the picture picker stores (normalizeBrowserPicture): 24 bits, a width that is a multiple of four, bottom-up rows.
function picture(width,height,seed){const b=new Uint8Array(54+width*height*3),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,width*height*3,true);for(let i=54;i<b.length;i++)b[i]=(i*31+seed*17)&255;return b;}
async function pictureStore(pictures=[]){const model=memoryIndexedDB();for(const [bytes,time]of pictures)model.rows.set(await sha(bytes),{id:await sha(bytes),bytes,time});return{model,store:await openBrowserPictureStorage({name:'test',indexedDB:model.indexedDB,keeper:createBrowserPictureKeeper({Worker:null,quiet:0})})};}
function stores(){const calls=[],store=kind=>({async loadFiles(){return[];},async restoreFiles(entries){calls.push([kind,entries]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});return{calls,pets:store('pets'),playscenes:store('playscenes'),photos:store('photos')};}
const plain={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]};
const archive=(manifest,members)=>new File([encodeBackupArchive('backup.json',manifest,members)],'petz-player-backup.zip');
const row=async(bytes,time=7)=>{const id=await sha(bytes);return{id,path:browserPictureBackupPath(id),size:bytes.length,ctime:time,mtime:time};};
const section=(...files)=>({framePictures:{version:1,files}});
const bytesOf=r=>r.bytes??unpackBrowserPictureNow(r.jxl),rowsOf=model=>[...model.rows.values()].map(r=>({id:r.id,time:r.time,bytes:[...bytesOf(r)]})).sort((a,b)=>a.id<b.id?-1:1);
const A=picture(4,2,1),B=picture(8,3,2),C=picture(4,1,3);

test('Back Up carries each stored frame picture as its own checked member, newest first; Restore returns them to an empty store with the same bytes, names and times',async()=>{
 const source=await pictureStore([[A,100],[B,300],[C,200]]),ids=[await sha(B),await sha(C),await sha(A)],first=await exportBrowserPlayerBackup({...stores(),framePictures:source.store}),again=await exportBrowserPlayerBackup({...stores(),framePictures:source.store});
 assert.equal(first.framePictures,3);assert.equal(Object.hasOwn(first,'framePicturesLeftOut'),false);assert.deepEqual(new Uint8Array(await first.file.arrayBuffer()),new Uint8Array(await again.file.arrayBuffer()),'the same store gives the same archive');
 const members=unzipSync(new Uint8Array(await first.file.arrayBuffer()));
 assert.deepEqual(Object.keys(members),['backup.json',...ids.map(id=>'Frame Pictures/'+id+'.bmp')]);assert.deepEqual([...members['Frame Pictures/'+ids[0]+'.bmp']],[...B]);assert.deepEqual([...members['Frame Pictures/'+ids[2]+'.bmp']],[...A]);
 assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),{...plain,framePictures:{version:1,files:[{id:ids[0],path:'Pictures\\'+ids[0]+'.bmp',size:B.length,ctime:300,mtime:300},{id:ids[1],path:'Pictures\\'+ids[1]+'.bmp',size:C.length,ctime:200,mtime:200},{id:ids[2],path:'Pictures\\'+ids[2]+'.bmp',size:A.length,ctime:100,mtime:100}]}});
 assert.equal(BROWSER_PICTURE_BACKUP_VERSION,1);assert.equal(browserPictureBackupMember(ids[0]),'Frame Pictures/'+ids[0]+'.bmp');
 const target=await pictureStore(),others=stores(),result=await restoreBrowserPlayerBackup({...others,framePictures:target.store,file:first.file});
 assert.deepEqual(result,{pets:{imported:0,duplicates:0,kept:0,total:0},playscenes:{imported:0,duplicates:0,kept:0,total:0},photos:{imported:0,duplicates:0,kept:0,total:0},framePictures:{imported:3,duplicates:0,kept:0,total:3}});
 assert.deepEqual(rowsOf(target.model),rowsOf(source.model));
 // The game finds each where its frame names it.
 const files=await target.store.loadFiles();assert.deepEqual(files.map(f=>f.path).sort(),ids.map(id=>BROWSER_PICTURE_ROOT+'\\'+id+'.bmp').sort());assert.deepEqual(files.find(f=>f.path.includes(ids[0])).stat,{ctime:300,mtime:300});
 // The restored store backs up to the same archive.
 assert.deepEqual(new Uint8Array(await(await exportBrowserPlayerBackup({...stores(),framePictures:target.store})).file.arrayBuffer()),new Uint8Array(await first.file.arrayBuffer()));
});

test('a picture this browser already stores is kept as it is and counted; only the missing ones are added',async()=>{
 const zip=(await exportBrowserPlayerBackup({...stores(),framePictures:(await pictureStore([[A,100],[B,300]])).store})).file;
 const target=await pictureStore([[A,5],[C,6]]),before=rowsOf(target.model).filter(r=>r.bytes.length!==B.length),result=await restoreBrowserPlayerBackup({...stores(),framePictures:target.store,file:zip});
 assert.deepEqual(result.framePictures,{imported:1,duplicates:1,kept:0,total:2});
 assert.deepEqual(rowsOf(target.model).filter(r=>r.bytes.length!==B.length),before,'the stored picture keeps its own time and bytes; another stored picture is untouched');
 const added=target.model.rows.get(await sha(B));assert.deepEqual([added.id,added.time,added.bytes,[...bytesOf(added)]],[await sha(B),300,undefined,[...B]],'added as its package');
 assert.deepEqual((await restoreBrowserPlayerBackup({...stores(),framePictures:target.store,file:zip})).framePictures,{imported:0,duplicates:2,kept:0,total:2});
 const i18n=createBrowserI18n(),n=(imported,duplicates=0)=>({imported,duplicates,kept:0,total:imported+duplicates});
 assert.equal(browserRestoreNotice({pets:n(1),playscenes:n(0),photos:n(0),framePictures:n(1,1),settings:{keys:3}},i18n),'Restored 1 pet, 0 playscenes, 0 photos, 1 frame picture and game settings, room contents and Case toys. 1 item already stored under the same name was kept.');
 assert.equal(browserRestoreNotice({pets:n(0),playscenes:n(0),photos:n(0),framePictures:n(2)},i18n),'Restored 0 pets, 0 playscenes, 0 photos and 2 frame pictures.');
 for(const key of ['count.frame_picture','backup.framePicturesLeftOut'])assert.notEqual(i18n.t(key,{count:2}),key,key);assert.equal(i18n.t('backup.framePicturesLeftOut',{count:1}),' 1 older frame picture was left out: a backup carries at most 1,000 frame pictures and 1,024 MB of them.');
});

test('the pictures are written after the other files and before the settings that name them',async()=>{
 const order=[],others=stores(),bytes=new TextEncoder().encode(JSON.stringify({format:'petz-browser-settings',version:1,entries:[['petz-port.frame-rate','60']]}));
 const target=await pictureStore(),restoreFiles=target.store.restoreFiles;
 const result=await restoreBrowserPlayerBackup({...others,framePictures:{...target.store,async restoreFiles(entries){order.push('pictures after '+others.calls.length+' stores');return restoreFiles(entries);}},settings:{loadEntries:()=>[],restoreEntries(entries){order.push('settings');return{keys:entries.length};}},
  file:archive({...plain,...section(await row(A)),settings:{id:await sha(bytes),size:bytes.length,keys:1}},{[browserPictureBackupMember(await sha(A))]:A,'Settings/storage.json':bytes}),beforeRestore:async()=>{order.push('close');assert.equal(target.model.rows.size,0);return true;}});
 assert.deepEqual(order,['close','pictures after 3 stores','settings']);assert.deepEqual(result.framePictures,{imported:1,duplicates:0,kept:0,total:1});
 // Declining to close the game writes no picture.
 const untouched=await pictureStore();assert.equal(await restoreBrowserPlayerBackup({...stores(),framePictures:untouched.store,file:archive({...plain,...section(await row(A))},{[browserPictureBackupMember(await sha(A))]:A}),beforeRestore:async()=>false}),null);assert.equal(untouched.model.rows.size,0);
});

test('a browser without frame pictures writes no section, and a backup without the section restores as before',async()=>{
 const empty=await pictureStore(),withStore=await exportBrowserPlayerBackup({...stores(),framePictures:empty.store}),without=await exportBrowserPlayerBackup(stores());
 assert.equal(Object.hasOwn(withStore,'framePictures'),false);assert.deepEqual(new Uint8Array(await withStore.file.arrayBuffer()),new Uint8Array(await without.file.arrayBuffer()));
 assert.deepEqual(JSON.parse(new TextDecoder().decode(unzipSync(new Uint8Array(await withStore.file.arrayBuffer()))['backup.json'])),plain);
 // An older backup: this browser's own pictures are left alone, and the result has no such section.
 const target=await pictureStore([[A,5]]),before=rowsOf(target.model),others=stores(),result=await restoreBrowserPlayerBackup({...others,framePictures:target.store,file:archive(plain,{})});
 assert.deepEqual(result,{pets:{imported:0,duplicates:0,kept:0,total:0},playscenes:{imported:0,duplicates:0,kept:0,total:0},photos:{imported:0,duplicates:0,kept:0,total:0}});assert.deepEqual(rowsOf(target.model),before);assert.equal(others.calls.length,3);
 // The page that restores it need not have a picture store either.
 assert.equal(Object.hasOwn(await restoreBrowserPlayerBackup({...stores(),file:archive(plain,{})}),'framePictures'),false);
});

test('a tampered, foreign, misnamed or unlisted picture refuses the whole backup before the game closes or anything is written',async()=>{
 const idA=await sha(A),idB=await sha(B),memberA=browserPictureBackupMember(idA),memberB=browserPictureBackupMember(idB),good={[memberA]:A,[memberB]:B},rows=[await row(A),await row(B)];
 const refuses=async(manifest,members,text,file=null)=>{const others=stores(),target=await pictureStore();let asked=0;
  await assert.rejects(restoreBrowserPlayerBackup({...others,framePictures:target.store,file:file??archive(manifest,members),confirmSettings:async()=>{asked++;return true;},beforeRestore:async()=>{asked++;return true;}}),error=>{assert.match(error.message,text);return true;});
  assert.equal(asked,0);assert.deepEqual(others.calls,[]);assert.equal(target.model.rows.size,0,'no picture written');};
 await restoreBrowserPlayerBackup({...stores(),framePictures:(await pictureStore()).store,file:archive({...plain,...section(...rows)},good)});
 // One changed pixel: the member no longer has the content its name and entry state.
 const changed=A.slice();changed[60]^=1;await refuses({...plain,...section(...rows)},{...good,[memberA]:changed},/checksum mismatch/);
 // The changed picture under its own new content ID still has to be named by it.
 await refuses({...plain,...section({...rows[0],id:await sha(changed)},rows[1])},{...good,[memberA]:changed},/missing or malformed entries/);
 // Not a picture at all, a BMP of another kind, and a BMP whose header has more than the picker writes.
 const as=async bytes=>{const id=await sha(bytes);return[{...plain,...section({id,path:browserPictureBackupPath(id),size:bytes.length,ctime:7,mtime:7})},{[browserPictureBackupMember(id)]:bytes}];};
 const text=new TextEncoder().encode('<script>alert(1)</script>'.repeat(4)),deep=A.slice(),odd=picture(5,2,1),cut=A.subarray(0,A.length-3),palette=A.slice(),reserved=A.slice(),image=A.slice(),topDown=A.slice();
 new DataView(deep.buffer).setUint16(28,32,true);new DataView(palette.buffer).setUint32(46,256,true);new DataView(reserved.buffer).setUint32(6,1,true);new DataView(image.buffer).setUint32(34,0,true);new DataView(topDown.buffer).setInt32(22,-2,true);
 for(const bytes of [text,deep,odd,cut,palette,reserved,image,topDown])await refuses(...await as(bytes),/holds a picture the game cannot use/);
 // Sizes are never taken from the list: an entry must state its member's size, within one picture's bound.
 await refuses({...plain,...section({...rows[0],size:A.length+1},rows[1])},good,/size mismatch/);
 for(const size of [0,53,16*1024*1024+1,2**40,-1,1.5,'78'])await refuses({...plain,...section({...rows[0],size},rows[1])},good,/missing or malformed entries/);
 // Names: only the content ID, in this folder, as a .bmp.
 for(const path of ['Pictures\\..\\'+idA+'.bmp','Pictures\\'+idB+'.bmp','Pictures\\'+idA+'.BMP','pictures\\'+idA+'.bmp','C:\\Petz\\Pictures\\'+idA+'.bmp','PetzPix\\'+idA+'.bmp','Pictures\\'+idA.toUpperCase()+'.bmp',null])await refuses({...plain,...section({...rows[0],path},rows[1])},good,/missing or malformed entries/);
 for(const member of ['Frame Pictures/../'+idA+'.bmp','Frame Pictures/sub/'+idA+'.bmp','Frame Pictures/'+idA+'.BMP','Frame Pictures/'+idA.slice(1)+'.bmp','Frame Pictures/'+idA+'.bmp.exe','Frame Pictures\\'+idA+'.bmp','frame pictures/'+idA+'.bmp','Frame Pictures/x.bmp'])
  await refuses(null,null,/unsafe, unexpected, or duplicate ZIP path/,new File([zipSync({'backup.json':new TextEncoder().encode(JSON.stringify({...plain,...section(...rows)})),[member]:A,[memberB]:B},{level:0})],'x.zip'));
 // Every member is a listed picture and every listed picture a member.
 await refuses({...plain,...section(rows[0])},good,/do not match its backup\.json list/);await refuses({...plain,...section(...rows)},{[memberA]:A},/do not match its backup\.json list/);await refuses(plain,good,/do not match its backup\.json list/);
 await refuses({...plain,...section(rows[0],rows[0])},{[memberA]:A},/duplicate pictures/);
 // Times, entry shape, section shape and version.
 for(const bad of [{...rows[0],ctime:8},{...rows[0],ctime:2**31,mtime:2**31},{...rows[0],ctime:1.5,mtime:1.5},{...rows[0],extra:1},{id:idA,path:rows[0].path,size:A.length},null,[],idA])await refuses({...plain,...section(bad,rows[1])},good,/missing or malformed entries/);
 for(const bad of [rows,{files:rows},{version:1},{version:1,files:rows,extra:1},{version:1,files:{}},null,'x'])await refuses({...plain,framePictures:bad},good,/missing or malformed entries/);
 for(const version of [0,2,'1'])await refuses({...plain,framePictures:{version,files:rows}},good,/form this game does not read/);
 // A page without a picture store cannot take the section.
 await assert.rejects(restoreBrowserPlayerBackup({...stores(),file:archive({...plain,...section(...rows)},good)}),/need the picture store/);
});

test('a backup another ZIP tool compressed restores the same pictures; each entry keeps a Blob, not bytes',async()=>{
 const idA=await sha(A),flat=picture(64,64,0).fill(9,54),idF=await sha(flat),manifest={...plain,...section(await row(A),await row(flat))};
 const zip=new File([zipSync({'backup.json':new TextEncoder().encode(JSON.stringify(manifest)),[browserPictureBackupMember(idA)]:[A,{level:0}],[browserPictureBackupMember(idF)]:[flat,{level:9}]})],'x.zip');assert.ok(zip.size<flat.length);
 const target=await pictureStore();assert.deepEqual((await restoreBrowserPlayerBackup({...stores(),framePictures:target.store,file:zip})).framePictures,{imported:2,duplicates:0,kept:0,total:2});
 assert.deepEqual([...bytesOf(target.model.rows.get(idF))],[...flat]);assert.deepEqual([...bytesOf(target.model.rows.get(idA))],[...A]);
 // One member at a time: read() is asked for a picture only after the one before it was checked, and nothing but its Blob is kept.
 const log=[],member=bytes=>({size:bytes.length,async read(){log.push('read '+bytes.length);return bytes.slice();},blob:()=>new Blob([bytes])});
 const entries=await browserPictureBackupEntries(manifest.framePictures,async name=>{log.push('ask');return name===browserPictureBackupMember(idA)?member(A):member(flat);});
 assert.deepEqual(log,['ask','read '+A.length,'ask','read '+flat.length]);assert.deepEqual(entries.map(e=>Object.keys(e).sort()),[['blob','id','member','size','time'],['blob','id','member','size','time']]);assert.ok(entries.every(e=>e.blob instanceof Blob));
});

test('limits: a backup with more pictures or more bytes than it may carry is refused before any picture is read; Back Up leaves out the oldest beyond them and says how many',async()=>{
 assert.deepEqual(BROWSER_PICTURE_BACKUP_LIMITS,{files:1000,totalBytes:1024*1024*1024});
 const none=async()=>assert.fail('no member is read'),fake=(n,size=66)=>Array.from({length:n},(_,i)=>{const id=i.toString(16).padStart(64,'0');return{id,path:browserPictureBackupPath(id),size,ctime:i,mtime:i};});
 await assert.rejects(browserPictureBackupEntries({version:1,files:fake(1001)},none),/It has 1001 frame pictures, and a backup carries at most 1000 of them\./);
 await assert.rejects(browserPictureBackupEntries({version:1,files:fake(65,16*1024*1024)},none),/take more than 1024 MB together/);
 await assert.rejects(browserPictureBackupEntries({version:1,files:fake(3)},none,{files:2,totalBytes:1000}),/at most 2 of them/);await assert.rejects(browserPictureBackupEntries({version:1,files:fake(3)},none,{files:5,totalBytes:197}),/take more than/);
 await assert.rejects(restoreBrowserPlayerBackup({...stores(),framePictures:(await pictureStore()).store,file:archive({...plain,framePictures:{version:1,files:fake(1001)}},{})}),/It has 1001 frame pictures/);
 // 1,002 small stored pictures: the 1,000 newest are carried.
 const small=Array.from({length:1002},(_,i)=>{const bytes=picture(4,1,0);new DataView(bytes.buffer).setUint32(54,i,true);return[bytes,5000-i];}),source=await pictureStore(small),result=await exportBrowserPlayerBackup({...stores(),framePictures:source.store});
 assert.equal(result.framePictures,1000);assert.equal(result.framePicturesLeftOut,2);
 const listed=JSON.parse(new TextDecoder().decode(unzipSync(new Uint8Array(await result.file.arrayBuffer()),{filter:f=>f.name==='backup.json'})['backup.json'])).framePictures.files;
 assert.equal(listed.length,1000);assert.deepEqual([listed[0].mtime,listed.at(-1).mtime],[5000,4001]);
 const target=await pictureStore();assert.deepEqual((await restoreBrowserPlayerBackup({...stores(),framePictures:target.store,file:result.file})).framePictures,{imported:1000,duplicates:0,kept:0,total:1000});assert.equal(target.model.rows.size,1000);
 // Bytes: 65 pictures of 16 MiB (stated sizes only: the members are stand-ins) are one more than 1,024 MiB holds.
 const big=16*1024*1024,stated={list:async()=>Array.from({length:65},(_,i)=>i),backupEntry:async i=>({id:i.toString(16).padStart(64,'0'),size:big,time:i,crc:0,blob:{size:big}})},heavy=await exportBrowserPlayerBackup({...stores(),framePictures:stated});
 assert.equal(heavy.framePictures,64);assert.equal(heavy.framePicturesLeftOut,1);
});

test('a stored picture that no longer passes its checks stops Back Up',async()=>{
 const source=await pictureStore([[A,1],[B,2]]);source.model.rows.get(await sha(A)).bytes[60]^=1;
 await assert.rejects(exportBrowserPlayerBackup({...stores(),framePictures:source.store}),/A stored frame picture is damaged\./);
 assert.equal(await source.store.backupEntry('0'.repeat(64)),null,'a picture deleted meanwhile is not in the backup');
});
