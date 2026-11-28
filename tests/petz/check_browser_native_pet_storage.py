"""Durable native PET heads over the existing verified immutable browser library."""
import argparse
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2];ORIGIN='http://127.0.0.1:49339'

# Open the production default stores on both sides of the URL change. The test
# pages avoid booting the game, so no retail resources are needed.
PAGE_STORAGE=r"""async(previous)=>{
 const path=previous===null?'/':'/petz/';
 if(location.pathname!==path)throw Error('Unexpected storage probe path: '+location.pathname);
 const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
 const {createBrowserOptionCheckpoint}=await import('/petz/browser-option-checkpoint.js');
 const {petFixture}=await import('/tests/petz/browser-file-library.test.js');
 const {ADOPTION_NAMES}=await import('/tests/petz/test-pets.js');
 const pets=await openBrowserNativePetStorage(),checkpoint=createBrowserOptionCheckpoint({storage:localStorage});
 const name=ADOPTION_NAMES.adopted+'.pet',bytes=petFixture(),stat={ctime:29,mtime:31};
 const key='petz-native.application.v1:80000002:LegacyLaunch',value='legacy root setting';
 try{
  if(previous===null){
   checkpoint.storage.setItem(key,value);
   if(!checkpoint.commit())throw Error('Legacy root checkpoint was not committed');
   return (await pets.commit({name,bytes,stat,expectedId:null})).id;
  }
  const [pet,...extra]=await pets.loadFiles();
  if(!pet||extra.length||pet.id!==previous||pet.name!==name||pet.stat.ctime!==stat.ctime||pet.stat.mtime!==stat.mtime||
     pet.bytes.length!==bytes.length||!pet.bytes.every((byte,i)=>byte===bytes[i]))throw Error('Existing Petz save was not recovered after moving the game page');
  if(checkpoint.storage.getItem(key)!==value)throw Error('Existing Petz checkpoint was not recovered after moving the game page');
  return true;
 }finally{pets.close();}
}"""

RENAME_STORAGE = r"""async () => {
 const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
 const {petFixture}=await import('/tests/petz/browser-file-library.test.js');
 const name='native-rename-'+crypto.randomUUID(), blobs=name+'.blobs';
 const open=()=>openBrowserNativePetStorage({name});
 const store=await open();
 const path=filename=>'C:\\Petz\\Adopted Petz\\'+filename;
 const check=(value,message)=>{if(!value)throw Error(message);};
 function bytes(variant){
  const fixture=petFixture();
  fixture[fixture.length-1]^=variant;
  return fixture;
 }
 async function reject(work,accept,description){
  let error;
  try{await work();}catch(cause){error=cause;}
  check(error&&accept(error),description+': '+(error?.message??'unexpected success'));
 }
 async function reopenedRows(expected){
  const fresh=await open();
  try{
   const actual=await fresh.loadFiles();
   check(actual.length===expected.length,'Unexpected number of durable rename rows');
   for(const [index,[head,body]] of expected.entries()){
    const row=actual[index];
    check(row.id===head.id&&row.ordinal===head.ordinal&&row.path===head.path&&row.name===head.name&&
      row.stat.ctime===head.stat.ctime&&row.stat.mtime===head.stat.mtime&&
      row.bytes.length===body.length&&row.bytes.every((byte,i)=>byte===body[i]),
      'Wrong durable bytes, identity or times for '+head.name);
   }
  }finally{fresh.close();}
 }
 let peer;
 try{
  const initial=bytes(0),upper=bytes(1),renamed=bytes(2),newer=bytes(3),candidate=bytes(4);
  const first=await store.commit({name:'Before.pet',bytes:initial,stat:{ctime:11,mtime:12},expectedId:null});
  const recased=await store.rename({source:first.path,target:path('before.PET'),bytes:upper,
    stat:{ctime:91,mtime:21},expectedId:first.id});
  check(recased.id!==first.id&&recased.key===first.key&&recased.name==='before.PET'&&recased.path===path('before.PET')&&
    recased.ordinal===first.ordinal&&recased.stat.ctime===11&&recased.stat.mtime===21,'Case-only durable rename');
  await reopenedRows([[recased,upper]]);

  const moved=await store.rename({source:recased.path,target:path('After.pet'),bytes:renamed,
    stat:{ctime:92,mtime:22},expectedId:recased.id});
  check(moved.id!==recased.id&&moved.key==='after.pet'&&moved.name==='After.pet'&&moved.path===path('After.pet')&&
    moved.ordinal===first.ordinal&&moved.stat.ctime===11&&moved.stat.mtime===22,'Distinct-key durable rename');
  await reopenedRows([[moved,renamed]]);

  peer=await open();
  const current=await peer.commit({name:moved.name,bytes:newer,stat:{ctime:11,mtime:23},expectedId:moved.id});
  const occupied=await peer.commit({name:'Occupied.pet',bytes:initial,stat:{ctime:31,mtime:32},expectedId:null});
  const attempt={source:moved.path,target:path('Free.pet'),bytes:candidate,stat:{ctime:93,mtime:24},expectedId:current.id};
  await reject(()=>store.rename({...attempt,expectedId:moved.id}),error=>error.win32Error===32,'Stale source conflict');
  await reject(()=>store.rename({...attempt,target:occupied.path}),error=>error.win32Error===183,'Occupied target conflict');
  await reopenedRows([[current,newer],[occupied,initial]]);

  const originalAdd=IDBObjectStore.prototype.add;
  let staged=false;
  IDBObjectStore.prototype.add=function(...args){
   const request=originalAdd.apply(this,args),tx=this.transaction;
   if(tx.db.name===blobs)request.addEventListener('success',()=>{staged=true;tx.abort();});
   return request;
  };
  try{await reject(()=>store.rename(attempt),error=>/abort/i.test(error.message),'Blob staging rollback');}
  finally{IDBObjectStore.prototype.add=originalAdd;}
  check(staged,'Blob staging failure did not reach the real write');
  await reopenedRows([[current,newer],[occupied,initial]]);

  const originalPut=IDBObjectStore.prototype.put;
  let written=false;
  IDBObjectStore.prototype.put=function(...args){
   const request=originalPut.apply(this,args),tx=this.transaction;
   if(tx.db.name===name)request.addEventListener('success',()=>{written=true;tx.abort();});
   return request;
  };
  try{await reject(()=>store.rename(attempt),error=>/abort/i.test(error.message),'Head transaction rollback');}
  finally{IDBObjectStore.prototype.put=originalPut;}
  check(written,'Head rollback did not reach the real write');
  await reopenedRows([[current,newer],[occupied,initial]]);

  const retried=await store.rename(attempt);
  check(retried.path===attempt.target&&retried.id!==current.id&&retried.ordinal===current.ordinal&&
    retried.stat.ctime===11&&retried.stat.mtime===24,'Failed rename can be retried');
  await reopenedRows([[retried,candidate],[occupied,initial]]);
  return {caseOnly:true,crossKey:true,sourceConflict:true,occupiedTarget:true,blobRollback:true,headRollback:true,retry:true};
 }finally{peer?.close();store.close();}
}"""


def main():
 parser = argparse.ArgumentParser(description=__doc__)
 parser.add_argument("--browser", choices=("msedge", "chromium"), default="msedge")
 args = parser.parse_args()
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path in ('/','/petz/'):request.fulfill(content_type='text/html',body='<body>Native storage regression</body>')
  elif path in ('/tests/petz/browser-file-library.test.js','/tests/petz/test-pets.js'):request.fulfill(content_type='text/javascript',body=(ROOT/path[1:]).read_text('utf-8'))
  elif re.fullmatch(r'/(?:petz/|shared/|vendor/)?[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
  elif path=='/content/ui-en.json':request.fulfill(content_type='application/json',body=(ROOT/'web/content/ui-en.json').read_text('utf-8')) #the catalog shared/browser-i18n.js imports, which browser-player-backup.js loads
  else:request.fulfill(status=404,body='No resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge' if args.browser == 'msedge' else None, headless=True)
  try:
   page=browser.new_page();page.on('requestfailed',lambda r:print('Request failed',r.url,r.failure,flush=True));page.on('response',lambda r:print('HTTP',r.status,r.url,flush=True) if r.status>=400 else None);page.on('console',lambda m:print(m.type,m.text,flush=True) if m.type=='error' else None);page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
   result=page.evaluate(r"""async()=>{
    const {browserNativePetBackupEntries,openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),{openBrowserFileLibrary}=await import('/petz/browser-file-library.js'),{petFixture}=await import('/tests/petz/browser-file-library.test.js'),{ADOPTION_NAMES}=await import('/tests/petz/test-pets.js'),PET=ADOPTION_NAMES.adopted+'.pet';
    const id=crypto.randomUUID(),library=await openBrowserFileLibrary({name:'native-test-blobs-'+id}),name='native-test-heads-'+id,first=petFixture(),second=first.slice(),third=first.slice();second[second.length-1]^=1;third[third.length-1]^=2;
    const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),check=(v,n)=>{if(!v)throw Error(n);},reject=async(f,text)=>{try{await f();throw Error('Expected failure');}catch(e){check(e.message.includes(text),e.message);}};
    let store=await openBrowserNativePetStorage({library,name});check((await store.loadFiles()).length===0,'initial empty');
    const old=await store.commit({name:PET,bytes:first,stat:{ctime:100,mtime:101},expectedId:null});
    check(equal(new Uint8Array(await(await library.getFile(old.id)).arrayBuffer()),first),'exact immutable original');
    const saved=await store.commit({name:PET,bytes:second,stat:{ctime:100,mtime:202},expectedId:old.id});check(saved.id!==old.id,'new content hash');
    await reject(()=>store.commit({name:PET,bytes:third,stat:{ctime:100,mtime:303},expectedId:old.id}),'conflicts');
    const originalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.transaction.db.name===name)throw new DOMException('Injected quota failure','QuotaExceededError');return originalPut.apply(this,args);};
    try{await reject(()=>store.commit({name:PET,bytes:third,stat:{ctime:100,mtime:303},expectedId:saved.id}),'quota');}finally{IDBObjectStore.prototype.put=originalPut;}
    check((await store.loadFiles())[0].id===saved.id,'failed head keeps prior');
    store.close();store=await openBrowserNativePetStorage({library,name});const restored=(await store.loadFiles())[0];check(restored.id===saved.id&&equal(restored.bytes,second)&&restored.stat.ctime===100&&restored.stat.mtime===202,'reopened bytes and native file times');check(restored.path==='C:\\Petz\\Adopted Petz\\'+PET,'bounded native path');
    const other=await openBrowserNativePetStorage({library,name});const race=await Promise.allSettled([store.commit({name:PET,bytes:first,stat:{ctime:100,mtime:404},expectedId:saved.id}),other.commit({name:PET,bytes:third,stat:{ctime:100,mtime:405},expectedId:saved.id})]);check(race.filter(r=>r.status==='fulfilled').length===1&&race.filter(r=>r.status==='rejected').length===1,'cross-connection compare and swap');
    await reject(()=>store.commit({name:'../'+PET,bytes:first,stat:{ctime:1,mtime:1},expectedId:null}),'filename');await reject(()=>store.commit({name:'Broken.pet',bytes:Uint8Array.of(1),stat:{ctime:1,mtime:1},expectedId:null}),'Truncated pet header');
    const final=(await store.loadFiles())[0];await reject(()=>other.remove({name:PET,expectedId:saved.id}),'conflicts');check(await store.remove({name:PET,expectedId:final.id}),'explicit deletion');check((await store.loadFiles()).length===0,'deleted head');check(equal(new Uint8Array(await(await library.getFile(old.id)).arrayBuffer()),first),'original retained after deletion');
    const traveller=await store.commit({name:'Traveller.pet',bytes:first,stat:{ctime:17,mtime:29},expectedId:null}),from=traveller.path,to='C:\\Petz\\RunAway Petz\\Traveller.pet';
    check(traveller.key==='traveller.pet','backward compatible adopted key');
    const moved=await store.move({source:from,target:to,expectedId:traveller.id});check(moved.id===traveller.id&&moved.ordinal===traveller.ordinal&&moved.stat.ctime===17&&moved.stat.mtime===29,'move preserves bytes/order/times');
    const collision=await store.commit({name:'Collision.pet',bytes:second,stat:{ctime:5,mtime:6},expectedId:null});let collisionCode=0;try{await store.move({source:collision.path,target:to,expectedId:collision.id});}catch(error){collisionCode=error.win32Error;}check(collisionCode===183,'native collision183');check((await store.loadFiles()).length===2,'collision keeps both heads');
    IDBObjectStore.prototype.put=function(...args){if(this.transaction.db.name===name)throw new DOMException('Injected move quota failure','QuotaExceededError');return originalPut.apply(this,args);};
    try{await reject(()=>store.move({source:to,target:'C:\\Petz\\Petz Missing Breedz\\Traveller.pet',expectedId:traveller.id}),'quota');}finally{IDBObjectStore.prototype.put=originalPut;}
    check((await store.loadFiles()).some(file=>file.path===to),'failed move keeps source head');
    store.close();store=await openBrowserNativePetStorage({library,name});const relocated=(await store.loadFiles()).find(file=>file.path===to);check(relocated&&equal(relocated.bytes,first)&&relocated.id===traveller.id,'relocated head reloads exact immutable bytes');
    const {createBrowserRuntimeFilesystem}=await import('/petz/browser-runtime-filesystem.js'),{createBrowserNativePetPersistence}=await import('/petz/browser-native-pet-persistence.js'),fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz'],currentDirectory:'C:\\Petz'});await createBrowserNativePetPersistence({store,filesystem:fs});check(fs.fileExists(to)&&!fs.fileExists(from),'relocated native namespace restored');check(fs.hostServices.findFirstFileA('C:\\Petz\\Adopted Petz\\Traveller.pet',new Uint8Array(320))===-1,'runaway excluded from adopted scan');
    const movedRace=await Promise.allSettled([store.move({source:to,target:'C:\\Petz\\Invalid Petz II Petz\\Traveller.pet',expectedId:traveller.id}),other.move({source:to,target:'C:\\Petz\\Petz Missing Breedz\\Traveller.pet',expectedId:traveller.id})]);check(movedRace.filter(r=>r.status==='fulfilled').length===1&&movedRace.filter(r=>r.status==='rejected'&&r.reason.win32Error===32).length===1,'move CAS across connections');
    const last=(await store.loadFiles()).find(file=>file.name==='Traveller.pet');await reject(()=>store.remove({path:last.path,expectedId:saved.id}),'conflicts');check(await store.remove({path:last.path,expectedId:last.id}),'scoped durable delete');await store.remove({name:'Collision.pet',expectedId:collision.id});check((await store.loadFiles()).length===0,'moved-head cleanup');
    const pipeline=await store.commit({name:'Pipeline.pet',bytes:first,stat:{ctime:31,mtime:41},expectedId:null}),pipelineFs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz','C:\\Petz\\RunAway Petz'],currentDirectory:'C:\\Petz'}),pipelineDriver=await createBrowserNativePetPersistence({store,filesystem:pipelineFs}),pipelineTarget='C:\\Petz\\RunAway Petz\\Pipeline.pet';
    check(await pipelineDriver.save(pipelineDriver.hostServices.moveNativePetFileTask(pipeline.path,pipelineTarget))===1,'actual persistence move pipeline');check(pipelineFs.fileExists(pipelineTarget)&&!pipelineFs.fileExists(pipeline.path),'pipeline namespace follows commit');const pipelineHead=(await store.loadFiles())[0];check(pipelineHead.path===pipelineTarget&&equal(pipelineHead.bytes,first),'pipeline durable exact bytes');check(await pipelineDriver.save(pipelineDriver.hostServices.deleteNativePetFileTask(pipelineTarget))===1,'actual persistence delete pipeline');check((await store.loadFiles()).length===0&&!pipelineFs.fileExists(pipelineTarget),'delete commit and namespace agree');
    const staleSource=await store.commit({name:'Stale.pet',bytes:first,stat:{ctime:31,mtime:41},expectedId:null}),staleFs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz','C:\\Petz\\RunAway Petz'],currentDirectory:'C:\\Petz'}),staleDriver=await createBrowserNativePetPersistence({store,filesystem:staleFs}),occupiedBase='C:\\Petz\\RunAway Petz\\Stale.pet',occupiedTwo='C:\\Petz\\RunAway Petz\\Stale2.pet',freeThree='C:\\Petz\\RunAway Petz\\Stale3.pet';
    for(const [filename,destination]of[['ForeignA.pet',occupiedBase],['ForeignB.pet',occupiedTwo]]){const foreign=await other.commit({name:filename,bytes:second,stat:{ctime:8,mtime:9},expectedId:null});await other.move({source:foreign.path,target:destination,expectedId:foreign.id});}
    check(!staleFs.fileExists(occupiedBase),'second tab move is initially absent from local snapshot');check(await staleDriver.save(staleDriver.hostServices.moveNativePetFileTask(staleSource.path,occupiedBase))===0&&staleFs.getLastError()===183,'cross-tab durable collision');check(staleFs.fileExists(occupiedBase)&&staleFs.fileExists(occupiedTwo),'committed suffix probes reconciled');check(await staleDriver.save(staleDriver.hostServices.moveNativePetFileTask(staleSource.path,freeThree))===1,'source CAS and suffix3 transaction survive reconciliation');
    for(const file of await store.loadFiles())check(await store.remove({path:file.path,expectedId:file.id}),'cross-tab archive cleanup');
    const ansi=await store.commit({name:'\u20ac.pet',bytes:first,stat:{ctime:1,mtime:1},expectedId:null});check(ansi.path.charCodeAt(21)===0x80,'Windows-1252 raw filename');await store.remove({name:'\u20ac.pet',expectedId:ansi.id});other.close();store.close();await reject(()=>store.commit({name:'Closed.pet',bytes:first,stat:{ctime:1,mtime:1},expectedId:null}),'closed');library.close();
    const prototype=await openBrowserFileLibrary(),prototypeEntry=await prototype.importFile(new File([first],PET)),ownedName='native-owned-'+id;
    let owned=await openBrowserNativePetStorage({name:ownedName});
    const ownedHead=await owned.commit({name:PET,bytes:first,stat:{ctime:1,mtime:1},expectedId:null});
    await prototype.deleteFile(prototypeEntry.entry.id);owned.close();owned=await openBrowserNativePetStorage({name:ownedName});
    check(equal((await owned.loadFiles())[0].bytes,first),'prototype deletion cannot invalidate native head');
    const ownedBlobs=await openBrowserFileLibrary({name:ownedName+'.blobs'});
    const onlyOriginal=async()=>{const blobs=await ownedBlobs.listFiles();return blobs.length===1&&blobs[0].id===ownedHead.id;};
    await reject(()=>owned.commit({name:PET,bytes:second,stat:{ctime:1,mtime:2},expectedId:null}),'conflicts');
    check(await onlyOriginal(),'conflicting save released its staged blob');

    const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
    const incoming=await Promise.all([second,third].map(async(bytes,i)=>({id:await digest(bytes),path:`Adopted Petz\\Restore ${i}.pet`,size:bytes.length,ctime:3,mtime:4})));
    const entries=await browserNativePetBackupEntries(incoming,new Map([[incoming[0].id,second],[incoming[1].id,third]]));
    let restoreWrites=0;
    IDBObjectStore.prototype.put=function(...args){
     if(this.transaction.db.name===ownedName&&++restoreWrites===2)throw new DOMException('Injected restore quota failure','QuotaExceededError');
     return originalPut.apply(this,args);
    };
    try{await reject(()=>owned.restoreFiles(entries),'quota');}finally{IDBObjectStore.prototype.put=originalPut;}
    const remaining=await owned.loadFiles();
    check(restoreWrites===2&&remaining.length===1&&remaining[0].id===ownedHead.id,'failed batch precluded both restored heads');
    check(await onlyOriginal(),'failed restore released both staged blobs');
    const retryEntries=entries.map(row=>({...row,bytes:row.bytes.slice()}));
    const NativeFile=globalThis.File,NativeBlob=globalThis.Blob,originalRestoreAdd=IDBObjectStore.prototype.add;
    const snapshots=[],inserted=[];
    let temporaryFiles=0;
    globalThis.File=new Proxy(NativeFile,{
     construct(target,args){temporaryFiles++;return Reflect.construct(target,args);},
    });
    globalThis.Blob=new Proxy(NativeBlob,{
     construct(target,args){
      const blob=Reflect.construct(target,args),source=args[0]?.[0];
      if(retryEntries.some(row=>row.bytes===source)){
       snapshots.push(blob);
       source.fill(0); // Caller-owned bytes can change as soon as their snapshot is captured.
      }
      return blob;
     },
    });
    IDBObjectStore.prototype.add=function(row,...args){
     if(this.transaction.db.name===ownedName+'.blobs')inserted.push(row.blob);
     return originalRestoreAdd.call(this,row,...args);
    };
    try{check((await owned.restoreFiles(retryEntries)).imported===2,'retry restores both pets');}
    finally{globalThis.File=NativeFile;globalThis.Blob=NativeBlob;IDBObjectStore.prototype.add=originalRestoreAdd;}
    check(temporaryFiles===0&&snapshots.length===2&&inserted.length===2&&snapshots.every((blob,i)=>blob===inserted[i]),'restore persists the two immutable source snapshots directly');
    owned.close();owned=await openBrowserNativePetStorage({name:ownedName});
    const afterRetry=await owned.loadFiles();
    check(afterRetry.length===3&&[first,second,third].every((bytes,i)=>equal(afterRetry[i].bytes,bytes)),'retry kept the original and reopened both restored bytes');
    ownedBlobs.close();owned.close();prototype.close();

    const {createBrowserSettingsBackupStore,exportBrowserPlayerBackup,restoreBrowserPlayerBackup}=await import('/petz/browser-player-backup.js');
    const {createBrowserOptionCheckpoint}=await import('/petz/browser-option-checkpoint.js');
    const {createBrowserOptionFilePlatform}=await import('/petz/browser-option-file-platform.js');
    const settings=createBrowserSettingsBackupStore(localStorage),namespace='petz-native.application.v1';
    const keysDirectory='C:\\Petz\\Resource\\Keys',optionFile=keysDirectory+'\\Transfer.lkv';
    const archivedOption=Uint8Array.of(3,5,8),destinationOption=Uint8Array.of(2,4,6);
    function optionFiles(){
     const checkpoint=createBrowserOptionCheckpoint({storage:localStorage,namespace});
     const {hostServices:files}=createBrowserOptionFilePlatform({storage:checkpoint.storage,namespace:namespace+'-files',keysDirectory});
     return{checkpoint,files};
    }
    function saveOption(bytes){
     const {checkpoint,files}=optionFiles(),output=files.fopen(optionFile,'wb');
     check(files.fwrite(bytes,1,bytes.length,output)===bytes.length&&files.fclose(output)===0&&checkpoint.commit(),'option bytes commit to the world checkpoint');
    }
    function readOption(){
     const {files}=optionFiles(),input=files.fopen(optionFile,'rb'),bytes=new Uint8Array(archivedOption.length);
     check(input&&files.fread(bytes,1,bytes.length,input)===bytes.length&&files.fgetc(input)===-1,'checkpoint option file reads whole');
     files.fclose(input);return bytes;
    }
    const empty={loadFiles:async()=>[],restoreFiles:async rows=>{
     check(rows.length===0,'the portable archive contains no scenes or photos');return{imported:0,duplicates:0,kept:0,total:0};
    }};
    const transfer={playscenes:empty,photos:empty,settings},sender=await openBrowserNativePetStorage({name:'native-transfer-sender-'+id});
    const receiverName='native-transfer-receiver-'+id,archiveName=PET.toLowerCase();
    let receiver,receiverBlobs;
    try{
     const archived=await sender.commit({name:archiveName,bytes:second,stat:{ctime:10,mtime:11},expectedId:null});
     const returnedPath='C:\\Petz\\Returned Petz\\'+archiveName;
     await sender.move({source:archived.path,target:returnedPath,expectedId:archived.id});
     // Give the incoming adopted file a different LoadInfo GUID and seal the header.
     const incomingBytes=third.slice(),header=new DataView(incomingBytes.buffer);
     incomingBytes[0x320]^=1;
     header.setUint16(0x31c,0,true);
     header.setUint16(0x31c,incomingBytes.subarray(0,0x330).reduce((sum,byte)=>sum+byte,0)&0xffff,true);
     const incomingPet=await sender.commit({name:archiveName,bytes:incomingBytes,stat:{ctime:12,mtime:13},expectedId:null});
     saveOption(archivedOption);
     const {file,pets,settings:settingCount}=await exportBrowserPlayerBackup({...transfer,pets:sender});
     check(pets===2&&settingCount===1,'the archive carries both pet folders and the committed checkpoint');

     saveOption(destinationOption);
     localStorage.setItem('native-transfer-unrelated','kept');
     receiver=await openBrowserNativePetStorage({name:receiverName});
     const existing=await receiver.commit({name:PET,bytes:first,stat:{ctime:20,mtime:21},expectedId:null});
     const restoreOrder=[],guardedPets={async restoreFiles(rows){
      restoreOrder.push('pets');
      const result=await receiver.restoreFiles(rows);
      check(equal(readOption(),destinationOption),'settings stay unchanged while the pet merge commits');
      return result;
     }};
     const originalAdd=IDBObjectStore.prototype.add;
     let restored,unusedWrites=0;
     IDBObjectStore.prototype.add=function(row,...args){
      if(this.transaction.db.name===receiverName+'.blobs'&&row.id===incomingPet.id){
       unusedWrites++;throw new DOMException('Quota for the unused incoming pet','QuotaExceededError');
      }
      return originalAdd.call(this,row,...args);
     };
     try{
      restored=await restoreBrowserPlayerBackup({...transfer,file,pets:guardedPets,
       confirmSettings:async()=>{restoreOrder.push('settings');return true;},
       beforeRestore:async()=>{
        restoreOrder.push('close');
        const files=await receiver.loadFiles();
        check(files.length===1&&files[0].id===existing.id&&equal(readOption(),destinationOption),'Close sees only the destination pet and settings');
        return true;
       },
      });
     }finally{IDBObjectStore.prototype.add=originalAdd;}
     check(unusedWrites===0,'restore never writes the blob for the kept filename');
     check(restoreOrder.join(',')==='settings,close,pets'&&restored.settings?.keys===1,'confirmed settings apply after Close and file merge');
     check(equal(readOption(),archivedOption)&&localStorage.getItem('native-transfer-unrelated')==='kept','restored world options reopen with the archived bytes and unrelated settings stay');
     check(restored.pets.imported===1&&restored.pets.kept===1&&restored.pets.duplicates===0&&restored.pets.total===2,'case-insensitive adopted collision keeps the destination pet');
     receiver.close();receiver=await openBrowserNativePetStorage({name:receiverName});
     const [kept,returned]=await receiver.loadFiles();
     check(kept.id===existing.id&&kept.name===PET&&kept.stat.ctime===20&&kept.stat.mtime===21&&equal(kept.bytes,first),'reopened adopted bytes, casing and times are unchanged');
     check(returned.id===archived.id&&returned.path===returnedPath&&returned.stat.ctime===10&&returned.stat.mtime===11&&equal(returned.bytes,second),'same basename restores independently into Returned Petz');

     const mounted=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz'],currentDirectory:'C:\\Petz'});
     await createBrowserNativePetPersistence({store:receiver,filesystem:mounted});
     check(equal(mounted.fileBytes(existing.path),first)&&equal(mounted.fileBytes(returnedPath),second),'restart mounts both paths with the correct bytes');
     receiverBlobs=await openBrowserFileLibrary({name:receiverName+'.blobs'});
     await receiverBlobs.deleteFile(archived.id); // Simulate a missing blob behind the already restored head.
     const repeated=await restoreBrowserPlayerBackup({...transfer,file,pets:receiver});
     check(repeated.pets.imported===0&&repeated.pets.kept===1&&repeated.pets.duplicates===1,'repeating restore distinguishes kept from duplicate');
     const repaired=(await receiver.loadFiles()).find(row=>row.path===returnedPath);
     check(repaired?.id===archived.id&&equal(repaired.bytes,second),'duplicate restore repairs its missing blob');
     const blobs=(await receiverBlobs.listFiles()).map(entry=>entry.id);
     check(blobs.length===2&&blobs.includes(existing.id)&&blobs.includes(archived.id)&&!blobs.includes(incomingPet.id),'the archive member kept out by the collision has no remaining blob');
    }finally{receiverBlobs?.close();receiver?.close();sender.close();}
    return{isolatedOwnership:true,reopened:true,exactBytes:true,quotaRollback:true,conflictRollback:true,originalRetained:true,durableMove:true,moveCollision183:true,moveCAS:true,relocatedReload:true,crossTabSuffixProbes:true,failedRestoreBlobCleanup:true,restorePersistsSnapshots:true,playerBackupNameCollision:true,playerBackupSettingsWithNameCollision:true,keptBackupSkipsBlobWrites:true};
   }""")
   result['rename']=page.evaluate(RENAME_STORAGE)
   legacy_pet=page.evaluate(PAGE_STORAGE,None)
   page.goto(ORIGIN+'/petz/')
   result['storageSurvivesPageMove']=page.evaluate(PAGE_STORAGE,legacy_pet)
   print(result)
  finally:browser.close()
if __name__=='__main__':main()
