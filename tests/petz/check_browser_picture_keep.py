"""The player's pictures kept as JPEG XL (web/shared/browser-picture-keep.js), in Edge with real IndexedDB, Web Locks and
the codec worker, on a page served by the project's own handler (its routes, COOP, COEP and CSP).

It needs no game, no assets and no original installation: every picture is made in the page. Checked: the worker
starts and packs (with a thumbnail) and unpacks, a picture over a megapixel in two bands, on a phone-class browser
too; each of the four stores (frame pictures with a kept upload, BMP, PNG and GIF photos, uploads, Local Files skins
and palettes) packs a picture before it writes it, so that no row holds a BMP, PNG or GIF at any moment (sampled
every 25 ms while each write runs; the time from the write to the stored package is the window the evidence names),
and gives the same bytes to a read, to a file the game would open, and to a backup that is restored, packed, into an
empty store; a bitmap the packer cannot describe is not kept as an upload; rows a browser stored before this form are
packed after a start and given thumbnails; a damaged package is reported as a damaged picture; no more codecs run at
once than the device's slots, across two keepers.

The game showing a picture it rebuilt from a package, on the page and in its worker, is
tests/petz/check_browser_native_picture_selection.py --runtime main|worker.
"""
import argparse, json, tempfile, threading
from pathlib import Path
from unittest.mock import patch
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.shared.server import PetzHTTPServer, handler_for

ROOT = Path(__file__).resolve().parents[2]
PAGE = r"""async phone=>{
 const [keep,pictures,photos,uploads,local,backup,fs,jxl,fixture,encoding]=await Promise.all(['/shared/browser-picture-keep.js','/petz/browser-picture-storage.js','/shared/browser-native-photo-storage.js','/petz/browser-native-upload-storage.js','/petz/browser-local-files-store.js','/petz/browser-player-backup.js','/petz/browser-runtime-filesystem.js','/shared/browser-picture-jxl.js','/shared/browser-file-backup.js','/shared/browser-photo-encoding.js'].map(m=>import(m)));
 const check=(v,m)=>{if(!v)throw Error(m);},same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]),run=crypto.randomUUID();
 const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const bmp=(width,height,seed=0,tail=0)=>{const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height+tail),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=(x*2+seed*40)&255;b[o+1]=(y*3+seed)&255;b[o+2]=((x+y)>>1)&255;}return b;};
 // An 8-bit 256-colour palette bitmap (Local Files' Palettes) and the same 8-bit bitmap coded with run lengths.
 const bmp8=(width,height,coding=0)=>{const stride=(width+3)&~3,b=new Uint8Array(54+1024+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54+1024,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,8,true);d.setUint32(30,coding,true);d.setUint32(46,256,true);
  for(let k=0;k<256;k++)b.set([k,255-k,k>>1,0],54+k*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)b[54+1024+y*stride+x]=(x+y)&255;return b;};
 const raw=name=>new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>{const db=r.result,names=[...db.objectStoreNames],t=db.transaction(names),out={};for(const n of names){const q=t.objectStore(n).getAll();q.onsuccess=()=>{out[n]=q.result;};}t.oncomplete=()=>{db.close();yes(out);};t.onabort=()=>no(t.error);};r.onerror=()=>no(r.error);});
 const put=(name,store,rows)=>new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>{const db=r.result,t=db.transaction(store,'readwrite'),s=t.objectStore(store);for(const [value,key]of rows)key===undefined?s.put(value):s.put(value,key);t.oncomplete=()=>{db.close();yes();};t.onabort=()=>no(t.error);};r.onerror=()=>no(r.error);});
 const edit=(name,store,change)=>new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>{const db=r.result,t=db.transaction(store,'readwrite'),s=t.objectStore(store),q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(c){const next=change(c.value);if(next)c.update(next);c.continue();}};t.oncomplete=()=>{db.close();yes();};t.onabort=()=>no(t.error);};r.onerror=()=>no(r.error);});
 // No row of a store holds an old-format file, at any moment: sampled every 25 ms while a write runs.
 const OLD=v=>v instanceof Uint8Array&&(v[0]===0x42&&v[1]===0x4d||v[0]===0x89&&v[1]===0x50||v[0]===0x47&&v[1]===0x49);
 const clean=async(name,store)=>{const rows=(await raw(name))[store]??[];for(const row of rows){if(OLD(row.bytes)||OLD(row.upload?.bytes))return false;if(row.bytes instanceof Blob){const head=new Uint8Array(await row.bytes.slice(0,2).arrayBuffer());if(head[0]===0x42&&head[1]===0x4d)return false;}}return true;};
 const watched=async(name,store,work)=>{let ok=true,on=true;const watch=(async()=>{while(on){ok=ok&&await clean(name,store);await new Promise(r=>setTimeout(r,25));}})();const at=performance.now();try{const value=await work();return{value,ms:Math.round(performance.now()-at)};}finally{on=false;await watch;check(ok&&await clean(name,store),name+': an old-format file was stored');}};
 let made=0;class Counted extends Worker{constructor(...a){super(...a);made++;}}
 const keeper=keep.createBrowserPictureKeeper({Worker:Counted,quiet:0}),result={isolated:crossOriginIsolated,locks:Boolean(navigator.locks),slots:keeper.slots,phone};
 check(keeper.slots===keep.browserPictureKeepSlots(navigator)&&keeper.slots===(phone?1:keep.BROWSER_PICTURE_KEEP_SLOTS),'slots '+keeper.slots);
 // The worker: a 1024 x 768 picture packed with its thumbnail and unpacked through it.
 const large=bmp(1024,768,3,2);let at=performance.now();const packed=await keeper.pack(large,{thumb:jxl.BROWSER_PICTURE_JXL_THUMB});
 result.packMs=Math.round(performance.now()-at);check(packed?.packed instanceof Uint8Array&&packed.packed.length<large.length/2,'packed');at=performance.now();check(same(await keeper.unpack(packed.packed),large),'unpacked');result.unpackMs=Math.round(performance.now()-at);result.packageBytes=packed.packed.length;check(made>=1,'a worker was started');
 const thumb=await keeper.pixels(packed.thumb);check(thumb.width===160&&thumb.height===120,'thumbnail '+thumb.width+'x'+thumb.height);result.thumbBytes=packed.thumb.length;
 // Over a megapixel, on a phone too: packed in bands.
 const over=bmp(1100,1000,7);at=performance.now();const banded=await keeper.pack(over,{background:true});result.bandedPackMs=Math.round(performance.now()-at);check(banded?.packed&&jxl.readBrowserPictureJxlPackage(banded.packed).recipe.streams?.length===2,'packed in two bands');check(same(await keeper.unpack(banded.packed),over),'bands unpacked');
 // No more codecs at once than the slots, over two keepers that share the origin's locks.
 const other=keep.createBrowserPictureKeeper({Worker:Counted,quiet:0});let most=0,watching=true;
 const watch=(async()=>{while(watching){const state=await navigator.locks.query();most=Math.max(most,state.held.filter(l=>l.name.startsWith(keep.BROWSER_PICTURE_KEEP_LOCK)).length);await new Promise(r=>setTimeout(r,5));}})();
 const small=bmp(256,192,1),smallPacked=(await keeper.pack(small)).packed;check(smallPacked,'small packed');
 const answers=await Promise.all(Array.from({length:8},(_,i)=>(i%2?other:keeper).unpack(smallPacked)));watching=false;await watch;check(answers.every(a=>same(a,small)),'queued unpacks');check(most>=1&&most<=keeper.slots,'held '+most);result.mostAtOnce=most;other.close();
 const stores={pets:{loadFiles:async()=>[],restoreFiles:async()=>({imported:0,duplicates:0,kept:0,total:0})}};stores.playscenes=stores.photos=stores.pets;
 // Frame pictures: the game gets its file at once; the row is written once packed, never as a BMP.
 {const name='keep-pictures-'+run,store=await pictures.openBrowserPictureStorage({name,keeper}),A=bmp(1024,768,2),given=bmp(1023,768,2,2),idA=await sha(A);
  const timed=await watched(name,'pictures',async()=>{const file=await store.commit({picture:A,upload:{name:'my photo.bmp',bytes:given}});check(file.path.endsWith(idA+'.bmp')&&same(file.bytes,A),'the game file at once');await file.stored;return file;});
  const row=(await raw(name)).pictures[0];check(row.jxl&&!row.bytes&&row.size===A.length&&row.thumb&&row.upload.jxl&&!row.upload.bytes,'row and upload packed, with a thumbnail');result.framePicture={windowMs:timed.ms,bmp:A.length,package:row.jxl.length,thumb:row.thumb.length,upload:given.length,uploadPackage:row.upload.jxl.length};
  check(same((await store.loadFiles())[0].bytes,A),'read back');
  const disk=fs.createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',pictures.BROWSER_PICTURE_ROOT],currentDirectory:'C:\\Petz'});for(const m of await store.mountFiles())disk.mountFile(m);check(same(disk.fileBytes(timed.value.path),A),'the game opens the BMP');
  const zip=await backup.exportBrowserPlayerBackup({...stores,framePictures:store}),parts=await fixture.decodeBackupArchive(zip.file,'backup.json',/^(?:backup\.json|Frame Pictures\/.*)$/);
  check(same(parts.members.get(pictures.browserPictureBackupMember(idA)),A)&&same(parts.members.get(pictures.browserPictureUploadMember(idA)),given),'the backup holds the BMP and the uploaded file');check(parts.manifest.framePictures.version===2,'section version');
  const target=await pictures.openBrowserPictureStorage({name:name+'-restore',keeper});const restored=await watched(name+'-restore','pictures',()=>backup.restoreBrowserPlayerBackup({...stores,framePictures:target,file:zip.file}));check(restored.value.framePictures.imported===1,'restored');
  const back=(await raw(name+'-restore')).pictures[0];check(back.jxl&&back.thumb&&back.upload.jxl&&!back.bytes,'restored packed');check(same((await target.loadFiles())[0].bytes,A),'restored read');target.close();result.framePicture.restoreMs=restored.ms;
  await edit(name,'pictures',row=>{row.jxl[row.jxl.length-5]^=1;return row;});let message='';try{await store.loadFiles();}catch(error){message=error.message;}check(message==='Stored picture checksum mismatch.','damaged: '+message);
  try{await store.mountFiles();message='';}catch(error){message=error.message;}check(message==='Stored picture checksum mismatch.','damaged at a start: '+message);store.close();}
 // Photos: BMP, PNG and GIF, each packed before it is written.
 {const name='keep-photos-'+run,store=await photos.openBrowserNativePhotoStorage({name,keeper}),dib=bmp(320,240,4).subarray(14),stat={ctime:1,mtime:2},files=[['petz0.bmp',bmp(320,240,4,2)],['petz0.png',encoding.encodePhotoPng(dib)],['petz0.gif',encoding.encodePhotoGif(dib)]];result.photos={};
  for(const [file,bytes]of files){const timed=await watched(name,'files',()=>store.commit({name:file,bytes,stat,expectedId:null}));result.photos[file]={windowMs:timed.ms,bytes:bytes.length};}
  const rows=(await raw(name)).files;check(rows.length===3&&rows.every(row=>row.jxl&&row.thumb&&!row.bytes),'photos packed');const read=await store.loadFiles();for(const [i,[,bytes]]of files.entries())check(same(read[i].bytes,bytes),'photo read '+i);
  for(const row of rows)result.photos[row.name].package=row.jxl.length;store.close();}
 // Uploads: a bitmap packed; one the packer cannot describe exactly (run lengths) not kept.
 {const name='keep-uploads-'+run,store=await uploads.openBrowserNativeUploadStorage({name,keeper}),picture=bmp(200,150,5),stat={ctime:1,mtime:2};await watched(name,'files',()=>store.commit({folder:'Uploads',name:'Backdrop.bmp',bytes:picture,stat,expectedId:null}));
  check(await store.commit({folder:'Uploads',name:'Coded.bmp',bytes:bmp8(8,2,1),stat,expectedId:null})===null,'a run-length bitmap is not kept');
  const rows=(await raw(name)).files;check(rows.length===1&&rows[0].jxl&&!rows[0].bytes,'upload packed');const disk=fs.createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Uploads'],currentDirectory:'C:\\Petz'});for(const m of await store.mountFiles())disk.mountFile(m);check(same(disk.fileBytes('C:\\Uploads\\Backdrop.bmp'),picture),'the Editor opens the bitmap');store.close();}
 // Local Files: a Case skin and a palette, packed before they are written.
 {const name='keep-local-'+run,store=await local.openBrowserLocalFilesStore({name,keeper}),skin=bmp(800,600,6),key=local.localFileKey('skinz','Sunset.bmp'),palette=bmp8(16,16),pkey=local.localFileKey('palettes','Sunny.bmp');
  const timed=await watched(name,'bytes',()=>store.put({folder:'skinz',name:'Sunset.bmp',bytes:skin,stat:{mtime:1,ctime:1}}));await watched(name,'bytes',()=>store.put({folder:'palettes',name:'Sunny.bmp',bytes:palette,stat:{mtime:1,ctime:1}}));
  const rows=await raw(name);check(rows.files.every(row=>row.packed===true)&&rows.bytes[0].size<skin.length/2,'skin and palette packed');check(same((await store.read(key)).bytes,skin)&&same((await store.read(pkey)).bytes,palette),'skin and palette read');
  const entry=await store.backupEntry(key);check(same(new Uint8Array(await entry.blob.arrayBuffer()),skin),'skin for a backup');const {files,damaged}=await store.handles([key]);check(files.length===1&&!damaged.length&&files[0].packed,'skin handle');store.close();result.skin={windowMs:timed.ms,bmp:skin.length,package:rows.bytes.find(b=>b.size>4000).size};}
 // Migration: rows a browser stored before this form (a BMP, a plain one, PNG and GIF photos, a skin as its BMP, a
 // package without a thumbnail) are packed after a start; the old bytes go only once their package rebuilds them.
 {const name='keep-old-'+run,A=bmp(64,48,8),B=bmp(4,2,9),P=bmp(40,30,6),idA=await sha(A),idB=await sha(B),idP=await sha(P);
  (await pictures.openBrowserPictureStorage({name,keeper})).close();const pform=await keep.browserPictureKeptForm((await keeper.pack(P)).packed);
  await put(name,'pictures',[[{id:idA,bytes:A,time:5}],[{id:idB,bytes:B,time:6,plain:true}],[{id:idP,time:7,...pform}]]);
  const store=await pictures.openBrowserPictureStorage({name,keeper});at=performance.now();await store.convert();result.migration={frameMs:Math.round(performance.now()-at)};
  const rows=(await raw(name)).pictures;check(rows.length===3&&rows.every(row=>row.jxl&&row.thumb&&!row.bytes&&row.plain===undefined),'old frame rows packed with thumbnails');
  const files=await store.loadFiles();for(const [id,bytes]of [[idA,A],[idB,B],[idP,P]])check(same(files.find(f=>f.path.includes(id)).bytes,bytes),'old row read '+id);store.close();
  const pname='keep-old-photos-'+run,dib=bmp(64,48,3).subarray(14),old=[['petz0.bmp',bmp(64,48,3)],['petz0.png',encoding.encodePhotoPng(dib)],['petz0.gif',encoding.encodePhotoGif(dib)]];(await photos.openBrowserNativePhotoStorage({name:pname,keeper})).close();
  await put(pname,'files',await Promise.all(old.map(async([file,bytes],i)=>[{ordinal:i+1,key:file,name:file,id:await sha(bytes),bytes,stat:{ctime:1,mtime:2}}])));
  const pstore=await photos.openBrowserNativePhotoStorage({name:pname,keeper});at=performance.now();await pstore.convert();result.migration.photosMs=Math.round(performance.now()-at);
  check((await raw(pname)).files.every(row=>row.jxl&&row.thumb&&!row.bytes),'old photos packed');const read=await pstore.loadFiles();for(const [i,[,bytes]]of old.entries())check(same(read[i].bytes,bytes),'old photo read '+i);pstore.close();}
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
        with (patch('server.shared.server.ScriptLibrary'), patch('server.shared.server.SoundLibrary'), patch('server.shared.server.TextureLibrary'),
              patch('server.shared.server.ToolboxAssets'), patch('server.shared.server.CursorAssets')):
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
                            page.goto(f'http://127.0.0.1:{server.server_port}/shared/browser-picture-keep.js')
                            result = page.evaluate(PAGE, phone); assert not errors, errors
                            assert result['isolated'] and result['locks'], result
                            results.append(result); print(json.dumps(result), flush=True)
                        finally: context.close()
                finally: browser.close()
        finally: server.shutdown(); server.server_close()
    (args.out / 'evidence.json').write_text(json.dumps(results, indent=1), encoding='utf-8')
    print(json.dumps({'stage': 'picture-keep-accepted', 'runs': len(results)}))


if __name__ == '__main__': main()
