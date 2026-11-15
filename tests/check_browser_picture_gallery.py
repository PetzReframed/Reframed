"""The Picture Gallery (File > Picture Gallery..., the camera tab's menu, Select a Picture's Picture Gallery...), in the
real game and against real IndexedDB, in either runtime; and with --idle on the page before Run, at a desktop's size
and a phone's.

In the game (--runtime main|worker):
1. A pet is adopted, and the game moves to the Family Room. A generated picture goes into the room's first picture
   frame through its own Select a Picture; a photo taken with the Space bar is saved as petz0.png (PNG, the default),
   and a BMP photo (petz90.bmp) is stored through the photo store. The window, opened from File, shows the three as
   drawn thumbnails, and the frame picture's larger view says that a frame of this room shows it.
2. Download gives the frame picture's BMP; the PNG photo's download is the BMP the game writes for a photo
   (petz0-png.bmp); Download all gives one ZIP of the three, Photos/ and Frame Pictures/.
3. Put in a frame...: the BMP photo goes into the frame through the frame's own Select a Picture; the window closes and
   the frame shows the picture.
4. Deleting that picture, which the frame shows, asks first and names this room's frame; the frame then shows the game's
   own picture at once and the store no longer holds it. Deleting petz0.png takes it out of the store and the folder.
5. A photo taken with the Space bar and saved takes the number petz0.png again (the original's free-name search counts
   from 0) and is stored with no conflict.
6. The camera tab, shown with Auto Save off, opens its menu of two rows, whose Picture Gallery... opens the window; Select
   a Picture's Picture Gallery... gives the BMP photo to the frame.
7. After a reload the frame still shows that photo and the deleted pictures stay deleted.

Before Run (--idle): the page's File menu opens the window on the stored pictures alone (no engine starts); a download
and a deletion work, and Put in a frame... says the game is not running. At 390 x 844 and 844 x 390 with touch, the grid
has three and four columns, the window is inside the screen and every button is a 44-pixel target; so is Select a
Picture with its Picture Gallery... button.

No actor, native flag or RNG result is written; pictures enter through the page's own stores and the frame's own boxes.

  .venv\\Scripts\\python.exe -m tests.check_browser_picture_gallery --runtime worker --out local\\picture-gallery\\check-worker
  .venv\\Scripts\\python.exe -m tests.check_browser_picture_gallery --idle --out local\\picture-gallery\\check-idle
"""
import argparse, hashlib, io, json, threading, time, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native
from tests.check_browser_frame_picture_backup import Game
from tests.check_browser_native_picture_selection import picture
from tests.check_browser_native_picture_frames import STATE
from tests.check_browser_native_garden import centre
from tests.check_browser_native_photo_formats import adopt, take, save
from tests.check_browser_mobile_file_transfer import tap, TOUCH, idle

# Two photos as the game stores them: a 24-bit BMP photo and the photo writer's PNG of another picture.
# The BMP photo alone (the game part takes its PNG photo itself).
SEED_BMP = r"""async()=>{const {openBrowserNativePhotoStorage}=await import('/browser-native-photo-storage.js');
 const w=40,h=30,stride=(w*3+3)&~3,b=new Uint8Array(54+stride*h),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,h,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*h,true);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=54+y*stride+x*3;b[o]=(x*5+9)&255;b[o+1]=(y*7+9)&255;b[o+2]=(x*y+9)&255;}
 const s=await openBrowserNativePhotoStorage(),t=Math.trunc(Date.now()/1000);try{await s.commit({name:'petz90.bmp',bytes:b,stat:{ctime:t,mtime:t},expectedId:null});}finally{s.close();}return[...b];}"""
SEED = r"""async()=>{const [{openBrowserNativePhotoStorage},{encodePhotoPng}]=await Promise.all(['/browser-native-photo-storage.js','/browser-photo-encoding.js'].map(m=>import(m)));
 const bmp=(w,h,seed)=>{const stride=(w*3+3)&~3,b=new Uint8Array(54+stride*h),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,h,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*h,true);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=54+y*stride+x*3;b[o]=(x*5+seed)&255;b[o+1]=(y*7+seed)&255;b[o+2]=(x*y+seed)&255;}return b;};
 const s=await openBrowserNativePhotoStorage(),photo=bmp(40,30,9),png=encodePhotoPng(bmp(20,16,3).subarray(14)),t=Math.trunc(Date.now()/1000);
 try{await s.commit({name:'petz90.bmp',bytes:photo,stat:{ctime:t,mtime:t},expectedId:null});await s.commit({name:'petz0.png',bytes:png,stat:{ctime:t,mtime:t},expectedId:null});}finally{s.close();}
 return{photo:[...photo],png:[...png]};}"""
ROWS = r"""async()=>{const [{openBrowserPictureStorage},{openBrowserNativePhotoStorage}]=await Promise.all(['/browser-picture-storage.js','/browser-native-photo-storage.js'].map(m=>import(m)));
 const a=await openBrowserPictureStorage(),b=await openBrowserNativePhotoStorage();try{return{frames:(await a.catalog()).map(r=>r.id),photos:(await b.catalog()).map(r=>r.name),ids:Object.fromEntries((await b.catalog()).map(r=>[r.name,r.id]))};}finally{a.close();b.close();}}"""
PNG_BMP = r"""async bytes=>{const {browserPngToBmp}=await import('/browser-picture-png.js');return[...browserPngToBmp(Uint8Array.from(bytes))];}"""
NORMALIZED = r"""async bytes=>{const {normalizeBrowserPicture}=await import('/browser-picture-picker.js');const out=await normalizeBrowserPicture(new File([Uint8Array.from(bytes)],'p.bmp',{type:'image/bmp'}),window);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',out)),x=>x.toString(16).padStart(2,'0')).join('');}"""
DRAWN = r"""()=>[...document.querySelectorAll('[data-gallery-cell]')].map(c=>{const canvas=c.querySelector('canvas');if(!canvas)return null;const d=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let lit=0;for(let i=0;i<d.length;i+=4)if(d[i]||d[i+1]||d[i+2])lit++;return{cell:c.dataset.galleryCell,width:canvas.width,height:canvas.height,lit};})"""
# The window's layout on a phone: the grid's columns, the window's box, every shown button's box and the text sizes.
LAYOUT = r"""()=>{const w=document.querySelector('[data-browser-options=picture-gallery] [role=dialog]'),g=w.querySelector('[data-gallery-grid]'),r=w.getBoundingClientRect();
 return{columns:getComputedStyle(g).gridTemplateColumns.split(' ').length,rect:[r.left,r.top,r.right,r.bottom],viewport:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,innerWidth],
  buttons:[...w.querySelectorAll('button')].filter(b=>b.offsetParent!==null).map(b=>{const q=b.getBoundingClientRect();return{text:b.textContent.slice(0,30),rect:[q.left,q.top,q.right,q.bottom]};})};}"""


# On a failure: what lies at the gallery's first cell, which elements are inert, the open dialogs and the window's layer.
STACK = r"""()=>{const c=document.querySelector('[data-gallery-cell]'),r=c?.getBoundingClientRect(),at=r?document.elementFromPoint(r.left+r.width/2,r.top+r.height/2):null,o=document.querySelector('[data-browser-options=picture-gallery]');
 const describe=e=>e?e.tagName+(e.id?'#'+e.id:'')+' '+JSON.stringify({...e.dataset}).slice(0,120):null;
 return{at:describe(at),overlay:o?{z:getComputedStyle(o).zIndex,pe:getComputedStyle(o).pointerEvents,inert:o.inert,covered:o.dataset.portCovered??null,owned:o.dataset.portOwned??null,parent:describe(o.parentElement)}:null,
  inert:[...document.querySelectorAll('*')].filter(e=>e.inert).map(describe).slice(0,10),dialogs:[...document.querySelectorAll('dialog')].map(d=>({d:describe(d),open:d.open,modal:d.matches(':modal')}))};}"""


# Select a Picture made on the page with a gallery that answers nothing, and its layout.
PICKER = r"""async()=>{const {createBrowserPicturePicker}=await import('/browser-picture-picker.js');void createBrowserPicturePicker({container:document.body,gallery:async()=>null}).open({kind:'open-picture'});}"""
PICKED = r"""()=>{const d=document.querySelector('dialog[open]'),r=d.getBoundingClientRect();return{rect:[r.left,r.top,r.right,r.bottom],buttons:[...d.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&b.textContent).map(b=>{const q=b.getBoundingClientRect();return{text:b.textContent,rect:[q.left,q.top,q.right,q.bottom]};})};}"""


def gallery_from_file(page, touch=False):
    menu = page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True); row = page.locator('[data-port-command="picture-gallery"]')
    for attempt in range(3):  # a press on a busy machine can open and close the menu at once: open it again
        if touch: tap(page, menu)
        else: menu.click()
        try: row.wait_for(state='visible', timeout=10000); break
        except Exception:
            if attempt == 2: raise
            page.keyboard.press('Escape'); page.wait_for_timeout(300)
    if touch: tap(page, row)
    else: row.click()
    window = page.locator('[data-browser-options="picture-gallery"]'); window.wait_for(state='visible'); return window


def cell(window, kind, key):
    return window.locator(f'[data-gallery-cell="{kind}:{key}"]')


def to_grid(window):
    back = window.get_by_role('button', name='Back', exact=True)
    if back.count() and back.is_visible(): back.click()


def download(page, press):
    with page.expect_download(timeout=60000) as info: press()
    return Path(info.value.path()).read_bytes(), info.value.suggested_filename


def said(window, text, timeout=60):
    """Waits until the window's status line says text."""
    until = time.monotonic() + timeout
    while text not in window.locator('[role=status]').all_inner_texts().__str__():
        assert time.monotonic() < until, (text, window.locator('[role=status]').all_inner_texts())
        window.page.wait_for_timeout(100)


def stored(page, name, data):
    """Waits until the photo store holds data under name (a photo is stored once it is packed)."""
    until, want = time.monotonic() + 120, hashlib.sha256(data).hexdigest()
    while page.evaluate(ROWS)['ids'].get(name) != want:
        assert time.monotonic() < until, page.evaluate(ROWS); page.wait_for_timeout(250)


def run(browser, origin, runtime, out):
    result = {'runtime': runtime}; data, digest = picture()
    game = Game(browser, origin, runtime); page = game.page
    try:
        # 1. A pet, a frame picture, the game's own PNG photo, a BMP photo, and the window with its thumbnails.
        result['named'] = adopt(page, game.poll, game.tick, 'Gallery')
        chosen = game.choose('gallery-test.bmp', data, 'image/bmp'); frame_id = chosen['file'][len('C:\\Petz\\Pictures\\'):-4]
        assert frame_id in page.evaluate(ROWS)['frames']
        take(page, game.poll); png = save(page, 'petz0.png'); stored(page, 'petz0.png', png)
        photo = bytes(page.evaluate(SEED_BMP))
        window = gallery_from_file(page)
        for kind, key in [('frame', frame_id), ('photo', 'petz90.bmp'), ('photo', 'petz0.png')]: cell(window, kind, key).wait_for(timeout=60000)
        game.poll("()=>{const d=("+DRAWN+")();return d.length>=3&&d.every(x=>x&&x.lit>0);}", timeout=120)
        result['thumbnails'] = page.evaluate(DRAWN)
        cell(window, 'frame', frame_id).click(); details = window.locator('[data-gallery-view] p').first
        details.wait_for(); assert 'Shown by 1 frame(s), 1 in this room.' in details.inner_text(), details.inner_text()
        # 2. Downloads: one at a time, and all in one ZIP.
        got, name = download(page, lambda: window.get_by_role('button', name='Download', exact=True).click())
        assert got == data and name == 'picture-' + frame_id[:12] + '.bmp', name
        window.get_by_role('button', name='Back', exact=True).click(); cell(window, 'photo', 'petz0.png').click()
        got, name = download(page, lambda: window.get_by_role('button', name='Download', exact=True).click())
        assert got == bytes(page.evaluate(PNG_BMP, list(png))) and name == 'petz0-png.bmp', name
        window.get_by_role('button', name='Back', exact=True).click(); window.get_by_role('button', name='Download all', exact=True).click()
        save_button = window.locator('[data-gallery-save]'); save_button.wait_for(timeout=120000)
        got, name = download(page, lambda: save_button.click()); members = zipfile.ZipFile(io.BytesIO(got)).namelist()
        assert sorted(members) == sorted(['Frame Pictures/picture-' + frame_id[:12] + '.bmp', 'Photos/petz90.bmp', 'Photos/petz0-png.bmp']), members
        result['zip'] = {'name': name, 'members': members}
        # 3. Put in a frame: the frame's own Select a Picture takes the photo.
        cell(window, 'photo', 'petz90.bmp').click(); window.get_by_role('button', name='Put in a frame...', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); question.get_by_role('button').first.click()
        window.wait_for(state='detached', timeout=60000); game.wait(10)
        target = page.evaluate(NORMALIZED, list(photo)); shown = game.photo()
        assert shown['file'].lower() == ('C:\\Petz\\Pictures\\' + target + '.bmp').lower(), shown
        result['put'] = {'file': shown['file']}
        # 4. Deleting the picture the frame shows: asked, then the frame shows the game's own picture; then the PNG photo.
        until = time.monotonic() + 120
        while target not in page.evaluate(ROWS)['frames']:
            assert time.monotonic() < until, 'the photo put in the frame was not stored'; page.wait_for_timeout(250)
        window = gallery_from_file(page); cell(window, 'frame', target).click(); window.get_by_role('button', name='Delete', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); text = question.inner_text()
        assert 'shown by 1 frame(s) in this room' in text, text
        question.get_by_role('button', name='Delete', exact=True).click(); said(window, 'Deleted ')
        game.wait(10); emptied = game.photo(); assert emptied['file'].lower() == '\\art\\autobuild\\picture.bmp', emptied
        assert target not in page.evaluate(ROWS)['frames']; result['emptied'] = emptied['file']
        to_grid(window); cell(window, 'photo', 'petz0.png').wait_for(); cell(window, 'photo', 'petz0.png').click()
        window.get_by_role('button', name='Delete', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); question.get_by_role('button', name='Delete', exact=True).click()
        said(window, 'Deleted petz0.png.')
        assert page.evaluate(ROWS)['photos'] == ['petz90.bmp'], page.evaluate(ROWS)
        window.get_by_role('button', name='Close', exact=True).click(); window.wait_for(state='detached')
        # 5. The next PNG photo takes the deleted photo's number and is stored with no conflict.
        take(page, game.poll); shot = save(page, 'petz0.png'); stored(page, 'petz0.png', shot)
        assert shot != png; result['reused'] = 'petz0.png'
        # 6. The camera tab's menu; Select a Picture's Picture Gallery... gives the BMP photo to the frame.
        page.wait_for_selector('[data-camera-options-button]', state='attached', timeout=60000)
        page.locator('[data-camera-options-button]').click()
        rows = page.locator('[data-camera-menu-row]'); rows.first.wait_for(); result['cameraMenu'] = rows.all_inner_texts()
        assert result['cameraMenu'] == ['Photo Options...', 'Picture Gallery...'], result['cameraMenu']
        page.locator('[data-camera-menu-row="Picture Gallery..."]').click()
        window = page.locator('[data-browser-options="picture-gallery"]'); window.wait_for(state='visible'); window.get_by_role('button', name='Close', exact=True).click()
        state = native(page, STATE); t = state['transform']
        x, y = centre(game.frame()['rect']); page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=8); game.wait(2); page.mouse.down(button='right')
        try: game.poll("()=>!!document.querySelector('dialog[open] [data-picture-gallery]')", timeout=30)
        finally: page.mouse.up(button='right')
        page.locator('dialog[open] [data-picture-gallery]').click(); window = page.locator('[data-browser-options="picture-gallery"]'); window.wait_for(state='visible')
        cell(window, 'photo', 'petz90.bmp').click(); window.get_by_role('button', name='Use this picture', exact=True).click(); window.wait_for(state='detached', timeout=60000)
        game.wait(10); again = game.photo(); assert again['file'].lower() == ('C:\\Petz\\Pictures\\' + target + '.bmp').lower(), again
        # 7. A reload: the frame keeps the photo; the deleted pictures stay deleted.
        until = time.monotonic() + 120
        while target not in page.evaluate(ROWS)['frames']:
            assert time.monotonic() < until, 'the chosen photo was not stored'; page.wait_for_timeout(250)
        game.wait(40); page.reload(); game.reloaded(); kept = game.photo(); assert kept['file'].lower() == again['file'].lower() and kept['pixels'] == again['pixels'], kept
        rows = page.evaluate(ROWS); assert sorted(rows['photos']) == ['petz0.png', 'petz90.bmp'] and rows['ids']['petz0.png'] == hashlib.sha256(shot).hexdigest(), rows
        result['reload'] = {'frame': kept['file'], 'photos': rows['photos']}
        assert not game.errors, game.errors
        page.screenshot(path=str(out / f'gallery-{runtime}.png')); return result
    except BaseException:
        page.screenshot(path=str(out / f'failure-{runtime}.png'))
        try: (out / f'failure-{runtime}.json').write_text(json.dumps(page.evaluate(STACK), indent=1))
        except Exception: pass
        raise
    finally:
        game.close()


def run_idle(browser, origin, out):
    """Before Run: the stored pictures alone, then the phone layout."""
    result = {}
    context = browser.new_context(viewport={'width': 1200, 'height': 850}, accept_downloads=True); page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(origin); idle(page); seeds = page.evaluate(SEED); png = bytes(seeds['png'])
        window = gallery_from_file(page)
        for key in ['petz90.bmp', 'petz0.png']: cell(window, 'photo', key).wait_for(timeout=60000)
        said(window, 'The game is not running')
        cell(window, 'photo', 'petz0.png').click()
        got, name = download(page, lambda: window.get_by_role('button', name='Download', exact=True).click())
        assert got == bytes(page.evaluate(PNG_BMP, list(png))) and name == 'petz0-png.bmp', name
        window.get_by_role('button', name='Put in a frame...', exact=True).click(); said(window, 'Start the game to put a picture in a frame.')
        window.get_by_role('button', name='Delete', exact=True).click()
        question = window.locator('[data-gallery-question]'); question.wait_for(); question.get_by_role('button', name='Delete', exact=True).click()
        said(window, 'Deleted petz0.png.'); assert page.evaluate(ROWS)['photos'] == ['petz90.bmp'], page.evaluate(ROWS)
        page.screenshot(path=str(out / 'idle-desktop.png'))
        window.get_by_role('button', name='Close', exact=True).click(); window.wait_for(state='detached')
        assert page.evaluate("entryModule.applicationSession.snapshot().phase") == 'idle'; idle(page)
        result['desktop'] = 'passed'; assert not errors, errors
    finally:
        context.close()
    # The phone: touch, upright and sideways.
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=1, accept_downloads=True); page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(origin); TOUCH[page] = page.context.new_cdp_session(page); idle(page); page.evaluate(SEED)
        window = gallery_from_file(page, touch=True); cell(window, 'photo', 'petz0.png').wait_for(timeout=60000)
        rows = []
        for width, height, columns in [(390, 844, 3), (844, 390, 4)]:
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(300)
            layout = page.evaluate(LAYOUT); rows.append({'size': [width, height], **layout})
            assert layout['columns'] == columns, layout
            l, t, r, b = layout['rect']; assert l >= -1 and t >= -1 and r <= width + 1 and b <= height + 1, layout
            assert layout['scroll'][0] <= layout['scroll'][1] + 1, layout
            assert all(q['rect'][3] - q['rect'][1] >= 43.9 for q in layout['buttons']), [q for q in layout['buttons'] if q['rect'][3] - q['rect'][1] < 43.9]
            page.screenshot(path=str(out / f'idle-phone-{width}x{height}.png'))
        tap(page, cell(window, 'photo', 'petz90.bmp')); window.get_by_role('button', name='Back', exact=True).wait_for()
        # Select a Picture with its Picture Gallery... button, at both sizes: inside the screen, 44-pixel buttons.
        tap(page, window.get_by_role('button', name='Close', exact=True)); window.wait_for(state='detached')
        page.evaluate(PICKER); boxes = []
        for width, height in [(390, 844), (844, 390)]:
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(300)
            box = page.evaluate(PICKED); boxes.append({'size': [width, height], **box}); page.screenshot(path=str(out / f'idle-picker-{width}x{height}.png'))
            l, t, r, b = box['rect']; assert l >= -1 and t >= -1 and r <= width + 1 and b <= height + 1, box
            assert [q['text'] for q in box['buttons']] == ['Picture Gallery...', 'Use picture', 'Cancel'], box
            assert all(q['rect'][3] - q['rect'][1] >= 43.9 and q['rect'][0] >= -1 and q['rect'][2] <= width + 1 for q in box['buttons']), box
        page.keyboard.press('Escape'); result['picker'] = boxes
        result['phone'] = rows; assert not errors, errors
    finally:
        TOUCH.pop(page, None); context.close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker'); parser.add_argument('--idle', action='store_true')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args(); args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': not args.idle})

    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                origin = f'http://127.0.0.1:{server.server_port}'
                result = run_idle(browser, origin, args.out) if args.idle else run(browser, origin, args.runtime, args.out)
                (args.out / 'result.json').write_text(json.dumps(result, indent=1)); print(json.dumps({'stage': 'picture-gallery-accepted', 'part': 'idle' if args.idle else args.runtime}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
