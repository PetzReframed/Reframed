"""Real BMP conversion, modal cancellation and durable picture storage in Edge."""
from pathlib import Path
import json
import re
import struct
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT=Path(__file__).resolve().parents[2]
ORIGIN='http://127.0.0.1:49347'

def bitmap():
    raw=bytearray(78)
    struct.pack_into('<2sI4xI',raw,0,b'BM',len(raw),54)
    struct.pack_into('<IiiHHII',raw,14,40,3,2,1,24,0,24)
    raw[54:66]=bytes([255,255,255,0,0,0,0,255,255,0,0,0])
    raw[66:78]=bytes([0,0,255,0,255,0,255,0,0,0,0,0])
    return bytes(raw)

def main():
    def route(request):
        path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
        if path=='/':request.fulfill(content_type='text/html',body='<body><button id="before">Before</button></body>')
        elif path=='/content/ui-en.json':request.fulfill(content_type='application/json',body=(ROOT/'web/content/ui-en.json').read_bytes())
        elif re.fullmatch(r'/(?:vendor/)?[a-z0-9_-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_bytes())
        elif re.fullmatch(r'/vendor/[a-z0-9_-]+\.wasm',path) and (ROOT/'web'/path[1:]).is_file():request.fulfill(content_type='application/wasm',body=(ROOT/'web'/path[1:]).read_bytes()) #the picture codec: a picture is packed before it is stored
        else:request.fulfill(status=404,body='No resource')
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',headless=True)
        try:
            page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
            result=page.evaluate(r'''async input=>{
 const {normalizeBrowserPicture,createBrowserPicturePicker}=await import('/petz/browser-picture-picker.js');
 const {openBrowserPictureStorage,validateBrowserPicture}=await import('/petz/browser-picture-storage.js');
 const check=(v,m)=>{if(!v)throw Error(m);},equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const fail=async(fn,text)=>{try{await fn();throw Error('Expected rejection');}catch(e){check(e.message.includes(text),e.message);}};
 const bytes=await normalizeBrowserPicture(new File([new Uint8Array(input)],'sample.bmp'),window);check(validateBrowserPicture(bytes).width===4,'aligned width');check(bytes.length===78,'normalized exact bytes');
 check(equal(bytes.slice(66),[0,0,255,0,255,0,255,0,0,255,0,0]),'top row orientation and repeated final column');
 window.picker=createBrowserPicturePicker({container:document.body});
 const name='picture-test-'+crypto.randomUUID();let store=await openBrowserPictureStorage({name});const first=await store.commit(bytes);bytes[54]^=1;
 const original=(await store.loadFiles())[0];check(original.bytes[54]!==bytes[54],'owned bytes');await store.commit(original.bytes);check((await store.loadFiles()).length===1,'same content deduplicated');
 const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.transaction.db.name===name)throw new DOMException('Injected picture quota','QuotaExceededError');return put.apply(this,args);};
 try{await fail(async()=>(await store.commit(bytes)).stored,'quota');}finally{IDBObjectStore.prototype.put=put;} //the game has its file at once; stored settles with the write
 check((await store.loadFiles()).length===1,'quota preserves old picture');store.close();store=await openBrowserPictureStorage({name});const restored=(await store.loadFiles())[0];check(restored.path===first.path&&equal(restored.bytes,original.bytes),'reopened exact path/bytes');store.close();
 const db=await new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);});await new Promise((yes,no)=>{const t=db.transaction('pictures','readwrite'),s=t.objectStore('pictures'),r=s.getAll();r.onsuccess=()=>{const row=r.result[0];row.jxl[row.jxl.length-1]^=1;s.put(row);};t.oncomplete=yes;t.onabort=()=>no(t.error);});db.close();store=await openBrowserPictureStorage({name});await fail(()=>store.loadFiles(),'checksum mismatch');store.close();
 return{conversion:true,orientation:true,ownedBytes:true,deduplicated:true,reopened:true,quotaRollback:true,checksumRejection:true};
}''',list(bitmap()))
            page.evaluate("document.querySelector('#before').focus();window.selection=picker.open({kind:'open-picture'});void 0;")
            page.get_by_role('button',name='Cancel',exact=True).click()
            assert page.evaluate('async()=>await selection') is None
            assert page.evaluate("document.activeElement.id")=='before'
            page.evaluate("window.selection=picker.open({kind:'open-picture'});void 0;")
            page.locator('input[type=file]').set_input_files({'name':'bad.bmp','mimeType':'image/bmp','buffer':b'bad'})
            page.get_by_role('status').filter(has_text='Choose a BMP').wait_for()
            assert page.get_by_role('button',name='Use picture',exact=True).is_disabled()
            page.locator('input[type=file]').set_input_files({'name':'sample.bmp','mimeType':'image/bmp','buffer':bitmap()})
            page.wait_for_function("!document.querySelector('dialog button').disabled")
            page.get_by_role('button',name='Use picture',exact=True).click()
            chosen=page.evaluate('async()=>{const chosen=await selection;return{picture:Array.from(chosen.picture),upload:[chosen.upload.name,chosen.upload.bytes.length]};}')
            assert len(chosen['picture'])==78 and chosen['picture'][18]==4 and chosen['upload']==['sample.bmp',len(bitmap())],chosen
            page.evaluate("window.selection=picker.open({kind:'open-picture'});void 0;")
            page.keyboard.press('Escape')
            assert page.evaluate('async()=>await selection') is None
            result.update(cancel=True,escape=True,invalidThenValid=True)
            print(json.dumps(result))
        finally:browser.close()

if __name__=='__main__':main()
