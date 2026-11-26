"""Durable browser playscenes (Resource\\Area\\*.env) and their ZIP backup against real IndexedDB.

Checks exact bytes and file times after reopening, versioned commits, a conflicting
and an injected quota failure that keep the prior record, compare-and-swap across
two connections, filename and content validation, the virtual-folder restore, and
the ZIP backup: export, restore into an empty store, duplicate and same-name
handling, and rejection of path traversal, other folders, malformed manifests,
wrong sizes and checksum mismatches. An authored backdrop exercises the JPEG XL
worker through restore, reopen and backup. The probe also times startup restore
(open, load and mount) with an empty store and with five stored playscenes.
"""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

if __package__:
 from .web_probe import browser_channel, web_origin
else:
 from web_probe import browser_channel, web_origin

FIXTURE=Path(__file__).with_name('playscene-fixture.mjs')
SCRIPT=r"""async()=>{
 const {openBrowserNativePlaysceneStorage,createBrowserNativePlayscenePersistence}=await import('/petz/browser-native-playscene-storage.js'),{encodeFileBackup,decodeFileBackup}=await import('/shared/browser-file-backup.js'),{createBrowserRuntimeFilesystem}=await import('/petz/browser-runtime-filesystem.js');
 const id=crypto.randomUUID(),name='playscene-test-'+id,check=(v,n)=>{if(!v)throw Error(n);},equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const reject=async(f,text)=>{try{await f();}catch(e){check(e.message.includes(text),text+' / '+e.message);return e;}throw Error('Expected failure: '+text);};
 const sig='Playscene Editor (c) 2002 Ubi Soft Inc.',scene=tail=>{const out=[0,0,0,5],i32=v=>out.push(v&255,v>>8&255,v>>16&255,v>>>24),text=s=>{i32(s.length);for(const c of s)out.push(c.charCodeAt(0));};text(sig);out.push(0);text('');text(Array.from(tail,v=>v.toString(16).padStart(2,'0')).join(''));out.push(0);text('');text('Scene');i32(1);out.push(1);text('');text('');i32(0);i32(0);out.push(0,0);i32(50);i32(0);out.push(0,0);i32(0);i32(2);i32(0);i32(256);i32(1024);i32(256);out.push(0);for(let i=0;i<10;i++)i32(0);for(const v of[15,42,62,85])i32(v);out.push(0);text('done');return Uint8Array.from(out);};
 const first=scene([1,2,3]),second=scene([1,2,4]),third=scene([9]);
 let store=await openBrowserNativePlaysceneStorage({name});check((await store.loadFiles()).length===0,'initial empty');
 const old=await store.commit({name:'Browser Garden.env',bytes:first,stat:{ctime:100,mtime:101},expectedId:null});check(old.path==='C:\\Petz\\Resource\\Area\\Browser Garden.env'&&old.key==='browser garden.env','native path and key');
 const saved=await store.commit({name:'Browser Garden.env',bytes:second,stat:{ctime:100,mtime:202},expectedId:old.id});check(saved.id!==old.id&&saved.ordinal===old.ordinal,'new content ID keeps its ordinal');
 await reject(()=>store.commit({name:'browser garden.env',bytes:third,stat:{ctime:100,mtime:303},expectedId:old.id}),'conflicts');
 await reject(()=>store.commit({name:'Fresh.env',bytes:third,stat:{ctime:1,mtime:1},expectedId:old.id}),'conflicts');
 const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(this.transaction.db.name===name)throw new DOMException('Injected quota failure','QuotaExceededError');return put.apply(this,a);};
 let quota;try{quota=await reject(()=>store.commit({name:'Browser Garden.env',bytes:third,stat:{ctime:100,mtime:303},expectedId:saved.id}),'quota');}finally{IDBObjectStore.prototype.put=put;}check(quota.name==='QuotaExceededError','quota error name');
 check((await store.loadFiles())[0].id===saved.id,'failed commit keeps prior');
 for(const bad of['../Escape.env','Area\\Escape.env','C:Escape.env','Escape.pet','.env','Tab\t.env','\u0100.env','x'.repeat(237)+'.env'])await reject(()=>store.commit({name:bad,bytes:first,stat:{ctime:1,mtime:1},expectedId:null}),'filename');
 await reject(()=>store.commit({name:'Dll.env',bytes:Uint8Array.of(77,90,0,0,0,0,0,0),stat:{ctime:1,mtime:1},expectedId:null}),'Editor playscene');
 const wrong=first.slice();wrong[10]^=1;await reject(()=>store.commit({name:'Wrong.env',bytes:wrong,stat:{ctime:1,mtime:1},expectedId:null}),'Editor playscene');
 await reject(()=>store.commit({name:'Late.env',bytes:first,stat:{ctime:1,mtime:2**31},expectedId:null}),'signed32');
 const euro=await store.commit({name:'\u20ac Park.env',bytes:third,stat:{ctime:-7,mtime:5},expectedId:null});check(euro.path.charCodeAt(22)===0x80,'Windows-1252 native filename');
 store.close();await reject(()=>store.commit({name:'Closed.env',bytes:first,stat:{ctime:1,mtime:1},expectedId:null}),'closed');
 store=await openBrowserNativePlaysceneStorage({name});const reopened=await store.loadFiles();
 check(reopened.length===2&&reopened[0].name==='Browser Garden.env'&&equal(reopened[0].bytes,second)&&reopened[0].stat.ctime===100&&reopened[0].stat.mtime===202&&reopened[1].stat.ctime===-7,'reopened exact bytes, order and times');
 const other=await openBrowserNativePlaysceneStorage({name}),race=await Promise.allSettled([store.commit({name:'Browser Garden.env',bytes:first,stat:{ctime:100,mtime:404},expectedId:saved.id}),other.commit({name:'Browser Garden.env',bytes:third,stat:{ctime:100,mtime:405},expectedId:saved.id})]);
 check(race.filter(r=>r.status==='fulfilled').length===1&&race.filter(r=>r.status==='rejected'&&r.reason.message.includes('conflicts')).length===1,'compare and swap across connections');other.close();
 // Startup restore into the virtual folder, after the shipped modules; a shipped name is never replaced.
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Resource\\Area\\Kitchen.env',bytes:Uint8Array.of(77,90)}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});
 await store.commit({name:'Kitchen.env',bytes:first,stat:{ctime:1,mtime:1},expectedId:null});await createBrowserNativePlayscenePersistence({store,filesystem:fs});
 const out=new Uint8Array(320),h=fs.hostServices,names=[],search=h.findFirstFileA('C:\\Petz\\Resource\\Area\\*.env',out),text=()=>String.fromCharCode(...out.subarray(44,out.indexOf(0,44)));names.push(text());while(h.findNextFileA(search,out))names.push(text());h.findClose(search);
 check(JSON.stringify(names)===JSON.stringify(['Kitchen.env','Browser Garden.env','\x80 Park.env']),'restored scan order '+JSON.stringify(names));
 const input=h.constructNativePetSaveFileInput(Uint8Array.from('C:\\Petz\\Resource\\Area\\Kitchen.env\0',c=>c.charCodeAt(0)),0xa1,0x1a4,1);check(equal(input.copyOriginal(),Uint8Array.of(77,90)),'shipped module kept');h.destroyNativePetSaveFileInput(input);
 // ZIP backup: export, restore into an empty store, then a second restore.
 const before=await store.loadFiles(),archive=await store.exportBackup(),again=await store.exportBackup();
 check(archive.name==='petz-playscenes.zip'&&archive.type==='application/zip'&&equal(new Uint8Array(await archive.arrayBuffer()),new Uint8Array(await again.arrayBuffer())),'deterministic playscene archive');
 const {manifest,files}=await decodeFileBackup(archive);check(manifest.format==='petz-playscenes'&&manifest.version===1&&manifest.playscenes.length===3&&manifest.playscenes[0].path==='Resource\\Area\\Browser Garden.env'&&files.size===2,'manifest '+JSON.stringify(manifest));
 const target=await openBrowserNativePlaysceneStorage({name:name+'-restore'});check(JSON.stringify(await target.restoreBackup(archive))===JSON.stringify({imported:3,duplicates:0,kept:0,total:3}),'restored into empty store');
 const restored=await target.loadFiles();check(restored.length===3&&restored.every((f,i)=>f.name===before[i].name&&f.id===before[i].id&&equal(f.bytes,before[i].bytes)&&f.stat.ctime===before[i].stat.ctime&&f.stat.mtime===before[i].stat.mtime),'restored exact names, bytes, order and times');
 check(JSON.stringify(await target.restoreBackup(archive))===JSON.stringify({imported:0,duplicates:3,kept:0,total:3}),'second restore is all duplicates');
 const changed=(await target.loadFiles())[0];await target.commit({name:changed.name,bytes:scene([7,7]),stat:{ctime:1,mtime:2},expectedId:changed.id});
 check(JSON.stringify(await target.restoreBackup(archive))===JSON.stringify({imported:0,duplicates:2,kept:1,total:3}),'a stored same-name playscene is kept');check(equal((await target.loadFiles())[0].bytes,scene([7,7])),'kept bytes unchanged');
 // Shared-content playscenes share one archive member.
 const shared=await openBrowserNativePlaysceneStorage({name:name+'-shared'});await shared.commit({name:'A.env',bytes:first,stat:{ctime:1,mtime:1},expectedId:null});await shared.commit({name:'B.env',bytes:first,stat:{ctime:1,mtime:1},expectedId:null});
 const sharedZip=await decodeFileBackup(await shared.exportBackup());check(sharedZip.files.size===1&&sharedZip.manifest.playscenes.length===2,'shared content stored once');
 // Malformed archives are rejected whole and change nothing.
 const entry=manifest.playscenes[0],bytes=files.get(entry.id),zip=(m,f)=>encodeFileBackup(m,[...f].map(([id,b])=>({id,bytes:b}))),one=(e,b=bytes)=>zip({format:'petz-playscenes',version:1,playscenes:[e]},new Map([[e.id,b]]));
 const empty=await openBrowserNativePlaysceneStorage({name:name+'-empty'});
 for(const path of['Resource\\Area\\..\\Escape.env','Resource\\Area\\Sub\\Escape.env','Resource/Area/Escape.env','..\\Resource\\Area\\Escape.env','C:\\Petz\\Resource\\Area\\Escape.env','Resource\\Toyz\\Escape.env','resource\\area\\Escape.env','Resource\\Area\\Escape.pet','Resource\\Area\\'])await reject(()=>empty.restoreBackup(one({...entry,path})),'Resource\\Area');
 await reject(()=>empty.restoreBackup(one({...entry,size:entry.size+1})),'size mismatch');
 const corrupt=bytes.slice();corrupt[corrupt.length-1]^=1;await reject(()=>empty.restoreBackup(one(entry,corrupt)),'checksum mismatch');
 await reject(()=>empty.restoreBackup(one({...entry,extra:1})),'malformed entries');
 await reject(()=>empty.restoreBackup(zip({format:'petz-file-library',version:1,playscenes:[entry]},new Map([[entry.id,bytes]]))),'manifest');
 await reject(()=>empty.restoreBackup(zip({format:'petz-playscenes',version:2,playscenes:[entry]},new Map([[entry.id,bytes]]))),'manifest');
 await reject(()=>empty.restoreBackup(zip({format:'petz-playscenes',version:1,playscenes:[entry,{...entry,path:'Resource\\Area\\BROWSER GARDEN.env'}]},new Map([[entry.id,bytes]]))),'duplicate filenames');
 const extraId=manifest.playscenes.find(e=>e.id!==entry.id).id;await reject(()=>empty.restoreBackup(zip({format:'petz-playscenes',version:1,playscenes:[entry]},new Map([[entry.id,bytes],[extraId,files.get(extraId)]]))),'extra file');
 const mz=Uint8Array.of(77,90,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0),mzId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',mz)),x=>x.toString(16).padStart(2,'0')).join('');
 // A member that is not a playscene, or one the strict reader refuses, is left out by name; the archive is not refused.
 const title=entry.path.slice('Resource\\Area\\'.length),cut=bytes.slice(0,-3),cutId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',cut)),x=>x.toString(16).padStart(2,'0')).join('');
 for(const [id,data]of[[mzId,mz],[cutId,cut]])check(JSON.stringify(await empty.restoreBackup(one({...entry,id,size:data.length},data)))===JSON.stringify({imported:0,duplicates:0,kept:0,total:0,skipped:[{name:title,reason:'damaged'}]}),'an unreadable playscene is left out');
 check((await empty.loadFiles()).length===0,'rejected restores change nothing');
 // Deletion is a durable CAS, not just a virtual-directory edit.
 const deletionName=name+'-delete',deletion=await openBrowserNativePlaysceneStorage({name:deletionName});
 const da=await deletion.commit({name:'A.env',bytes:first,stat:{ctime:1,mtime:2},expectedId:null}),db=await deletion.commit({name:'B.env',bytes:second,stat:{ctime:3,mtime:4},expectedId:null});
 const newer=await deletion.commit({name:'A.env',bytes:third,stat:{ctime:1,mtime:5},expectedId:da.id});
 await reject(()=>deletion.remove({name:'A.env',expectedId:da.id}),'conflicts');
 await reject(()=>deletion.remove({name:'Missing.env',expectedId:newer.id}),'conflicts');
 await reject(()=>deletion.remove({name:'A.env',expectedId:null}),'expected prior');
 await reject(()=>deletion.remove({name:'../A.env',expectedId:newer.id}),'filename');
 check((await deletion.loadFiles())[0].id===newer.id,'stale delete keeps latest head');
 const erase=IDBObjectStore.prototype.delete;IDBObjectStore.prototype.delete=function(...args){if(this.transaction.db.name===deletionName)throw new DOMException('Injected deletion failure','UnknownError');return erase.apply(this,args);};
 const rename=(to,expectedId=newer.id)=>deletion.rename({name:'A.env',to,expectedId,stat:{ctime:6,mtime:6}});
 try{
  await reject(()=>deletion.remove({name:'A.env',expectedId:newer.id}),'Injected deletion');
  await reject(()=>rename('C.env'),'Injected deletion');
 }finally{IDBObjectStore.prototype.delete=erase;}
 await reject(()=>rename('C.env',da.id),'conflicts');
 let collision;try{await rename('B.env');}catch(error){collision=error;}
 check(collision?.name==='ConstraintError','occupied destination rejects rename');
 const namesAfter=await deletion.loadFiles();
 check(namesAfter.length===2&&namesAfter[0].id===newer.id&&namesAfter[1].id===db.id,'failed renames preserve both source and peer destination');
 const changedCase=await rename('a.env');
 check(changedCase.ordinal===newer.ordinal&&changedCase.name==='a.env'&&changedCase.id===newer.id,'case-only rename retains ordinal and content');
 check((await deletion.loadFiles()).length===2&&(await deletion.loadFiles())[0].id===newer.id,'aborted delete preserves records');
 const removed=await deletion.remove({name:'a.env',expectedId:newer.id});check(removed.id===newer.id,'delete returns exact removed head');deletion.close();
 const deletedReopened=await openBrowserNativePlaysceneStorage({name:deletionName}),kept=await deletedReopened.loadFiles();
 check(kept.length===1&&kept[0].id===db.id&&equal(kept[0].bytes,second)&&kept[0].stat.ctime===3&&kept[0].stat.mtime===4,'reload deletion absence and other record exact');
 const deletedFs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Resource'],currentDirectory:'C:\\Petz'});await createBrowserNativePlayscenePersistence({store:deletedReopened,filesystem:deletedFs});
 check(!deletedFs.fileExists(da.path)&&deletedFs.fileExists(db.path),'fresh runtime does not resurrect deleted scene');deletedReopened.close();
 // Startup restore cost: open, load and mount with an empty store and with five playscenes.
 const timing=async db=>{const samples=[];for(let i=0;i<7;i++){const fsys=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Resource\\Area'],currentDirectory:'C:\\Petz'}),t=performance.now(),s=await openBrowserNativePlaysceneStorage({name:db});await createBrowserNativePlayscenePersistence({store:s,filesystem:fsys});samples.push(performance.now()-t);s.close();}samples.sort((a,b)=>a-b);return{median:samples[3],max:samples[6]};};
 const five=await openBrowserNativePlaysceneStorage({name:name+'-five'});for(let i=0;i<5;i++)await five.commit({name:`Scene ${i}.env`,bytes:scene(new Uint8Array(200).fill(i)),stat:{ctime:1,mtime:1},expectedId:null});five.close();
 const emptyTiming=await timing(name+'-timing-empty'),fiveTiming=await timing(name+'-five');

 // Portable Editor file with a compressible backdrop through the real codec worker.
 const {buildEditorPlayscene,playsceneBmp}=await import('/tests/petz/playscene-fixture.mjs');
 const {createBrowserPictureKeeper}=await import('/shared/browser-picture-keep.js');
 const {browserContainerKept}=await import('/petz/browser-container-form.js');
 const answers=new Set();
 class ObservedCodecWorker extends Worker{
  constructor(...args){super(...args);this.addEventListener('message',({data})=>{if(data?.bytes instanceof Uint8Array)answers.add(this.operation);});}
  postMessage(message,...args){this.operation=message.op;return super.postMessage(message,...args);}
 }
 const keeper=createBrowserPictureKeeper({Worker:ObservedCodecWorker}),packedName=name+'-packed';
 const packedScene=buildEditorPlayscene({name:'Backdrop',backdrop:playsceneBmp(96,64)});
 const packedId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',packedScene)),n=>n.toString(16).padStart(2,'0')).join('');
 let packed;
 try{
  packed=await openBrowserNativePlaysceneStorage({name:packedName,keeper});
  const result=await packed.restoreBackup(one({path:'Resource\\Area\\Backdrop.env',id:packedId,size:packedScene.length,ctime:31,mtime:42},packedScene));
  check(result.imported===1&&answers.has('pack'),'backdrop restore used the JPEG XL worker');
  const row=await new Promise((resolve,reject)=>{
   const open=indexedDB.open(packedName);open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    const db=open.result,tx=db.transaction('files'),request=tx.objectStore('files').index('key').get('backdrop.env');
    tx.oncomplete=()=>{db.close();resolve(request.result);};
    tx.onabort=()=>{db.close();reject(tx.error);};
   };
  });
  check(browserContainerKept(row?.jxl)&&!Object.hasOwn(row,'bytes')&&row.size===packedScene.length&&row.jxl.length<row.size,'IndexedDB kept a smaller container package');
  packed.close();packed=await openBrowserNativePlaysceneStorage({name:packedName,keeper});answers.clear();
  const [loaded]=await packed.loadFiles();
  check(answers.has('unpack')&&loaded.id===packedId&&loaded.stat.ctime===31&&loaded.stat.mtime===42&&equal(loaded.bytes,packedScene),'worker rebuilt exact playscene after reopening');
  const reexported=await decodeFileBackup(await packed.exportBackup());
  check(equal(reexported.files.get(packedId),packedScene),'re-export carries the authored Editor file bytes');
 }finally{packed?.close();keeper.close();}
 for(const s of[store,target,shared,empty])s.close();
 for(const db of['','-restore','-shared','-empty','-five','-timing-empty','-delete','-packed'])indexedDB.deleteDatabase(name+db);
 return{deletionCAS:true,deletionAbortRetention:true,deletionReloadAbsence:true,exactBytes:true,conflictRollback:true,quotaRollback:true,crossConnectionCAS:true,validation:true,restoreOrder:names,shippedKept:true,backupRoundTrip:true,backupDuplicates:true,backupKeepsExisting:true,backupRejectsTraversal:true,packedBackdropRoundTrip:true,timing:{empty:emptyTiming,five:fiveTiming}};
}"""
def main():
 channel=browser_channel(__doc__)
 with web_origin() as origin, sync_playwright() as p:
  browser=p.chromium.launch(channel=channel,headless=True)
  try:
   page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
   document=origin+'/playscene-storage'
   page.route(document,lambda route:route.fulfill(content_type='text/html',body='<link rel="icon" href="data:,"><body>Playscene storage regression</body>'))
   page.route(origin+'/tests/petz/playscene-fixture.mjs',lambda route:route.fulfill(content_type='text/javascript',path=FIXTURE))
   page.goto(document)
   result=page.evaluate(SCRIPT);assert not errors,errors
   print(json.dumps(result),flush=True)
  finally:browser.close()
if __name__=='__main__':main()
