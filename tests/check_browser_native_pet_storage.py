"""Durable native PET heads over the existing verified immutable browser library."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).parents[1];ORIGIN='http://127.0.0.1:49339'
def main():
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':request.fulfill(content_type='text/html',body='<body>Native storage regression</body>')
  elif path=='/tests/browser-file-library.test.js':request.fulfill(content_type='text/javascript',body=(ROOT/path[1:]).read_text('utf-8'))
  elif re.fullmatch(r'/(?:vendor/)?[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
  else:request.fulfill(status=404,body='No resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True)
  try:
   page=browser.new_page();page.on('requestfailed',lambda r:print('Request failed',r.url,r.failure,flush=True));page.on('response',lambda r:print('HTTP',r.status,r.url,flush=True) if r.status>=400 else None);page.on('console',lambda m:print(m.type,m.text,flush=True) if m.type=='error' else None);page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
   result=page.evaluate(r"""async()=>{
    const {openBrowserNativePetStorage}=await import('/browser-native-pet-storage.js'),{openBrowserFileLibrary}=await import('/browser-file-library.js'),{petFixture}=await import('/tests/browser-file-library.test.js');
    const id=crypto.randomUUID(),library=await openBrowserFileLibrary({name:'native-test-blobs-'+id}),name='native-test-heads-'+id,first=petFixture(),second=first.slice(),third=first.slice();second[second.length-1]^=1;third[third.length-1]^=2;
    const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),check=(v,n)=>{if(!v)throw Error(n);},reject=async(f,text)=>{try{await f();throw Error('Expected failure');}catch(e){check(e.message.includes(text),e.message);}};
    let store=await openBrowserNativePetStorage({library,name});check((await store.loadFiles()).length===0,'initial empty');
    const old=await store.commit({name:'Mittens.pet',bytes:first,stat:{ctime:100,mtime:101},expectedId:null});
    check(equal(new Uint8Array(await(await library.getFile(old.id)).arrayBuffer()),first),'exact immutable original');
    const saved=await store.commit({name:'Mittens.pet',bytes:second,stat:{ctime:100,mtime:202},expectedId:old.id});check(saved.id!==old.id,'new content hash');
    await reject(()=>store.commit({name:'Mittens.pet',bytes:third,stat:{ctime:100,mtime:303},expectedId:old.id}),'conflicts');
    const originalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.transaction.db.name===name)throw new DOMException('Injected quota failure','QuotaExceededError');return originalPut.apply(this,args);};
    try{await reject(()=>store.commit({name:'Mittens.pet',bytes:third,stat:{ctime:100,mtime:303},expectedId:saved.id}),'quota');}finally{IDBObjectStore.prototype.put=originalPut;}
    check((await store.loadFiles())[0].id===saved.id,'failed head keeps prior');
    store.close();store=await openBrowserNativePetStorage({library,name});const restored=(await store.loadFiles())[0];check(restored.id===saved.id&&equal(restored.bytes,second)&&restored.stat.ctime===100&&restored.stat.mtime===202,'reopened bytes and native file times');check(restored.path==='C:\\Petz\\Adopted Petz\\Mittens.pet','bounded native path');
    const other=await openBrowserNativePetStorage({library,name});const race=await Promise.allSettled([store.commit({name:'Mittens.pet',bytes:first,stat:{ctime:100,mtime:404},expectedId:saved.id}),other.commit({name:'Mittens.pet',bytes:third,stat:{ctime:100,mtime:405},expectedId:saved.id})]);check(race.filter(r=>r.status==='fulfilled').length===1&&race.filter(r=>r.status==='rejected').length===1,'cross-connection compare and swap');
    await reject(()=>store.commit({name:'../Mittens.pet',bytes:first,stat:{ctime:1,mtime:1},expectedId:null}),'filename');await reject(()=>store.commit({name:'Broken.pet',bytes:Uint8Array.of(1),stat:{ctime:1,mtime:1},expectedId:null}),'Truncated pet header');
    const final=(await store.loadFiles())[0];await reject(()=>other.remove({name:'Mittens.pet',expectedId:saved.id}),'conflicts');check(await store.remove({name:'Mittens.pet',expectedId:final.id}),'explicit deletion');check((await store.loadFiles()).length===0,'deleted head');check(equal(new Uint8Array(await(await library.getFile(old.id)).arrayBuffer()),first),'original retained after deletion');
    const ansi=await store.commit({name:'\u20ac.pet',bytes:first,stat:{ctime:1,mtime:1},expectedId:null});check(ansi.path.charCodeAt(21)===0x80,'Windows-1252 raw filename');await store.remove({name:'\u20ac.pet',expectedId:ansi.id});other.close();store.close();await reject(()=>store.commit({name:'Closed.pet',bytes:first,stat:{ctime:1,mtime:1},expectedId:null}),'closed');library.close();const prototype=await openBrowserFileLibrary(),prototypeEntry=await prototype.importFile(new File([first],'Mittens.pet')),ownedName='native-owned-'+id;let owned=await openBrowserNativePetStorage({name:ownedName});await owned.commit({name:'Mittens.pet',bytes:first,stat:{ctime:1,mtime:1},expectedId:null});await prototype.deleteFile(prototypeEntry.entry.id);owned.close();owned=await openBrowserNativePetStorage({name:ownedName});check(equal((await owned.loadFiles())[0].bytes,first),'prototype deletion cannot invalidate native head');owned.close();prototype.close();return{isolatedOwnership:true,reopened:true,exactBytes:true,quotaRollback:true,conflictRollback:true,originalRetained:true};
   }""")
   print(result)
  finally:browser.close()
if __name__=='__main__':main()
