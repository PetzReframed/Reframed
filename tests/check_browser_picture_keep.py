"""The player's pictures kept as JPEG XL (web/browser-picture-keep.js), in Edge with real IndexedDB, Web Locks and
the codec worker, on a page served by the project's own handler (its routes, COOP, COEP and CSP).

It needs no game, no assets and no original installation: every picture is made in the page. Checked: the worker
starts and packs and unpacks; each of the four stores (frame pictures with a kept upload, photos, uploads, Local
Files skins) commits a BMP, exchanges it for its package, and gives the same bytes to a read, to a file the game
would open, and to a backup that is restored into an empty store; a damaged package is reported as a damaged
picture; no more codecs run at once than the device's slots, across two keepers; and a phone-class browser (a
mobile user agent) has one slot and leaves a picture over a megapixel as its BMP.

The game showing a picture it rebuilt from a package, on the page and in its worker, is
tests/check_browser_native_picture_selection.py --runtime main|worker.
"""
import argparse, json, tempfile, threading
from pathlib import Path
from unittest.mock import patch
from playwright.sync_api import sync_playwright
if not __package__: import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/browser_launch_guard.py)
from petz.server import PetzHTTPServer, handler_for

ROOT = Path(__file__).resolve().parents[1]
PAGE = r"""async phone=>{
 const [keep,pictures,photos,uploads,local,backup,fs,jxl,fixture]=await Promise.all(['/browser-picture-keep.js','/browser-picture-storage.js','/browser-native-photo-storage.js','/browser-native-upload-storage.js','/browser-local-files-store.js','/browser-player-backup.js','/browser-runtime-filesystem.js','/browser-picture-jxl.js','/browser-file-backup.js'].map(m=>import(m)));
 const check=(v,m)=>{if(!v)throw Error(m);},same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]),run=crypto.randomUUID();
 const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const bmp=(width,height,seed=0,tail=0)=>{const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height+tail),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=(x*2+seed*40)&255;b[o+1]=(y*3+seed)&255;b[o+2]=((x+y)>>1)&255;}return b;};
 const raw=name=>new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>{const db=r.result,names=[...db.objectStoreNames],t=db.transaction(names),out={};for(const n of names){const q=t.objectStore(n).getAll();q.onsuccess=()=>{out[n]=q.result;};}t.oncomplete=()=>{db.close();yes(out);};t.onabort=()=>no(t.error);};r.onerror=()=>no(r.error);});
 const edit=(name,store,change)=>new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>{const db=r.result,t=db.transaction(store,'readwrite'),s=t.objectStore(store),q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(c){const next=change(c.value);if(next)c.update(next);c.continue();}};t.oncomplete=()=>{db.close();yes();};t.onabort=()=>no(t.error);};r.onerror=()=>no(r.error);});
 let made=0;class Counted extends Worker{constructor(...a){super(...a);made++;}}
 const keeper=keep.createBrowserPictureKeeper({Worker:Counted,quiet:0}),result={isolated:crossOriginIsolated,locks:Boolean(navigator.locks),slots:keeper.slots,phone};
 check(keeper.slots===keep.browserPictureKeepSlots(navigator)&&keeper.slots===(phone?1:2),'slots '+keeper.slots);
 // The worker: one 1024 x 768 picture packed and unpacked through it.
 const large=bmp(1024,768,3,2);let at=performance.now();const packed=await keeper.pack(large);
 if(phone){check(packed!==undefined&&packed!==null,'a picture under a megapixel packs on a phone');}
 result.packMs=Math.round(performance.now()-at);check(packed instanceof Uint8Array&&packed.length<large.length/2,'packed');at=performance.now();check(same(await keeper.unpack(packed),large),'unpacked');result.unpackMs=Math.round(performance.now()-at);result.packageBytes=packed.length;check(made>=1,'a worker was started');
 if(phone)check(await keeper.pack(bmp(1028,1024),{background:true})===undefined,'over a megapixel: left as its BMP on a one-slot device');
 // No more codecs at once than the slots, over two keepers that share the origin's locks.
 const other=keep.createBrowserPictureKeeper({Worker:Counted,quiet:0});let most=0,watching=true;
 const watch=(async()=>{while(watching){const state=await navigator.locks.query();most=Math.max(most,state.held.filter(l=>l.name.startsWith(keep.BROWSER_PICTURE_KEEP_LOCK)).length);await new Promise(r=>setTimeout(r,5));}})();
 const small=bmp(256,192,1),smallPacked=await keeper.pack(small);check(smallPacked,'small packed');
 const answers=await Promise.all(Array.from({length:8},(_,i)=>(i%2?other:keeper).unpack(smallPacked)));watching=false;await watch;check(answers.every(a=>same(a,small)),'queued unpacks');check(most>=1&&most<=keeper.slots,'held '+most);result.mostAtOnce=most;other.close();
 // Frame pictures.
 {const name='keep-pictures-'+run,store=await pictures.openBrowserPictureStorage({name,keeper}),A=bmp(256,192,2),given=bmp(255,192,2,2),idA=await sha(A);
  const file=await store.commit({picture:A,upload:{name:'my photo.bmp',bytes:given}});check((await raw(name)).pictures[0].bytes,'committed as BMP');await store.convert();
  const row=(await raw(name)).pictures[0];check(row.jxl&&!row.bytes&&row.size===A.length&&row.upload.jxl&&!row.upload.bytes,'row and upload packed');
  check(same((await store.loadFiles())[0].bytes,A),'read back');
  const disk=fs.createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',pictures.BROWSER_PICTURE_ROOT],currentDirectory:'C:\\Petz'});for(const m of await store.mountFiles())disk.mountFile(m);check(same(disk.fileBytes(file.path),A),'the game opens the BMP');
  const stores={pets:{loadFiles:async()=>[],restoreFiles:async()=>({imported:0,duplicates:0,kept:0,total:0})}};stores.playscenes=stores.photos=stores.pets;
  const zip=await backup.exportBrowserPlayerBackup({...stores,framePictures:store}),parts=await fixture.decodeBackupArchive(zip.file,'backup.json',/^(?:backup\.json|Frame Pictures\/.*)$/);
  check(same(parts.members.get(pictures.browserPictureBackupMember(idA)),A)&&same(parts.members.get(pictures.browserPictureUploadMember(idA)),given),'the backup holds the BMP and the uploaded file');check(parts.manifest.framePictures.version===2,'section version');
  const target=await pictures.openBrowserPictureStorage({name:name+'-restore',keeper});check((await backup.restoreBrowserPlayerBackup({...stores,framePictures:target,file:zip.file})).framePictures.imported===1,'restored');
  const back=(await raw(name+'-restore')).pictures[0];check(same(back.bytes,A)&&same(back.upload.bytes,given),'restored as BMP');await target.convert();check((await raw(name+'-restore')).pictures[0].jxl,'restored picture packed');check(same((await target.loadFiles())[0].bytes,A),'restored read');target.close();
  await edit(name,'pictures',row=>{row.jxl[row.jxl.length-5]^=1;return row;});let message='';try{await store.loadFiles();}catch(error){message=error.message;}check(message==='Stored picture checksum mismatch.','damaged: '+message);
  try{await store.mountFiles();message='';}catch(error){message=error.message;}check(message==='Stored picture checksum mismatch.','damaged at a start: '+message);store.close();result.framePictures={bmp:A.length,package:row.jxl.length,upload:given.length,uploadPackage:row.upload.jxl.length};}
 // Photos and uploads.
 {const name='keep-photos-'+run,store=await photos.openBrowserNativePhotoStorage({name,keeper}),photo=bmp(320,240,4,2),stat={ctime:1,mtime:2};await store.commit({name:'petz0.bmp',bytes:photo,stat,expectedId:null});await store.convert();
  const row=(await raw(name)).files[0];check(row.jxl&&!row.bytes,'photo packed');check(same((await store.loadFiles())[0].bytes,photo),'photo read');store.close();result.photo={bmp:photo.length,package:row.jxl.length};}
 {const name='keep-uploads-'+run,store=await uploads.openBrowserNativeUploadStorage({name,keeper}),picture=bmp(200,150,5),stat={ctime:1,mtime:2};await store.commit({folder:'Uploads',name:'Backdrop.bmp',bytes:picture,stat,expectedId:null});await store.convert();
  const row=(await raw(name)).files[0];check(row.jxl&&!row.bytes,'upload packed');const disk=fs.createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Uploads'],currentDirectory:'C:\\Petz'});for(const m of await store.mountFiles())disk.mountFile(m);check(same(disk.fileBytes('C:\\Uploads\\Backdrop.bmp'),picture),'the Editor opens the bitmap');store.close();}
 // Local Files: a Case skin, 800 x 600.
 {const name='keep-local-'+run,store=await local.openBrowserLocalFilesStore({name,keeper}),skin=bmp(800,600,6),key=local.localFileKey('skinz','Sunset.bmp');await store.put({folder:'skinz',name:'Sunset.bmp',bytes:skin,stat:{mtime:1,ctime:1}});await store.convert();
  const rows=await raw(name);check(rows.files[0].packed===true&&rows.bytes[0] instanceof Blob&&rows.bytes[0].size<skin.length/2,'skin packed');check(same((await store.read(key)).bytes,skin),'skin read');
  const entry=await store.backupEntry(key);check(same(new Uint8Array(await entry.blob.arrayBuffer()),skin),'skin for a backup');const {files,damaged}=await store.handles([key]);check(files.length===1&&!damaged.length&&files[0].packed,'skin handle');store.close();result.skin={bmp:skin.length,package:rows.bytes[0].size};}
 result.workers=made;keeper.close();
 for(const db of await indexedDB.databases())if(db.name.includes(run))indexedDB.deleteDatabase(db.name);
 return result;
}"""


class Store:
    breeds, scenes = {}, {}

    def __init__(self, root): self.resource_root = root


def main():
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('--out', type=Path, default=ROOT / 'local/picture-keep'); args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as resources:
        with (patch('petz.server.ScriptLibrary'), patch('petz.server.SoundLibrary'), patch('petz.server.TextureLibrary'),
              patch('petz.server.ToolboxAssets'), patch('petz.server.CursorAssets')):
            base = handler_for(Store(Path(resources)))
        class Handler(base):
            def log_message(self, *a): pass
        server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
        results = []
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel='msedge', headless=True)
                try:
                    for phone in (False, True):
                        context = browser.new_context(**({k: v for k, v in p.devices['iPhone 13'].items() if k != 'default_browser_type'} if phone else {'viewport': {'width': 1200, 'height': 900}}))
                        try:
                            page = context.new_page(); errors = []
                            page.on('pageerror', lambda e: errors.append(str(e)))
                            page.goto(f'http://127.0.0.1:{server.server_port}/browser-picture-keep.js')
                            result = page.evaluate(PAGE, phone); assert not errors, errors
                            assert result['isolated'] and result['locks'], result
                            results.append(result); print(json.dumps(result), flush=True)
                        finally: context.close()
                finally: browser.close()
        finally: server.shutdown(); server.server_close()
    (args.out / 'evidence.json').write_text(json.dumps(results, indent=1), encoding='utf-8')
    print(json.dumps({'stage': 'picture-keep-accepted', 'runs': len(results)}))


if __name__ == '__main__': main()
