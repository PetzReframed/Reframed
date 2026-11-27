"""Real IndexedDB reset transactions in an isolated browser context.

Uses owner-created schemas and explicit storage-only records, not playable pet
fixtures. Checks selective deletion, close cancellation, order, rooms isolation,
and missing-database rollback without touching any original or user files.
"""
import argparse
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49341'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=("msedge", "chromium"), default="msedge")
    args = parser.parse_args()
    def route(request):
        path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
        if path=='/':request.fulfill(content_type='text/html',body='<title>Isolated reset storage check</title>');return
        file=ROOT/path.lstrip('/')
        if path.startswith('/web/') and file.is_file():request.fulfill(content_type='application/json' if path=='/web/content/ui-en.json' else 'application/wasm' if path.endswith('.wasm') else 'text/javascript',body=file.read_bytes())
        else:request.fulfill(status=404,body='Missing test resource')
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge' if args.browser == 'msedge' else None, headless=True)
        try:
            page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
            result=page.evaluate('''async()=>{
              const {resetBrowserGame}=await import('/web/petz/browser-game-reset.js');
              const {openBrowserNativePetStorage}=await import('/web/petz/browser-native-pet-storage.js');
              const {openBrowserFileLibrary}=await import('/web/petz/browser-file-library.js');
              const {writePetPortraitCoverage}=await import('/web/petz/browser-pet-portrait-store.js');
              const names=['petz-native.pet-heads.v1','petz-native.pet-heads.v1.blobs','petz-online.file-library.v1','petz-portrait-coverage'];
              const check=(ok,message)=>{if(!ok)throw Error(message);};
              const open=name=>new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
              const rows=async(name,store)=>{const db=await open(name);try{return await new Promise((resolve,reject)=>{const tx=db.transaction(store),r=tx.objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}};
              const put=async(name,store,values)=>{const db=await open(name);try{await new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);for(const row of values)tx.objectStore(store).put(row);});}finally{db.close();}};
              const snapshot=async()=>({heads:await rows(names[0],'heads'),blobs:await rows(names[1],'files'),library:await rows(names[2],'files'),masks:await rows(names[3],'masks'),unrelated:await rows('options-test-unrelated','values')});
              // An all reset with absent databases must abort implicit creation.
              let reloads=0;
              await resetBrowserGame({scope:'all',storage:localStorage,close:async()=>true,reload:()=>reloads++});
              check((await indexedDB.databases()).filter(d=>names.includes(d.name)).length===0,'reset left an empty database schema');
              const native=await openBrowserNativePetStorage();check((await native.loadFiles()).length===0,'fresh native schema');native.close();
              const library=await openBrowserFileLibrary();library.close();
              await new Promise((resolve,reject)=>{const r=indexedDB.open('options-test-unrelated',1);r.onupgradeneeded=()=>r.result.createObjectStore('values',{keyPath:'id'});r.onsuccess=()=>{r.result.close();resolve();};r.onerror=()=>reject(r.error);});
              await put(names[0],'heads',[{key:'synthetic.pet',name:'Synthetic.pet',id:'a'.repeat(64),stat:{ctime:1,mtime:2}}]);
              await put(names[1],'files',[{id:'a'.repeat(64),kind:'pet',bytes:Uint8Array.of(1,2,3)}]);
              await put(names[2],'files',[{id:'p',kind:'pet',bytes:Uint8Array.of(4,5)},{id:'c',kind:'cat',bytes:Uint8Array.of(6,7)},{id:'d',kind:'dog',bytes:Uint8Array.of(8,9)},{id:'u',kind:'other',bytes:Uint8Array.of(10)}]);
              await put('options-test-unrelated','values',[{id:'keep',bytes:Uint8Array.of(11,12)}]);
              const dib=new Uint8Array(40+108*80*3),header=new DataView(dib.buffer);
              header.setUint32(0,40,true);header.setInt32(4,108,true);header.setInt32(8,80,true);header.setUint16(12,1,true);header.setUint16(14,24,true);
              await writePetPortraitCoverage(dib,new Uint8Array(108*80/8).fill(255));
              const original=await snapshot(),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),events=[];
              check(original.masks.length===1,'portrait mask was not stored');
              // These are real IDB requests/transactions; observers only record
              // successful completion order and never replace results or work.
              const audited={open(name,...args){events.push('open:'+name);const r=indexedDB.open(name,...args);r.addEventListener('success',()=>{const db=r.result,transaction=db.transaction.bind(db);db.transaction=(...args)=>{const tx=transaction(...args);tx.addEventListener('complete',()=>events.push('commit:'+name));return tx;};});return r;}};
              localStorage.setItem('petz-native.application.v1:setting','native');localStorage.setItem('petz-native.application.v1-files:lkv:test','file');localStorage.setItem('petz-port.frame-rate','40');localStorage.setItem('unrelated','keep');
              check(await resetBrowserGame({scope:'all',storage:localStorage,indexedDB:audited,close:async()=>false,reload:()=>reloads++})===false,'cancel result');
              check(events.length===0&&same(await snapshot(),original),'cancel touched IDB');check(localStorage.getItem('petz-native.application.v1:setting')==='native','cancel touched options');
              const closeFailure=Error('native close failed');let rejected=false;
              try{await resetBrowserGame({scope:'all',storage:localStorage,indexedDB:audited,close:async()=>{throw closeFailure;},reload:()=>reloads++});}catch(error){check(error===closeFailure,'lost close failure');rejected=true;}
              check(rejected&&events.length===0&&same(await snapshot(),original),'failed close touched IDB');check(localStorage.getItem('petz-native.application.v1:setting')==='native','failed close touched options');
              await resetBrowserGame({scope:'rooms',storage:localStorage,indexedDB:audited,close:async()=>true,reload:()=>reloads++});
              check(events.length===0&&same(await snapshot(),original),'rooms touched IDB');check(localStorage.getItem('unrelated')==='keep'&&localStorage.getItem('petz-port.frame-rate')===null,'rooms key scope');
              localStorage.setItem('petz-native.application.v1:setting','native');
              await resetBrowserGame({scope:'all',storage:localStorage,indexedDB:audited,close:async()=>true,reload:()=>reloads++});
              const after=await snapshot();check(after.masks.length===0,'portrait masks retained');check(after.heads.length===0&&after.blobs.length===0,'native pet records retained');
              check(same(after.library,original.library.filter(r=>r.kind!=='pet')),'breed/unrelated prototype records changed');check(same(after.unrelated,original.unrelated),'unrelated DB changed');
              check(same(events,names.flatMap(name=>['open:'+name,'commit:'+name])),'wrong commit order: '+events.join(','));
              check(localStorage.getItem('unrelated')==='keep'&&localStorage.getItem('petz-native.application.v1:setting')===null,'all key scope');
              const reopened=await openBrowserNativePetStorage();check((await reopened.loadFiles()).length===0,'native owner cannot reopen');reopened.close();
              return{missingDatabaseCreationAborted:true,ownerReopen:true,cancelUntouched:true,failedCloseUntouched:true,roomsIDBUntouched:true,events,retainedKinds:after.library.map(r=>r.kind),unrelatedPreserved:true,reloads};
            }''')
            assert result['retainedKinds']==['cat','dog','other'],result
            assert result['reloads']==3,result
            print(json.dumps({'stage':'reset-real-indexeddb-accepted','result':result}),flush=True)
        finally:browser.close()


if __name__=='__main__':main()
