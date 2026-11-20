"""Frame pictures in the player backup, in the real game and against real IndexedDB, in either runtime.

1. Storage (no game): two pictures committed to a picture store back up as Frame Pictures/<SHA-256>.bmp, restore into
   an empty store with the same bytes, paths and times, restore again as duplicates, and a backup with one changed
   pixel is refused with nothing written.
2. Profile A plays. The first picture frame of the Family Room gets a generated picture through its own Select a
   Picture box (the frame's secondary-button action); after a reload the frame still shows it. File > Back Up... then
   downloads a ZIP whose Frame Pictures/<SHA-256>.bmp is the stored picture, listed in backup.json's framePictures
   section, and the notice counts it.
3. Profile B (fresh) plays. File > Restore... with that ZIP changed by one pixel is refused in the window, the game
   still running. The real ZIP is then restored (settings replaced): after the reload the same frame shows the picture
   (file name and pixels), the notice counts it, and a further reload keeps it.
4. Profile C (fresh) restores the same backup without its frame pictures, which is a backup made before the section
   existed: it restores, the picture store stays empty and the frame shows the game's own default picture.

No actor, native flag or RNG result is written; only files are given to the page's file inputs.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_frame_picture_backup --runtime worker --out local\\backup-frames\\worker
"""
import argparse
import io
import json
import threading
import time
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_garden import centre
from tests.petz.check_browser_native_picture_frames import STATE, PHOTO
from tests.petz.check_browser_native_picture_selection import picture
from tests.petz.check_browser_player_backup import back_up, restore, archive, wait_status, file_panel

STORED = """async()=>{const{openBrowserPictureStorage}=await import('/petz/browser-picture-storage.js'),s=await openBrowserPictureStorage();try{return(await s.loadFiles()).map(f=>({path:f.path,time:f.stat.mtime,bytes:Array.from(f.bytes)}));}finally{s.close();}}"""
STORAGE = r"""async input=>{
 const [{openBrowserPictureStorage,BROWSER_PICTURE_ROOT},{exportBrowserPlayerBackup,restoreBrowserPlayerBackup},{decodeBackupArchive,encodeBackupArchive}]=await Promise.all(['/petz/browser-picture-storage.js','/petz/browser-player-backup.js','/shared/browser-file-backup.js'].map(m=>import(m)));
 const run=crypto.randomUUID(),check=(v,n)=>{if(!v)throw Error(n);},equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),none={async loadFiles(){return[];},async restoreFiles(entries){return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}},others={pets:none,playscenes:none,photos:none};
 const first=Uint8Array.from(input),second=first.slice();second[60]^=255;
 const source=await openBrowserPictureStorage({name:'frame-backup-'+run}),a=await source.commit(first),b=await source.commit(second),before=await source.loadFiles();
 const backup=await exportBrowserPlayerBackup({...others,framePictures:source}),{manifest,members}=await decodeBackupArchive(backup.file,'backup.json',/^/);
 const names=before.map(f=>'Frame Pictures/'+f.path.slice(BROWSER_PICTURE_ROOT.length+1));
 check(backup.framePictures===2&&manifest.framePictures.version===1&&manifest.framePictures.files.length===2&&[...members.keys()].sort().join()===names.sort().join(),'members '+JSON.stringify([...members.keys()]));
 check(before.every(f=>equal(members.get('Frame Pictures/'+f.path.slice(BROWSER_PICTURE_ROOT.length+1)),f.bytes)),'member bytes');
 const target=await openBrowserPictureStorage({name:'frame-backup-'+run+'-restore'}),restored=await restoreBrowserPlayerBackup({...others,framePictures:target,file:backup.file});
 check(JSON.stringify(restored.framePictures)===JSON.stringify({imported:2,duplicates:0,kept:0,total:2}),'restore '+JSON.stringify(restored));
 target.close();const reopened=await openBrowserPictureStorage({name:'frame-backup-'+run+'-restore'}),after=await reopened.loadFiles();
 check(after.length===2&&after.every(f=>{const old=before.find(o=>o.path===f.path);return old&&equal(old.bytes,f.bytes)&&old.stat.mtime===f.stat.mtime&&old.stat.ctime===f.stat.ctime;}),'reopened exact paths, bytes and times');
 const again=await restoreBrowserPlayerBackup({...others,framePictures:reopened,file:backup.file});check(JSON.stringify(again.framePictures)===JSON.stringify({imported:0,duplicates:2,kept:0,total:2}),'second restore '+JSON.stringify(again));
 const reexport=await exportBrowserPlayerBackup({...others,framePictures:reopened});check(equal(new Uint8Array(await reexport.file.arrayBuffer()),new Uint8Array(await backup.file.arrayBuffer())),'re-export after restore is byte-identical');
 // One changed pixel under the same name: refused, and the empty store stays empty.
 const [name,bytes]=[...members][0],changed=bytes.slice();changed[70]^=1;
 const empty=await openBrowserPictureStorage({name:'frame-backup-'+run+'-empty'});let message=null;
 try{await restoreBrowserPlayerBackup({...others,framePictures:empty,file:new File([encodeBackupArchive('backup.json',manifest,{...Object.fromEntries(members),[name]:changed})],'tampered.zip')});}catch(error){message=error.message;}
 check(message==='Frame pictures backup checksum mismatch.'&&(await empty.loadFiles()).length===0,'tampered '+message);
 for(const s of [source,reopened,empty])s.close();for(const suffix of ['','-restore','-empty'])indexedDB.deleteDatabase('frame-backup-'+run+suffix);
 return{members:names,paths:[a.path,b.path],roundTrip:true,duplicates:true,reexportIdentical:true,tampered:message};
}"""
FAMILY = lambda page, poll, tick: (lambda current: None if current == 'Family Room' else travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4, 'Family Room'))(native(page, AREA))


def without_frame_pictures(data, change=None):
    """The same backup as a build before the section wrote it; with change, the section kept and one picture's pixel changed."""
    manifest, members = archive(data)
    if change is None:
        del manifest['framePictures']
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_STORED) as z:
        z.writestr(zipfile.ZipInfo('backup.json', (1980, 1, 1, 0, 0, 0)), json.dumps(manifest, separators=(',', ':')))
        for name, value in members.items():
            if name == 'backup.json' or (change is None and name.startswith('Frame Pictures/')):
                continue
            if name == change:
                value = value[:60] + bytes([value[60] ^ 1]) + value[61:]
            z.writestr(zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0)), value)
    return out.getvalue()


def storage_check(browser, origin):
    page = browser.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(origin + '/petz/browser-player-backup.js'); result = page.evaluate(STORAGE, list(picture()[0])); assert not errors, errors; return result
    finally:
        page.close()


class Game:
    """One browser profile playing: its page, and the Family Room's first picture frame."""
    def __init__(self, browser, origin, runtime):
        self.context = browser.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True); self.runtime = runtime
        self.page, self.errors, self.poll, self.tick = start(self.context, origin, runtime)
        assert ('worker' if application_worker(self.page) else 'main') == runtime
        self.asked = []; self.page.on('dialog', lambda d: (self.asked.append([d.type, d.message]), d.accept()))

    def wait(self, n):
        self.poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', self.tick() + n, timeout=180)

    def room(self):
        FAMILY(self.page, self.poll, self.tick); self.wait(25); assert native(self.page, AREA) == 'Family Room'

    def frame(self):
        rows = [r for r in native(self.page, STATE)['toys'] if r['inArea']]; assert rows, native(self.page, STATE)
        return sorted(rows, key=lambda r: r['id'])[0]

    def photo(self):
        return native(self.page, PHOTO, self.frame()['module'][len('Toyz/'):-len('.toy')])

    def reloaded(self, status=None):
        """After a navigation: the game plays again, in the Family Room. Answers the page's notice that has `status`."""
        self.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        self.poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}", timeout=600)
        said = wait_status(self.page, status) if status else None; self.room(); return said

    def choose(self, name, data, mime):
        state = native(self.page, STATE); t = state['transform']; x, y = centre(self.frame()['rect'])
        self.page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=8); self.wait(2); self.page.mouse.down(button='right')
        try: self.poll("()=>!!document.querySelector('dialog[open] input[type=file][accept*=bmp]')", timeout=30)
        finally: self.page.mouse.up(button='right')
        dialog = self.page.get_by_role('dialog', name='Select a Picture', exact=True)
        dialog.locator('input[type=file]').set_input_files({'name': name, 'mimeType': mime, 'buffer': data})
        self.poll("()=>{const d=document.querySelector('dialog[open]');return d&&[...d.querySelectorAll('button')].some(b=>b.textContent==='Use picture'&&!b.disabled);}")
        dialog.get_by_role('button', name='Use picture', exact=True).click(); self.wait(8)
        chosen = self.photo()
        # The picture's row is written once it is packed (browser-picture-storage.js), a moment after the frame shows it.
        until = time.monotonic() + 120
        while chosen['file'] and chosen['file'] not in [s['path'] for s in self.page.evaluate(STORED)]:
            assert time.monotonic() < until, chosen['file']; self.page.wait_for_timeout(200)
        return chosen

    def close(self):
        self.context.close()


def run(browser, origin, runtime, out):
    result = {'runtime': runtime, 'storage': storage_check(browser, origin)}
    print(json.dumps({'stage': 'frame-backup-storage', 'result': result['storage']}), flush=True)
    data, digest = picture()
    # Profile A: a picture into the frame, kept over a reload, then backed up.
    a = Game(browser, origin, runtime)
    try:
        a.room(); default = a.photo(); result['frame'] = a.frame()['module']; result['default'] = default
        assert default['file'] == '' and default['pixels'], default
        chosen = a.choose('frame-test.bmp', data, 'image/bmp'); result['chosen'] = chosen
        assert (chosen['type'], chosen['width'], chosen['height'], chosen['depth'], chosen['pixels']) == (2, 32, 24, 24, digest), chosen
        assert chosen['file'].startswith('C:\\Petz\\Pictures\\') and chosen['file'].endswith('.bmp') and chosen['pixels'] != default['pixels'], chosen
        stored = a.page.evaluate(STORED); assert [s['path'] for s in stored] == [chosen['file']] and bytes(stored[0]['bytes']) == data, [s['path'] for s in stored]
        a.wait(20); a.page.reload(wait_until='domcontentloaded'); a.reloaded(); assert a.photo() == chosen, a.photo()
        a.page.screenshot(path=str(out / 'source-frame.png'))
        name, backup = back_up(a.page); result['backupStatus'] = wait_status(a.page, 'Backed up'); result['backupBytes'] = len(backup)
        assert '1 frame picture' in result['backupStatus'], result['backupStatus']
        manifest, members = archive(backup); member = 'Frame Pictures/' + chosen['file'].rsplit('\\', 1)[1]; picture_id = member[len('Frame Pictures/'):-4]
        result['members'] = sorted(k for k in members if k != 'backup.json'); assert member in members and members[member] == data, result['members']
        assert manifest['framePictures'] == {'version': 1, 'files': [{'id': picture_id, 'path': 'Pictures\\' + picture_id + '.bmp', 'size': len(data), 'ctime': stored[0]['time'], 'mtime': stored[0]['time']}]}, manifest['framePictures']
        assert b'pictfile' in members['Settings/storage.json'].lower(), "the settings hold the frame's PictFile option"
        assert not a.errors, a.errors
    finally:
        a.close()
    (out / 'backup.zip').write_bytes(backup)
    # Profile B: a changed picture is refused; the real backup brings the picture back into the frame.
    b = Game(browser, origin, runtime)
    try:
        b.room(); assert b.photo() == default and b.page.evaluate(STORED) == [], b.photo()
        panel = file_panel(b.page, 'restore'); panel.locator('input[type=file]').set_input_files({'name': 'tampered.zip', 'mimeType': 'application/zip', 'buffer': without_frame_pictures(backup, member)})
        panel.get_by_role('button', name='Restore and reload', exact=True).click()
        b.page.wait_for_function("()=>document.querySelector('[data-player-transfer=restore] [role=status]')?.textContent.length>0")
        result['tampered'] = panel.locator('[role=status]').inner_text(); assert 'Frame pictures backup checksum mismatch.' in result['tampered'], result['tampered']
        assert b.page.evaluate('entryModule.applicationSession.snapshot().phase') == 'playing' and b.page.evaluate(STORED) == [] and b.asked == []
        panel.get_by_role('button', name='Close', exact=True).click(); b.wait(3); assert b.photo() == default
        restore(b.page, backup); result['restoreStatus'] = b.reloaded('Restored')
        assert '1 frame picture' in result['restoreStatus'] and [d[0] for d in b.asked] == ['confirm'], (result['restoreStatus'], b.asked)
        restored = b.photo(); result['restored'] = restored; assert restored == chosen, {'restored': restored, 'chosen': chosen}
        rows = b.page.evaluate(STORED); assert [(r['path'], r['time'], bytes(r['bytes'])) for r in rows] == [(chosen['file'], stored[0]['time'], data)]
        b.wait(20); b.page.reload(wait_until='domcontentloaded'); b.reloaded(); assert b.photo() == chosen, b.photo()
        b.page.screenshot(path=str(out / 'restored-frame.png'))
        assert not b.errors, b.errors
    finally:
        b.close()
    # Profile C: the backup as it was before the section existed.
    c = Game(browser, origin, runtime)
    try:
        old = without_frame_pictures(backup); assert 'framePictures' not in archive(old)[0]
        restore(c.page, old); result['oldStatus'] = c.reloaded('Restored')
        assert 'frame picture' not in result['oldStatus'] and 'game settings' in result['oldStatus'], result['oldStatus']
        missing = c.photo(); result['withoutPicture'] = missing
        assert c.page.evaluate(STORED) == [] and missing['pixels'] == default['pixels'], missing
        c.page.screenshot(path=str(out / 'old-backup-frame.png')); assert not c.errors, c.errors
    finally:
        c.close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker'); parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args(); args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out)
                (args.out / 'result.json').write_text(json.dumps(result, indent=1)); print(json.dumps({'stage': 'frame-picture-backup-accepted', 'result': result}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
