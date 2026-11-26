"""Authored picture picking, backup and gallery checks against real browser storage."""
import json
from pathlib import Path
import struct
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

if __package__:
    from .web_probe import browser_channel, web_origin
else:
    from web_probe import browser_channel, web_origin


def bitmap():
    raw=bytearray(78)
    struct.pack_into('<2sI4xI',raw,0,b'BM',len(raw),54)
    struct.pack_into('<IiiHHII',raw,14,40,3,2,1,24,0,24)
    raw[54:66]=bytes([255,255,255,0,0,0,0,255,255,0,0,0])
    raw[66:78]=bytes([0,0,255,0,255,0,255,0,0,0,0,0])
    return bytes(raw)

def gallery_favorite_check(page):
    # Restore an authored photo and frame. Leave the delete confirmation open
    # while another connection marks the photo as a favorite.
    page.evaluate(r'''async input=>{
 const {normalizeBrowserPicture}=await import('/petz/browser-picture-picker.js');
 const {openBrowserPictureStorage}=await import('/petz/browser-picture-storage.js');
 const {openBrowserNativePhotoStorage}=await import('/shared/browser-native-photo-storage.js');
 const {browserPictureKeeper}=await import('/shared/browser-picture-keep.js');
 const {encodePhotoRgbaPng}=await import('/shared/browser-photo-encoding.js');
 const {startBrowserBackupDownload}=await import('/shared/browser-back-up-now.js');
 const {createBrowserPictureGallery}=await import('/shared/browser-picture-gallery.js');
 const {createBrowserPictureGalleryPanel}=await import('/shared/browser-picture-gallery-panel.js');
 const {exportBrowserPlayerBackup,restoreBrowserPlayerBackup}=await import('/petz/browser-player-backup.js');
 const {decodeBackupArchive}=await import('/shared/browser-file-backup.js');
 const check=(value,message)=>{if(!value)throw Error(message);};
 const equal=(a,b)=>a?.length===b.length&&a.every((value,i)=>value===b[i]);
 const name='gallery-backup-'+crypto.randomUUID(),keeper=browserPictureKeeper();
 const sourceLabel='Source picture',localLabel='Favorite.PNG.jxl';
 const none={async loadFiles(){return[];},async restoreFiles(rows){return{imported:rows.length,kept:0,duplicates:0,total:rows.length};}};
 const empty={pets:none,playscenes:none};
 const raw=Uint8Array.from(input),frameBytes=await normalizeBrowserPicture(new File([raw],'sample.bmp'),window);
 const bytes=encodePhotoRgbaPng(2,1,Uint8Array.of(255,255,255,0,17,51,85,255));
 const frame=await openBrowserPictureStorage({name:name+'-source-frames',keeper});
 const photo=await openBrowserNativePhotoStorage({name:name+'-source-photos',keeper});
 await (await frame.commit(frameBytes)).stored;
 const shot=await photo.commit({name:'petz0.png',bytes,stat:{ctime:21,mtime:22},expectedId:null});
 check(await photo.annotate({key:shot.key,expectedId:shot.id,label:sourceLabel,favorite:true}),'annotate the source photo');
 const [sourceItem]=await photo.catalog();
 check(sourceItem?.label===sourceLabel&&sourceItem.favorite,'the source label and favorite are stored before backup');
 const backup=await exportBrowserPlayerBackup({...empty,framePictures:frame,photos:photo});
 const changed=encodePhotoRgbaPng(2,1,Uint8Array.of(1,2,3,255,4,5,6,255));
 const replacement=await photo.commit({name:'PETZ0.PNG',bytes:changed,stat:{ctime:31,mtime:32},expectedId:shot.id});
 check(replacement.id!==shot.id&&replacement.key===shot.key,'the second backup has the same photo key with different content');
 const conflict=await exportBrowserPlayerBackup({...empty,photos:photo});
 frame.close();photo.close();
 const openPhotos=()=>openBrowserNativePhotoStorage({name:name+'-photos',keeper});
 const photos=await openPhotos(),pictures=await openBrowserPictureStorage({name:name+'-frames',keeper});
 const result=await restoreBrowserPlayerBackup({...empty,framePictures:pictures,photos,file:backup.file});
 check(result.photos.imported===1&&result.framePictures.imported===1,'restore photo and frame');
 const [arrived]=await photos.catalog();
 check(arrived?.id===shot.id&&arrived.label===null&&arrived.favorite===false,'the restored photo starts without source annotations');
 const gallery=createBrowserPictureGallery({stores:{pictures,photos},keeper});
 // Decline the prepared file once, as when the initiating press's activation has expired.
 let needsSave=true;
 const panel=createBrowserPictureGalleryPanel({container:document.body,gallery,remove:gallery.remove,download(file){
  if(needsSave){needsSave=false;return false;}
  return startBrowserBackupDownload(window,file);
 }});
 window.galleryBackupFixture={
  async starFromPeer(){
   const peer=await openPhotos();
   try{check(await peer.annotate({key:shot.key,expectedId:shot.id,favorite:true}),'peer starred restored photo');}
   finally{peer.close();}
  },
  async labelForDownload(){
   const item=(await gallery.items()).find(row=>row.kind==='photo'&&row.id===shot.id);
   check(item?.alpha&&item.favorite,'restored photo is transparent and starred');
   await gallery.annotate(item,{label:localLabel});
   await panel.refresh();
  },
  async verify(){
   panel.close();photos.close();
   const reopened=await openPhotos();
   try{
    async function checkDestination(reason){
     const items=await reopened.catalog(),[item]=items;
     check(items.length===1&&item.id===shot.id&&item.name===shot.name&&item.favorite&&item.label===localLabel,'local photo annotations and filename survive '+reason);
     const [saved]=await reopened.loadFiles();
     check(saved.stat.ctime===21&&saved.stat.mtime===22&&equal(saved.bytes,bytes),'local photo bytes and times survive '+reason);
    }
    await checkDestination('reopening');
    check((await pictures.catalog()).length===0,'the other picture was deleted');
    const next=await exportBrowserPlayerBackup({...empty,framePictures:pictures,photos:reopened});
    const {members}=await decodeBackupArchive(next.file,'backup.json',/^/);
    check(members.size===1&&equal(members.get('Photos/petz0.png'),bytes),'next backup contains the exact favorite');
    for(const [file,duplicates,kept,reason] of [[next.file,1,0,'duplicate restore'],[conflict.file,0,1,'same-name restore']]){
     const result=await restoreBrowserPlayerBackup({...empty,file,photos:reopened});
     check(result.photos.imported===0&&result.photos.total===1&&result.photos.duplicates===duplicates&&result.photos.kept===kept,'photo counts for '+reason);
     await checkDestination(reason);
    }
   }finally{reopened.close();pictures.close();}
  },
 };
 await panel.open();
}''', list(bitmap()))
    gallery = page.get_by_role('dialog', name='Picture Gallery')
    photo = gallery.locator('[data-gallery-cell="photo:petz0.png"]')
    photo.wait_for()
    assert not photo.locator('[data-gallery-star]').is_visible(), 'a fresh restore does not carry the source favorite'
    gallery.get_by_role('button', name='Select all', exact=True).click()
    gallery.get_by_role('button', name='Delete (2)', exact=True).click()
    confirmation = gallery.locator('[data-gallery-question]')
    confirmation.get_by_text('Delete 2 pictures for good?').wait_for()
    page.evaluate('()=>galleryBackupFixture.starFromPeer()')
    confirmation.get_by_role('button', name='Delete', exact=True).click()
    gallery.get_by_role('status').filter(has_text='Deleted 1 picture(s).').wait_for()
    gallery.get_by_role('status').filter(has_text='Favorites kept: 1.').wait_for()
    photo.locator('[data-gallery-star]').wait_for()
    page.evaluate('()=>galleryBackupFixture.labelForDownload()')
    gallery.get_by_role('radio', name='BMP', exact=True).click()
    gallery.get_by_role('button', name='Download (1)', exact=True).click()
    save = gallery.get_by_role('button', name='Save Favorite.bmp', exact=True)
    with page.expect_download() as ready:
        save.click()
    download = ready.value
    assert download.suggested_filename == 'Favorite.bmp'
    flattened = Path(download.path()).read_bytes()
    assert flattened[:2] == b'BM' and struct.unpack_from('<ii', flattened, 18) == (2, 1)
    assert flattened[54:] == bytes((255,255,255,85,51,17,0,0)), flattened[54:]
    gallery.get_by_role('status').filter(has_text='This format has no transparency here: the picture is on white.').wait_for()
    page.evaluate('()=>galleryBackupFixture.verify()')


def main():
    channel = browser_channel(__doc__)
    with web_origin() as origin, sync_playwright() as p:
        browser=p.chromium.launch(channel=channel,headless=True)
        try:
            page=browser.new_page(accept_downloads=True)
            document = origin + '/picture-test'
            page.route(document, lambda route: route.fulfill(content_type='text/html', body='<button id="before">Before</button>'))
            page.goto(document)
            result=page.evaluate(r'''async input=>{
 const {normalizeBrowserPicture,createBrowserPicturePicker}=await import('/petz/browser-picture-picker.js');
 const {openBrowserPictureStorage,validateBrowserPicture}=await import('/petz/browser-picture-storage.js');
 const check=(v,m)=>{if(!v)throw Error(m);},equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const fail=async(fn,text)=>{try{await fn();throw Error('Expected rejection');}catch(e){check(e.message.includes(text),e.message);}};
 const bytes=await normalizeBrowserPicture(new File([new Uint8Array(input)],'sample.bmp'),window);check(validateBrowserPicture(bytes).width===4,'aligned width');check(bytes.length===78,'normalized exact bytes');
 check(equal(bytes.slice(66),[0,0,255,0,255,0,255,0,0,255,0,0]),'top row orientation and repeated final column');
 window.picker=createBrowserPicturePicker({container:document.body});
 const name='picture-test-'+crypto.randomUUID();let store=await openBrowserPictureStorage({name});const first=await store.commit(bytes);bytes[54]^=1;await first.stored;
 const original=(await store.loadFiles())[0];check(original.bytes[54]!==bytes[54],'owned bytes');await (await store.commit(original.bytes)).stored;check((await store.loadFiles()).length===1,'same content deduplicated');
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
            gallery_favorite_check(page)
            result.update(cancel=True,escape=True,invalidThenValid=True,lateFavoriteProtected=True,deferredDownloadFormatNotice=True,restoredPhotoMetadata=True)
            print(json.dumps(result))
        finally:browser.close()

if __name__=='__main__':main()
