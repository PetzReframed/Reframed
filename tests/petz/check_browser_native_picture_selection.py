"""Real Wanted Poster clicks, BMP selection/cancel, native pixels and durable reload; the same picture as a .jxl.

Runs on an isolated Wild West candidate server/profile. No actor, RNG, command
or dialog result is injected; only a generated BMP is supplied to the file input.
Refresh occurs before native room exit, testing the browser filename checkpoint.
The picture is stored only as its JPEG XL package (browser-picture-keep.js), packed before it is written, so the
refreshed game shows the poster from the bitmap it rebuilt.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import threading
import time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
from tests.petz.check_browser_native_wild_west_inventory import enter, ORIGINAL
from tests.petz.prepare_native_wild_west_candidate import module_overlays, served

PICTURE = """async(R)=>{const{world:w,heap:h}=R.owners,a=w.global66a820.fieldc94,s=a.execution,b=s.field3d7c,d=b.field11c,text=p=>String.fromCharCode(...p).split('\\0')[0],pixels=d.fieldc?new Uint8Array(d.fieldc):new Uint8Array();
 return{rect:[s.field140,s.field144,s.field148,s.field14c],file:text(h.bytes(a,0x3c78,260)),type:b.fieldc,width:d.field4,height:d.field0,depth:d.field8,pixels:pixels.length?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),x=>x.toString(16).padStart(2,'0')).join(''):null,modal:w.getShlGlobals().field550,runtime:R.snapshot()};}"""
STORED = """async()=>{const{openBrowserPictureStorage}=await import('/petz/browser-picture-storage.js'),s=await openBrowserPictureStorage();try{return(await s.loadFiles()).map(f=>({path:f.path,size:f.bytes.length}));}finally{s.close();}}"""
# A DIB as a lossless .jxl of its picture: the project's own encoder, in the page's codec worker (a file a player may choose).
ENCODE_JXL = """async bytes=>{const [{encodePhotoPng},{browserPictureKeeper}]=await Promise.all(['/shared/browser-photo-encoding.js','/shared/browser-picture-keep.js'].map(u=>import(u)));return [...(await browserPictureKeeper().photo(encodePhotoPng(Uint8Array.from(bytes)))).file];}"""
# The picture store's rows as they are kept: a BMP (bytes) or its JPEG XL package (jxl), browser-picture-keep.js.
ROWS = """()=>new Promise((yes,no)=>{const r=indexedDB.open('petz-native.pictures.v1');r.onerror=()=>no(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction('pictures').objectStore('pictures').getAll();q.onerror=()=>no(q.error);q.onsuccess=()=>{db.close();yes(q.result.map(x=>({id:x.id,bytes:x.bytes instanceof Uint8Array,jxl:x.jxl instanceof Uint8Array,size:x.size??null,upload:x.upload!==undefined})));};};})"""


from tests.petz.native_manual_close import request_close

def picture():
    width, height = 32, 24
    pixels = bytearray()
    for y in range(height):
        for x in range(width):
            pixels.extend((20+x*5, 30+y*6, 190 if x < width//2 else 70))
    header = bytearray(54)
    struct.pack_into('<2sI', header, 0, b'BM', 54+len(pixels))
    struct.pack_into('<I', header, 10, 54)
    struct.pack_into('<IiiHHII', header, 14, 40, width, height, 1, 24, 0, len(pixels))
    return bytes(header+pixels), hashlib.sha256(pixels).hexdigest()


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width':1200,'height':900})
    try:
        page, errors, _, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        def poll(expression, arg=None, timeout=180):
            until = time.monotonic()+timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    raise RuntimeError(state['error'] or '\n'.join(errors))
                notice = page.get_by_role('alertdialog').filter(has_text='Click on the Gopher to play the mini-game.')
                if notice.count() and notice.is_visible():
                    notice.get_by_role('button', name='OK', exact=True).click()
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for '+expression)
        enter(page, poll, tick)
        baseline = native(page, PICTURE)
        def open_picker():
            state = native(page, PICTURE)
            point = native(page, POINT, centre(state['rect']))
            page.mouse.move(point['x'], point['y'])
            page.mouse.down()
            try:
                poll("()=>!!document.querySelector('dialog[open] input[type=file][accept*=bmp]')", timeout=30)
            finally:
                page.mouse.up()
            dialog = page.get_by_role('dialog', name='Select a Picture', exact=True)
            assert dialog.is_visible()
            suspended = native(page, PICTURE)
            assert suspended['modal'] == 1, suspended
            return dialog
        dialog = open_picker()
        dialog.get_by_role('button', name='Cancel', exact=True).click()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+3)
        cancelled = native(page, PICTURE)
        assert cancelled['file'] == baseline['file'] and cancelled['pixels'] == baseline['pixels'], cancelled
        assert page.evaluate(STORED) == []
        data, digest = picture()
        dialog = open_picker()
        dialog.locator('input[type=file]').set_input_files({'name':'poster-test.bmp','mimeType':'image/bmp','buffer':data})
        dialog.get_by_role('button', name='Use picture', exact=True).wait_for(state='visible')
        poll("()=>{const d=document.querySelector('dialog[open]');return d&&[...d.querySelectorAll('button')].some(b=>b.textContent==='Use picture'&&!b.disabled);}")
        selected_tick = tick()
        dialog.get_by_role('button', name='Use picture', exact=True).click()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', selected_tick+5)
        selected = native(page, PICTURE)
        assert selected['file'].startswith('C:\\Petz\\Pictures\\') and selected['file'].endswith('.bmp'), selected
        assert (selected['type'], selected['width'], selected['height'], selected['depth'], selected['pixels']) == (2,32,24,24,digest), selected
        assert selected['runtime']['stack'] == {'frames':0,'bytes':0} and not selected['modal'], selected
        page.screenshot(path=f'local/picture-selection-{runtime}-selected.png')
        # The poster shows the picture at once; its row is written once the picture is packed, in the codec worker this
        # runtime starts: never as its BMP (sampled while it waits). The reload below shows the poster from the BMP
        # rebuilt from that package.
        until, seen = time.monotonic()+120, []
        while not seen or not seen[-1]:
            assert time.monotonic() < until, seen
            seen.append(page.evaluate(ROWS)); page.wait_for_timeout(100)
        assert not any(row['bytes'] for rows in seen for row in rows), seen
        packed = page.evaluate(ROWS)
        assert packed == [{'id':selected['file'][len('C:\\Petz\\Pictures\\'):-4],'bytes':False,'jxl':True,'size':len(data),'upload':False}], packed
        assert page.evaluate(STORED) == [{'path':selected['file'],'size':len(data)}]
        assert native(page, PICTURE)['pixels'] == selected['pixels'] and not errors, errors
        assert page.evaluate(STORED) == [{'path':selected['file'],'size':len(data)}]
        # Refresh while the poster is still alive: its native destructor has
        # not had an opportunity to write PictFile. The browser checkpoint
        # must retain both that exact option and the committed BMP owner.
        page.reload()
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        enter(page, poll, tick)
        fresh = native(page, PICTURE)
        assert (fresh['file'],fresh['pixels']) == (selected['file'],selected['pixels']), fresh
        assert page.evaluate(STORED) == [{'path':selected['file'],'size':len(data)}]
        assert page.evaluate(ROWS) == packed, 'the stored package is unchanged by a start'
        dialog = open_picker()
        dialog.press('Escape')
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+3)
        again = native(page, PICTURE)
        assert (again['file'],again['pixels']) == (selected['file'],selected['pixels'])
        # JPEG XL (port addition): the same picture as a lossless .jxl, decoded in the page's codec worker, is the same
        # poster picture and the same single stored file (its colours come back exactly).
        jxl = bytes(page.evaluate(ENCODE_JXL, list(data[14:])))
        dialog = open_picker()
        dialog.locator('input[type=file]').set_input_files({'name':'poster-test.jxl','mimeType':'image/jxl','buffer':jxl})
        poll("()=>{const d=document.querySelector('dialog[open]');return d&&[...d.querySelectorAll('button')].some(b=>b.textContent==='Use picture'&&!b.disabled);}")
        dialog.get_by_role('button', name='Use picture', exact=True).click()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+5)
        chosen = native(page, PICTURE)
        assert (chosen['file'],chosen['pixels']) == (selected['file'],selected['pixels']) and not chosen['modal'], chosen
        assert page.evaluate(STORED) == [{'path':selected['file'],'size':len(data)}]
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
        enter(page, poll, tick)
        reentered = native(page, PICTURE)
        assert (reentered['file'],reentered['pixels']) == (selected['file'],selected['pixels']), reentered
        request_close(page)
        alert = page.get_by_role('alertdialog')
        alert.wait_for(state='visible', timeout=60000)
        alert.get_by_role('button', name='Yes', exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'")
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()), closed
        assert closed['stack'] == {'frames':0,'bytes':0} and closed['audio'] == {'interfaces':0,'comInitializations':0}, closed
        assert not errors, errors
        print(json.dumps({'stage':'picture-selection-accepted','runtime':runtime,'baseline':baseline,'selected':selected,'reentered':reentered,'fresh':fresh,'closed':closed}), flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage':'picture-selection-failure','errors':errors,'snapshot':page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??String(s.error),application:s.application,dialogs:[...document.querySelectorAll('[role=dialog],[role=alertdialog],dialog[open]')].map(n=>n.textContent)};}")}), flush=True)
                page.screenshot(path=f'local/picture-selection-{runtime}-failure.png')
            except Exception:
                pass
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main','worker'], default='worker')
    parser.add_argument('--bundle', type=Path, help='a prepared bundle folder; default: the shared bundle once it carries the candidate')
    args = parser.parse_args()
    sources = [ORIGINAL, ORIGINAL.parent/'Resource/Area/Wild West.env']
    before = {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    args.bundle, overlays = (args.bundle, module_overlays()) if args.bundle else served()
    base = handler_for(load_project_assets(), runtime_config={'hidden':[],'disabled':[],'skipPregame':True}, application_bundle_root=args.bundle)
    class Handler(base):
        def log_message(self,*args):
            pass
        def do_GET(self):
            if self.path in overlays:
                self.send_data(200,overlays[self.path],'text/javascript; charset=utf-8')
                return
            super().do_GET()
    server = PetzHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        print(json.dumps({'stage':'picture-candidate','bundle':str(args.bundle),'manifestSha256':hashlib.sha256((args.bundle/'manifest.json').read_bytes()).hexdigest()}), flush=True)
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge',headless=True)
            try:
                run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
            finally:
                browser.close()
        assert before == {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
