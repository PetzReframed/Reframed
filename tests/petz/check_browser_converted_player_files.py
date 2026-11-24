"""The player's files kept in converted forms (songs, Editor sounds, playscenes, mod tracks, breed files), in Edge with
real IndexedDB, Web Locks and the codec worker, on a page served by the project's own handler, through the page's own
modules. Docs: formats/converted-formats.md, petz/interface/file-storage.md ("Sounds kept as sound packages", "Containers kept as forms").

It needs no game and, but for the breed step, no assets: every other file is made in the page. Stages, one JSON line each:
- upgrade: rows written straight into IndexedDB in the shapes the previous build stored (no packed / plain marks) are
  read through each store's own readers, converted by the store's convert(), and read again; every file is compared by
  SHA-256 with what was seeded, a file with a gain is then a package with no raw bytes, one without is marked plain;
- writes: new files through the stores' public writes (Local Files put, an Editor sound commit, an Editor save);
- backup: exportBrowserPlayerBackup's ZIP holds each file's own bytes; restored into deleted databases, read back equal;
- worker: a 26 MB song packed and unpacked by the keeper's worker (the jobs posted to it and answered by it are
  counted), then added to Local Files; the milliseconds are in evidence.json;
- mods: a staged pack's record put back into the previous build's shape, read, converted, read;
- breed: only with resources/petz (a breed made from the shipped Calico, as tests/petz/browser-container-form.test.mjs
  makes it); skipped, and said so, without it.
A mismatch stops the check with "<step> | <file> | <what>" and a non-zero exit.
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT))
import argparse, base64, json, tempfile, threading, time, traceback
from unittest.mock import patch
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.shared.server import PetzHTTPServer, handler_for

STAGES = ('upgrade', 'writes', 'backup', 'worker', 'mods', 'breed')
FIXTURE = ROOT / 'tests/petz/playscene-fixture.mjs'  # no imports of its own: given to the page as /__check/playscene-fixture.mjs
PAGE = r"""async()=>{
 const [keep,local,uploads,scenes,forms,playerBackup,archive,fixture]=await Promise.all(['/shared/browser-picture-keep.js','/petz/browser-local-files-store.js','/petz/browser-native-upload-storage.js','/petz/browser-native-playscene-storage.js','/petz/browser-container-form.js','/petz/browser-player-backup.js','/shared/browser-file-backup.js','/__check/playscene-fixture.mjs'].map(m=>import(m)));
 const run=crypto.randomUUID(),DB=Object.fromEntries(['local','uploads','scenes','mods','breed-gain','breed-plain','breed-new'].map(n=>[n,'converted-check-'+n+'-'+run]));
 const STAT={mtime:1700000000,ctime:1690000000},ENGINE='git-'+'0'.repeat(40);
 const fail=(step,file,what)=>{throw Error(step+' | '+file+' | '+what);};
 const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const marked=(b,text)=>b instanceof Uint8Array&&b.length>=text.length&&[...text].every((c,i)=>b[i]===c.charCodeAt(0));
 const plainBytes=async v=>v instanceof Blob?new Uint8Array(await v.arrayBuffer()):v;
 const ms=at=>Math.round(performance.now()-at);
 // A file read back is the file that was seeded: its length and its SHA-256.
 async function equal(step,f,got){if(!(got instanceof Uint8Array))fail(step,f.label,'no bytes were read');const id=got.length===f.bytes.length?await sha(got):null;if(id!==f.id)fail(step,f.label,'the bytes differ: read '+got.length+' bytes'+(id?', SHA-256 '+id:'')+'; expected '+f.bytes.length+' bytes, SHA-256 '+f.id);}
 // The observable for the worker path: every job posted to a codec worker (its op and what its bytes are) and every
 // message a worker answered a job with. The keeper settles a job only from its worker's message, or runs it on the
 // calling thread after a worker error or a worker that did not start: then a posted job has no answer, the counts
 // differ and open names it. A worker's {ready: true} (said once when its modules have run: the keeper's start
 // handshake, browser-picture-keep-worker.js) answers no job and is counted apart, as started.
 const jobs=[],open=new Map(),counts={made:0,started:0,answered:0,failed:0},Native=globalThis.Worker;
 const unanswered=()=>'unanswered: '+([...open.values()].join()||'none')+'; '+JSON.stringify({...counts,posted:jobs.length});
 const what=b=>keep.browserSoundFile(b)?'wav':keep.browserSoundKept(b)?'sound-package':forms.browserContainerKept(b)?'form':'picture';
 class Counted extends Native{constructor(...a){super(...a);counts.made++;this.addEventListener('message',e=>{if(e.data?.ready===true){counts.started++;return;}open.delete(this);if(e.data?.error)counts.failed++;else counts.answered++;});}
  postMessage(message,...rest){const job=String(message?.op)+':'+what(message?.bytes);jobs.push(job);open.set(this,'job '+jobs.length+' '+job);return super.postMessage(message,...rest);}}
 globalThis.Worker=Counted; //the Mods store packs through the page's shared keeper, made after this
 // quiet: an hour, so nothing is converted behind the check; it calls each store's convert() itself.
 const keeper=keep.createBrowserPictureKeeper({Worker:Counted,quiet:3600000});
 // Synthetic files. A tone with a little noise packs clearly smaller as FLAC; white noise does not.
 let state=0x9e3779b9;const rnd=()=>{state^=state<<13;state>>>=0;state^=state>>>17;state^=state<<5;state>>>=0;return state;};
 const tone=(rate,hertz=440)=>(i,c)=>Math.round(Math.sin(2*Math.PI*hertz*i/rate+c)*9000)+(rnd()&63)-32,soft=(i,c)=>Math.round(Math.sin(i/20+c)*60)+(rnd()&3)-2,hiss=()=>(rnd()&255)-128;
 // A PCM WAV with the 44-byte header of the game's own songs (what Local Files stores: browser-local-files-types.js wave).
 function wave({rate=22050,channels=1,bits=16,frames,sample}){
  const align=channels*bits/8,out=new Uint8Array(44+frames*align),d=new DataView(out.buffer),text=(at,t)=>{for(let i=0;i<4;i++)out[at+i]=t.charCodeAt(i);};
  text(0,'RIFF');d.setUint32(4,out.length-8,true);text(8,'WAVE');text(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,channels,true);d.setUint32(24,rate,true);d.setUint32(28,rate*align,true);d.setUint16(32,align,true);d.setUint16(34,bits,true);text(36,'data');d.setUint32(40,frames*align,true);
  for(let i=0,at=44;i<frames;i++)for(let c=0;c<channels;c++){const s=sample(i,c);if(bits===8)out[at++]=s+128;else{d.setInt16(at,s,true);at+=2;}}
  return out;}
 const bmp=(width,height,seed=0)=>{const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=(x*2+seed*40)&255;b[o+1]=(y*3+seed)&255;b[o+2]=((x+y)>>1)&255;}return b;};
 // IndexedDB, directly: seed() writes rows as they are, dump() answers [key, value] of a store.
 const idb=(name,stores,mode,work)=>new Promise((yes,no)=>{const r=indexedDB.open(name);r.onerror=()=>no(r.error);r.onsuccess=()=>{const db=r.result;try{const t=db.transaction(stores,mode),out=work(t);t.oncomplete=()=>{db.close();yes(out);};t.onabort=()=>{db.close();no(t.error??Error('IndexedDB transaction aborted'));};}catch(e){db.close();no(e);}};});
 const seed=(name,writes)=>idb(name,[...new Set(writes.map(w=>w[0]))],'readwrite',t=>{for(const [store,value,key]of writes)key===undefined?t.objectStore(store).put(value):t.objectStore(store).put(value,key);});
 const dump=(name,store)=>idb(name,[store],'readonly',t=>{const out=[],q=t.objectStore(store).openCursor();q.onsuccess=()=>{const c=q.result;if(c){out.push([c.key,c.value]);c.continue();}};return out;});
 const wipe=name=>new Promise((yes,no)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=()=>yes();r.onerror=()=>no(r.error);});
 // The files of the check: store 'local' (Local Files), 'upload' or 'scene'; mark: the package a file with a gain is
 // kept as ('PZSF' sound, 'PZJF' form), null for a file that stays as its bytes.
 const files=[];
 async function file(store,folder,name,bytes,mark=null){const f={label:(folder?folder+'/':'')+name,store,folder,name,bytes,id:await sha(bytes),mark};files.push(f);return f;}
 const keyOf=f=>f.store==='local'?local.localFileKey(f.folder,f.name):f.store==='upload'?f.folder+'\\'+f.name.toLowerCase():f.name.toLowerCase();
 const S={};
 const openAll=async()=>{S.L=await local.openBrowserLocalFilesStore({name:DB.local,keeper});S.U=await uploads.openBrowserNativeUploadStorage({name:DB.uploads,keeper});S.P=await scenes.openBrowserNativePlaysceneStorage({name:DB.scenes,keeper});};
 const closeAll=()=>{S.L.close();S.U.close();S.P.close();},ready=async()=>{if(!S.L)await openAll();}; //ready: a stage run without the ones before it
 // The stores' public read paths: Local Files read() (the window's download), the uploads' and playscenes' loadFiles().
 const read={local:async f=>(await S.L.read(keyOf(f)))?.bytes,upload:async f=>(await S.U.loadFiles()).find(x=>x.key===keyOf(f))?.bytes,scene:async f=>(await S.P.loadFiles()).find(x=>x.key===keyOf(f))?.bytes};
 const readAll=async step=>{for(const f of files)await equal(step,f,await read[f.store](f));};
 // What the database holds for a file: a package and no raw bytes where it has a gain, else the bytes, marked plain.
 async function storedLocal(step,f,name=DB.local){
  const key=local.localFileKey(f.folder,f.name),row=(await dump(name,'files')).find(([k])=>k===key)?.[1],value=await plainBytes((await dump(name,'bytes')).find(([k])=>k===key)?.[1]);
  if(!row||!(value instanceof Uint8Array))fail(step,f.label,'its row is gone');
  if(row.id!==f.id||row.size!==f.bytes.length)fail(step,f.label,'its record names another file: '+JSON.stringify(row));
  if(f.mark){if(row.packed!==true||row.plain!==undefined)fail(step,f.label,'its record is not marked packed: '+JSON.stringify(row));if(!marked(value,f.mark)||value.length>=f.bytes.length)fail(step,f.label,'the store holds '+value.length+' bytes that are not a smaller '+f.mark+' package');}
  else{if(row.packed!==undefined||row.plain!==true)fail(step,f.label,'its record is not marked plain: '+JSON.stringify(row));await equal(step+' (the stored bytes)',f,value);}
  return value.length;}
 async function storedRow(step,f){
  const row=(await dump(f.store==='upload'?DB.uploads:DB.scenes,'files')).map(([,v])=>v).find(v=>v.key===keyOf(f));
  if(!row)fail(step,f.label,'its row is gone');if(row.id!==f.id)fail(step,f.label,'its row names another file');
  if(f.mark){if(!marked(row.jxl,f.mark)||'bytes' in row||row.plain!==undefined)fail(step,f.label,'its row is not a '+f.mark+' package without raw bytes: '+Object.keys(row));if(row.size!==f.bytes.length||row.sum!==await sha(row.jxl)||row.jxl.length>=f.bytes.length)fail(step,f.label,'its package record does not describe the file');return row.jxl.length;}
  if(row.plain!==true||row.jxl!==undefined)fail(step,f.label,'its row is not marked plain: '+Object.keys(row));await equal(step+' (the stored bytes)',f,row.bytes);return row.bytes.length;}
 const storedAll=async step=>{const out={};for(const f of files)out[f.label]={bytes:f.bytes.length,stored:f.store==='local'?await storedLocal(step,f):await storedRow(step,f)};return out;};
 // The game's readers at a start: Local Files handles() and the synchronous unpack of the game's open
 // (browser-local-files-runtime.js line 68), the uploads' and playscenes' mountFiles().
 async function mounted(step){
  const songs=files.filter(f=>f.store==='local'),{files:handles,damaged}=await S.L.handles(songs.map(keyOf));if(damaged.length)fail(step,damaged[0].folder+'/'+damaged[0].name,'handles() names it damaged ('+damaged[0].code+')');
  for(const f of songs){const entry=handles.find(x=>x.key===keyOf(f));if(!entry)fail(step,f.label,'handles() left it out');let bytes=new Uint8Array(await entry.blob.arrayBuffer());if(entry.packed)bytes=keeper.unpackNow(bytes);await equal(step,f,bytes);}
  const up=await S.U.mountFiles(),sc=await S.P.mountFiles();
  for(const f of files.filter(f=>f.store!=='local')){const entry=(f.store==='upload'?up:sc).find(x=>x.key===keyOf(f));if(!entry)fail(step,f.label,'mountFiles() left it out');await equal(step,f,entry.bytes??entry.load());}}
 const shape=async()=>JSON.stringify([(await dump(DB.local,'files')).map(([,v])=>v),(await dump(DB.local,'bytes')).map(([k,v])=>[k,v.size??v.length]),...await Promise.all([DB.uploads,DB.scenes].map(async n=>(await dump(n,'files')).map(([k,v])=>[k,Object.keys(v).sort().join(),v.sum??null])))]);
 const scene=(name,width,height,sounds=[])=>fixture.buildEditorPlayscene({name,backdrop:bmp(width,height,2),floor:{sounds:sounds.map(s=>s.name)},sounds});

 // 1. Rows as the previous build wrote them, read, converted, read.
 async function upgrade(){
  const step='upgrade',result={};
  await openAll();closeAll(); //the databases, made by the stores' own code
  // Local Files, files row {key, folder, name, id, size, stat} and the bytes under the same key (browser-local-files-store.js
  // put, line 195, less packed / plain; record(), line 49; the old rows of tests/petz/browser-local-files-lazy.test.mjs
  // line 96 and browser-container-form.test.mjs line 199). The bytes are a Blob, or an array from a build before that
  // (the store's header comment, lines 7-8).
  const songs=[await file('local','songz','Tune.wav',wave({frames:22050*3,sample:tone(22050)}),'PZSF'),await file('local','songz','Older.wav',wave({rate:11025,channels:2,bits:8,frames:11025*2,sample:soft}),'PZSF'),await file('local','songz','Hiss.wav',wave({bits:8,frames:11025,sample:hiss}))];
  await seed(DB.local,songs.flatMap(f=>[['files',{key:keyOf(f),folder:f.folder,name:f.name,id:f.id,size:f.bytes.length,stat:STAT}],['bytes',f.name==='Older.wav'?f.bytes.slice():new Blob([f.bytes]),keyOf(f)]]));
  // Uploads, row {ordinal (given by the store), key, folder, name, id, stat, bytes} (browser-native-upload-storage.js
  // write, line 110, where kept was {bytes}; record(), line 36): an Editor sound, an ADPCM one and a sound in Uploads.
  const sounds=[await file('upload','Playscene Editor','Bark.wav',wave({frames:22050,sample:tone(22050,660)}),'PZSF'),await file('upload','Playscene Editor','Growl.wav',fixture.playsceneImaWave({blocks:16})),await file('upload','Uploads','Imported.wav',wave({rate:11025,bits:8,frames:11025*2,sample:soft}),'PZSF')];
  await seed(DB.uploads,sounds.map(f=>['files',{key:keyOf(f),folder:f.folder,name:f.name,id:f.id,stat:STAT,bytes:f.bytes.slice()}]));
  // Playscenes, row {ordinal, key, name, id, bytes, stat} (browser-native-playscene-storage.js commit, line 125;
  // tests/petz/browser-container-form.test.mjs line 289): one with a backdrop and a PCM sound, one with nothing to gain.
  const rooms=[await file('scene','','Meadow.env',scene('Meadow',256,192,[{name:'Tone.wav',bytes:wave({frames:11025,sample:tone(22050)})}]),'PZJF'),await file('scene','','Nook.env',scene('Nook',16,16))];
  await seed(DB.scenes,rooms.map(f=>['files',{key:keyOf(f),name:f.name,id:f.id,bytes:f.bytes.slice(),stat:STAT}]));
  await openAll();
  await readAll(step+': read before conversion');await mounted(step+': a game start before conversion');
  for(const f of songs)await equal(step+': backup entry before conversion',f,await plainBytes((await S.L.backupEntry(keyOf(f))).blob));
  let at=performance.now();await S.L.convert();result.localMs=ms(at);at=performance.now();await S.U.convert();result.uploadsMs=ms(at);at=performance.now();await S.P.convert();result.playscenesMs=ms(at);
  result.files=await storedAll(step+': rows after conversion');
  await readAll(step+': read after conversion');await mounted(step+': a game start after conversion');
  for(const f of songs)await equal(step+': backup entry after conversion',f,await plainBytes((await S.L.backupEntry(keyOf(f))).blob));
  const listed=await S.L.list();for(const f of songs)if(!listed.some(row=>row.key===keyOf(f)&&row.id===f.id&&row.size===f.bytes.length))fail(step+': list after conversion',f.label,'the window would not list it with its own size');
  // A second pass, and a later start, change nothing.
  const before=await shape();await S.L.convert();await S.U.convert();await S.P.convert();if(await shape()!==before)fail(step+': second conversion','(all)','a converted or plain row changed again');
  closeAll();await openAll();await readAll(step+': read after a later start');
  return result;}

 // 2. New files through the public writes.
 async function writes(){
  await ready();const step='writes',fresh=await file('local','songz','Fresh.wav',wave({channels:2,frames:22050*2,sample:tone(22050,330)}),'PZSF'),noise=await file('local','songz','Static.wav',wave({bits:8,frames:11025,sample:hiss}));
  for(const f of [fresh,noise]){const added=await S.L.put({folder:f.folder,name:f.name,bytes:f.bytes,stat:STAT});if(added.id!==f.id||added.size!==f.bytes.length||(added.packed===true)!==Boolean(f.mark))fail(step+': put',f.label,'the answered record is '+JSON.stringify(added));}
  const chirp=await file('upload','Playscene Editor','Chirp.wav',wave({frames:22050,sample:tone(22050,880)}),'PZSF');
  await S.U.commit({folder:chirp.folder,name:chirp.name,bytes:chirp.bytes,stat:STAT,expectedId:null});
  // An Editor save is its bytes at once and its form after the keeper's quiet time (here: convert()).
  const field=await file('scene','','Field.env',scene('Field',256,192,[{name:'Tone.wav',bytes:wave({frames:11025,sample:tone(22050,550)})}]),'PZJF');
  await S.P.commit({name:field.name,bytes:field.bytes,stat:STAT,expectedId:null});
  const saved=(await dump(DB.scenes,'files')).map(([,v])=>v).find(v=>v.key===keyOf(field));if(!(saved?.bytes instanceof Uint8Array)||saved.jxl!==undefined)fail(step+': Editor save',field.label,'the save was not stored as its bytes at once');
  await equal(step+': Editor save read at once',field,await read.scene(field));await S.P.convert();
  const stored=await storedAll(step+': stored rows');await readAll(step+': read back');
  for(const f of [fresh,noise])await equal(step+': backup entry',f,await plainBytes((await S.L.backupEntry(keyOf(f))).blob));
  return{files:Object.fromEntries([fresh,noise,chirp,field].map(f=>[f.label,stored[f.label]]))};}

 // 3. Back Up holds each file's own bytes; Restore into deleted databases gives them back.
 async function backup(){
  await ready();const step='backup',none={loadFiles:async()=>[],restoreFiles:async()=>({imported:0,duplicates:0,kept:0,total:0})};
  const member=f=>f.store==='local'?local.browserLocalFileBackupMember(f.folder,f.name):f.store==='upload'?f.folder+'/'+f.name:'Playscenes/'+f.name;
  let at=performance.now();const zip=await playerBackup.exportBrowserPlayerBackup({pets:none,photos:none,playscenes:S.P,uploads:S.U,localFiles:S.L}),exportMs=ms(at);
  const parts=await archive.decodeBackupArchive(zip.file,'backup.json',/^[^\x00-\x1f]+$/);
  if(parts.members.size!==files.length)fail(step+': ZIP','(all)','it holds '+parts.members.size+' files for '+files.length+' stored: '+[...parts.members.keys()].join(', '));
  for(const f of files)await equal(step+': ZIP member '+member(f),f,parts.members.get(member(f)));
  closeAll();for(const name of [DB.local,DB.uploads,DB.scenes])await wipe(name);await openAll();
  if((await S.L.list()).length||(await S.U.loadFiles()).length||(await S.P.loadFiles()).length)fail(step+': restore','(all)','the databases were not empty before the restore');
  at=performance.now();const restored=await playerBackup.restoreBrowserPlayerBackup({pets:none,photos:none,playscenes:S.P,uploads:S.U,localFiles:S.L,file:zip.file}),restoreMs=ms(at);
  const count=store=>files.filter(f=>f.store===store).length,got=[restored?.localFiles?.imported,restored?.uploads?.imported,restored?.playscenes?.imported],want=[count('local'),count('upload'),count('scene')];
  if(got.join()!==want.join())fail(step+': restore','(all)','restored '+got.join()+' local files, uploads and playscenes of '+want.join()+': '+JSON.stringify(restored));
  await readAll(step+': read after restore');const stored=await storedAll(step+': rows after restore');await mounted(step+': a game start after restore');
  return{zipBytes:zip.file.size,members:parts.members.size,exportMs,restoreMs,restored:{localFiles:got[0],uploads:got[1],playscenes:got[2]},files:stored};}

 // 4. The worker, with a song of 26 MB (44,100 Hz, 16-bit stereo, 150 s: within Local Files' bounds).
 async function worker(){
  await ready();const step='worker',rate=44100;let at=performance.now();
  const big=await file('local','songz','Long.wav',wave({rate,channels:2,frames:rate*150,sample:tone(rate,220)}),'PZSF'),makeMs=ms(at),posted=jobs.length;
  // While the worker packs, the page's own thread stays free: the longest pause of a 5 ms timer.
  let last=performance.now(),pause=0;const tick=setInterval(()=>{const now=performance.now();pause=Math.max(pause,now-last);last=now;},5);
  at=performance.now();const made=await keeper.pack(big.bytes),packMs=ms(at);
  if(!made?.packed)fail(step+': pack',big.label,'the keeper did not pack it: '+(made===undefined?'no answer (the codec did not run, or its 120 s deadline passed)':made.reason));
  at=performance.now();const back=await keeper.unpack(made.packed),unpackMs=ms(at);clearInterval(tick);
  await equal(step+': unpacked',big,back);
  if(!marked(made.packed,'PZSF')||made.packed.length>=big.bytes.length*0.8)fail(step+': pack',big.label,'its package is '+made.packed.length+' bytes');
  const sent=jobs.slice(posted).join();if(sent!=='pack:wav,unpack:sound-package')fail(step+': worker',big.label,'the codec worker was given other jobs than this pack and unpack: '+sent);
  if(counts.made<1||counts.failed||counts.answered!==jobs.length)fail(step+': worker',big.label,'a job was not answered by a worker (the keeper ran it on the page): '+unanswered());
  if(counts.started!==counts.made)fail(step+': worker',big.label,'a codec worker answered its job without saying that it started ({ready: true}): '+unanswered());
  if(!jobs.includes('pack:wav')||!jobs.includes('unpack:sound-package'))fail(step+': worker','(all)','no sound was packed and unpacked by a worker: '+jobs.join());
  at=performance.now();const added=await S.L.put({folder:big.folder,name:big.name,bytes:big.bytes,stat:STAT}),addMs=ms(at);
  if(added.packed!==true)fail(step+': add',big.label,'it was stored as its WAV: '+JSON.stringify(added));
  const stored=await storedLocal(step+': stored row',big);
  at=performance.now();await equal(step+': read back',big,await read.local(big));const readMs=ms(at);
  return{wavBytes:big.bytes.length,packageBytes:made.packed.length,storedBytes:stored,makeMs,packMs,unpackMs,addMs,readMs,pageLongestPauseMs:Math.round(pause),workers:counts.made,jobsPosted:jobs.length,jobsAnswered:counts.answered};}

 // 5. A mod pack's record: staged by the real store, put back as the previous build stored it (the same record
 // without packed and forms, every file its own bytes: browser-mod-music-storage.js keep(), line 160, adds only
 // those), read, converted by the backend's convert() (line 174), read.
 async function mods(){
  const step='mods',modStore=await import('/petz/browser-mod-store.js'),sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
  const id='song.pack',version='1.0.0',key=id+'@'+version,path='assets/music/rain.wav',note='notices/LICENSE.txt',track=wave({frames:22050*2,sample:tone(22050)}),notice=new TextEncoder().encode('Authored synthetic test data; MIT.');
  const f={label:key+'/'+path,bytes:track,id:await sha(track)};
  // The manifest of tests/petz/mod-pack-fixture.mjs buildPack.
  const manifest={manifestVersion:1,id,version,name:{en:'Synthetic pack'},description:{en:'Authored synthetic test pack.'},authors:[{name:'Test author'}],license:'MIT',notices:[note],compatibility:{engine:'*',assetApi:1,capabilities:[]},categories:['music'],dependencies:[],conflicts:[],overrides:[],
   files:[{path,bytes:track.length,sha256:f.id,type:'music',target:id+':rain'},{path:note,bytes:notice.length,sha256:await sha(notice),type:'notice'}]};
  const manifestBytes=new TextEncoder().encode(JSON.stringify(sort(manifest))+'\n'),backend=await modStore.openModPackBackend({name:DB.mods}),store=modStore.createModPackStore(backend);
  const row=async()=>(await dump(DB.mods,'records')).find(([k])=>k==='pack:'+key)?.[1],track_=async()=>new Map((await store.read(key,{currentEngineVersion:ENGINE}))?.files??[]).get(path);
  async function kept(when){const now=await row(),bytes=new Map(now?.files??[]).get(path),sum=new Map((now?.packed??[]).filter(Array.isArray)).get(path);
   if(!marked(bytes,'PZSF')||bytes.length>=track.length||sum!==await sha(bytes)||now.forms!==1)fail(step+': '+when,f.label,'the record does not hold the track as a listed sound package: packed '+JSON.stringify(now?.packed)+', forms '+now?.forms);return bytes.length;}
  await store.stage({manifestBytes:manifestBytes.slice(),files:new Map([[path,track.slice()],[note,notice.slice()]]),expectedManifestSha256:await sha(manifestBytes),engineVersion:ENGINE},{expectedRevision:0,origin:{source:'local',packageSha256:'1'.repeat(64),packageBytes:1000}});
  const staged=await kept('a new pack');await equal(step+': a new pack read',f,await track_());
  const {packed:_packed,forms:_forms,...old}=await row();old.files=old.files.map(([name,bytes])=>[name,name===path?track.slice():bytes]);await seed(DB.mods,[['records',old,'pack:'+key]]);
  await equal(step+': read before conversion',f,await track_());
  const at=performance.now();await backend.convert();const convertMs=ms(at),converted=await kept('after conversion');
  await equal(step+': read after conversion',f,await track_());
  const before=JSON.stringify((await row()).packed);await backend.convert();if(JSON.stringify((await row()).packed)!==before)fail(step+': second conversion',f.label,'a converted record changed again');
  store.close();
  return{trackBytes:track.length,stagedBytes:staged,convertedBytes:converted,convertMs};}

 // 6. Breed files, from the shipped Calico: a breed with its own name and ID (tests/petz/custom-breed-fixture.mjs
 // makeHexedBreed), which gains too little (ADPCM sounds), and the same with every sound a PCM tone of its size
 // (tests/petz/browser-container-form.test.mjs withPcmSounds), which becomes a form.
 async function breed(calico64){
  const step='breed',{readBreedModule}=await import('/petz/custom-breed-file.js'),ascii=t=>Uint8Array.from(t,c=>c.charCodeAt(0)),wide=t=>Uint8Array.from([...t].flatMap(c=>[c.charCodeAt(0),0]));
  const replace=(bytes,from,to)=>{for(let at=0;at<=bytes.length-from.length;at++){let hit=true;for(let i=0;i<from.length&&hit;i++)hit=bytes[at+i]===from[i];if(hit){bytes.set(to,at);at+=from.length-1;}}};
  const hexed=Uint8Array.from(atob(calico64),c=>c.charCodeAt(0));replace(hexed,ascii('Calico'),ascii('Hexcat'));replace(hexed,wide('Calico'),wide('Hexcat'));
  const identity=readBreedModule(hexed).resources.find(r=>r.type==='10'&&r.name==='1003');new DataView(hexed.buffer,identity.offset,identity.size).setInt32(68,21001,true);
  const pcm=hexed.slice();
  for(const resource of readBreedModule(pcm).resources){
   if(resource.type!=='WAV'||resource.size<64)continue;
   const frames=resource.size-44>>1,sound=new Uint8Array(resource.size),d=new DataView(sound.buffer);
   sound.set(ascii('RIFF'));d.setUint32(4,resource.size-8,true);sound.set(ascii('WAVEfmt '),8);d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,22050,true);d.setUint32(28,44100,true);d.setUint16(32,2,true);d.setUint16(34,16,true);sound.set(ascii('data'),36);d.setUint32(40,frames*2,true);
   for(let i=0;i<frames;i++)d.setInt16(44+i*2,Math.round(Math.sin(i/9)*9000),true);
   pcm.set(sound,resource.offset);}
  const name='Hexcat.cat',key=local.localFileKey('catz',name),result={};
  // legacy: a row stored before this form (the file's bytes, no mark); else the file goes through put().
  async function one(db,label,bytes,mark,legacy){
   const f={label:'catz/'+name+' ('+label+')',folder:'catz',name,bytes,id:await sha(bytes),mark},at=step+', '+label;
   let store=await local.openBrowserLocalFilesStore({name:db,keeper});
   if(legacy){store.close();await seed(db,[['files',{key,folder:'catz',name,id:f.id,size:bytes.length,stat:STAT}],['bytes',new Blob([bytes]),key]]);store=await local.openBrowserLocalFilesStore({name:db,keeper});
    await equal(at+': read before conversion',f,(await store.read(key))?.bytes);const began=performance.now();await store.convert();result[label+'Ms']=ms(began);}
   else await store.put({folder:'catz',name,bytes,stat:STAT});
   const stored=await storedLocal(at+': stored row',f,db);
   if(mark&&stored>bytes.length-Math.ceil(bytes.length/forms.BROWSER_CONTAINER_FORM_GAIN))fail(at+': stored row',f.label,'its form is not smaller by the margin: '+stored+' of '+bytes.length);
   await equal(at+': read',f,(await store.read(key))?.bytes);await equal(at+': backup entry',f,await plainBytes((await store.backupEntry(key)).blob));
   const start=await store.loadFiles({folders:['catz']});if(start.damaged.length)fail(at+': a game start',f.label,'it is named damaged ('+start.damaged[0].code+')');await equal(at+': a game start',f,start.files[0]?.bytes);
   store.close();result[label]={bytes:bytes.length,stored};}
  await one(DB['breed-gain'],'stored before, PCM sounds',pcm,'PZJF',true);await one(DB['breed-plain'],'stored before, ADPCM sounds',hexed,null,true);await one(DB['breed-new'],'added now, PCM sounds',pcm,'PZJF',false);
  return result;}

 async function finish(){
  try{closeAll();}catch{}keeper.close();
  if(counts.answered+counts.failed!==jobs.length)fail('finish','(all)','a job was not answered by a worker: '+unanswered());
  for(const name of Object.values(DB))indexedDB.deleteDatabase(name);
  const kinds={};for(const job of jobs)kinds[job]=(kinds[job]??0)+1;
  return{workers:counts.made,jobs:kinds,answered:counts.answered,answeredWithAnError:counts.failed};}
 window.T={upgrade,writes,backup,worker,mods,breed,finish};
 return{isolated:crossOriginIsolated,locks:Boolean(navigator.locks),agent:navigator.userAgent};
}"""


class Store:
    breeds, scenes = {}, {}

    def __init__(self, root): self.resource_root = root


def calico():
    """The shipped Calico breed file for the breed step, base64; None without the asset tree (tests/petz/game-files.mjs)."""
    if not (ROOT / 'resources/petz/index.json').is_file(): return None
    from tools.petz.assets.source import game_file
    name = 'Resource/Catz/Calico.cat'; found = game_file(name)
    if not found.is_file(): return None
    game_file().source.warm([name]); return base64.b64encode(found.read_bytes()).decode()


def main():
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('--out', type=Path, default=ROOT / 'local/converted-player-files')
    parser.add_argument('--skip', default='', help='stages to leave out, comma separated: ' + ', '.join(STAGES)); args = parser.parse_args()
    skip = {name for name in args.skip.split(',') if name}; assert skip <= set(STAGES), skip
    args.out.mkdir(parents=True, exist_ok=True)
    evidence = {'status': 'running', 'stages': {}, 'console': []}; show = lambda line: print(json.dumps(line), flush=True)
    with tempfile.TemporaryDirectory() as resources:
        with (patch('server.shared.server.ScriptLibrary'), patch('server.shared.server.SoundLibrary'), patch('server.shared.server.TextureLibrary'),
              patch('server.shared.server.ToolboxAssets'), patch('server.shared.server.CursorAssets')):
            base = handler_for(Store(Path(resources)))
        class Handler(base):
            def log_message(self, *a): pass
        server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel='msedge', headless=True)
                try:
                    page = browser.new_context(viewport={'width': 1200, 'height': 900}).new_page(); errors = []; stage = 'setup'
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    page.on('console', lambda m: evidence['console'].append(m.type + ': ' + m.text[:400]) if m.type in ('warning', 'error') else None)
                    page.route('**/__check/playscene-fixture.mjs', lambda route: route.fulfill(status=200, content_type='text/javascript; charset=utf-8', body=FIXTURE.read_text(encoding='utf-8')))
                    try:
                        page.goto(f'http://127.0.0.1:{server.server_port}/shared/browser-picture-keep.js')
                        evidence['setup'] = page.evaluate(PAGE); assert evidence['setup']['isolated'] and evidence['setup']['locks'], evidence['setup']
                        for stage in STAGES:
                            given = None
                            if stage in skip: evidence['stages'][stage] = {'skipped': '--skip'}; show({'stage': stage, 'skipped': '--skip'}); continue
                            if stage == 'breed':
                                given = calico()
                                if given is None: evidence['stages'][stage] = {'skipped': 'resources/petz is not present'}; show({'stage': stage, 'skipped': 'resources/petz is not present'}); continue
                            began = time.monotonic(); result = page.evaluate('given=>T.' + stage + '(given)', given); result['seconds'] = round(time.monotonic() - began, 2)
                            evidence['stages'][stage] = result; show({'stage': stage, **result})
                        stage = 'finish'; evidence['worker'] = page.evaluate('()=>T.finish()'); assert not errors, errors
                        evidence['status'] = 'passed'
                    except BaseException as error:
                        evidence.update(status='failed', failedStage=stage, error=str(error).splitlines()[0] if str(error) else repr(error), traceback=traceback.format_exc(), pageErrors=errors)
                        try: page.screenshot(path=str(args.out / 'failure.png'))
                        except Exception: pass
                finally: browser.close()
        finally:
            server.shutdown(); server.server_close()
            (args.out / 'evidence.json').write_text(json.dumps(evidence, indent=1), encoding='utf-8')
    if evidence['status'] != 'passed':
        show({'stage': evidence.get('failedStage'), 'failed': evidence.get('error')}); return 1
    show({'stage': 'passed'}); return 0


if __name__ == '__main__': raise SystemExit(main())
