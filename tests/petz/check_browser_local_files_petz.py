"""File > Local Files' Petz folder on the production page: the player's pets, their import, download and deletion.

Its own server on a free port (PETZ_SKIP_PREGAME, 20 FPS; three deployment settings served in turn on the same origin,
so the browser profile keeps its pets). A fresh profile adopts two cats through the public UI (the rehoming check's
adoption helper): the first is put away by the second's Adopt Now, the second is out. Every other pet file is built
here (a Petz II cat as the native import tests build one, a Catz 1.0 cat's INI); none is taken from a game or a player.
 1. The File menu has no Import From: it is in Local Files. The window opens on Petz, its first folder: one row per pet,
    "<name> the <breed>", the file name as its tooltip, Cat, its size and where it is (Out in the game, In the Case);
    one line per row; the window has the size it has in the other folders.
 2. A Petz II pet added while a pet is out: the game's own "Put Petz Away" message comes above the window, which stays
    open and says the pet was not imported.
 3. Download gives the out cat's saved file (the stored bytes). Delete asks with Cheat Options' former warning; Cancel and
    Escape change nothing; Delete removes the out cat from the room, the roster and the saved pets.
 4. The Petz II pet again: the game's sex question (dialog 171) above the window, Female, and the pet is in the Case.
 5. The window has no Import from... (Upload is the one way in). A Catz 1.0 cat's INI uploaded: the Catz 1.0 import
    with the file already chosen (no dialog 168): dialog 171, "Petz Imported"; the cat is in the Case. A Dogz 1.0 dog
    uploaded as its folder's three files (dogz.ini, saved.lnz, Dogz.exe) is one import: dialog 171, "Petz Imported", one
    line.
 6. The downloaded Petz 5 cat is uploaded: imported as File > Import From > Petz 5... did, listed "(after reload)" with
    the reload notice; Delete and Download refuse it until the reload; F2 says a pet keeps its name; a cut copy, the same
    name again, a lone saved.lnz, a lone dogz.ini, a .pet no game wrote and a Catz 1.0 INI that names no cat are refused
    with their sentences, each naming the game it was taken for.
 7. Reload game: the window opens again on Petz; the cats and the dog are in the Case.
 8. Phone (390x844): the window inside the screen, 44-pixel rows and buttons, one size in Petz, Skinz and Music.
 9. A deployment that hides Import From > Petz II... and disables Catz 1.0... and the former Delete pet... key: Petz II
    and Catz 1.0 uploads are refused with the reason, Delete is greyed and refused by key.
10. A deployment that hides Local Files: the File menu has Import From again.
Screenshots go to --out. --runtime main|worker|both (default both)."""
import argparse, json, struct, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_rehoming import start, adopt, to_adoption_center, ROSTER
from tests.petz.check_browser_native_import_from import petz2
from tests.petz.check_browser_native_import_legacy import CAT_FILE, SAVED_LNZ, DOGZ_INI, BAD_CAT
from tests.petz.check_browser_native_goto import AREA

PANEL = '[data-browser-options=local-files]'
STORED = r"""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>({path:f.path,size:f.bytes.length,version:new DataView(f.bytes.buffer,f.bytes.byteOffset).getInt32(0x318,true),sha:null})).sort((a,b)=>a.path<b.path?-1:1);}finally{store.close();}}"""
SCENE = """R=>{const w=R.owners.world,h=R.owners.heap,ids=[];for(let i=0;i<(w.global66a860|0);i++){const p=h.readPointer(w.global66a85c,i*4);if(p)ids.push(p.execution.field3694&65535);}return ids;}"""
FILE_MENU = """()=>[...document.querySelectorAll('[role=menubar] [role=menu] [role^=menuitem]')].map(e=>e.textContent)"""
ROWS = """()=>[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-row]')].map(r=>({file:r.dataset.localFilesRow,status:r.dataset.status,waiting:r.dataset.waiting,title:r.title,check:r.querySelector('[data-local-files-check]')!==null,height:Math.round(r.getBoundingClientRect().height*2)/2,cells:[...r.children].filter(c=>c.dataset.column!=='check').map(c=>c.textContent),wrapped:[...r.children].some(c=>c.getClientRects().length>1)}))"""
RESULTS = """()=>[...document.querySelectorAll('[data-browser-options=local-files] [data-local-files-results] [data-result]')].map(r=>({name:r.dataset.name,kind:r.dataset.result,code:r.dataset.code??null,folder:r.dataset.folder??null,ready:r.dataset.ready??null,text:r.textContent}))"""
GEOMETRY = """()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]'),c=[...d.querySelectorAll('button')].filter(b=>b.textContent==='Close').at(-1),r=e=>{const b=e.getBoundingClientRect();return[b.left,b.top,b.width,b.height].map(v=>Math.round(v*2)/2);};return{window:r(d),close:r(c)};}"""
TARGETS = """()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]'),shown=e=>e.offsetParent!==null&&getComputedStyle(e).visibility!=='hidden',r=e=>{const b=e.getBoundingClientRect();return{text:(e.dataset.version||e.textContent).slice(0,24),left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
return{viewport:[innerWidth,innerHeight],dialog:r(d),buttons:[...d.querySelectorAll('button')].filter(shown).filter(b=>!b.classList.contains('nd-close')&&!b.closest('[data-local-files-list],[data-local-files-folders]')).map(r),rows:[...d.querySelectorAll('[data-local-files-row]')].map(r)};}"""
MESSAGE = 'dialog[role=alertdialog][open]'
OPEN_FILE = 'dialog[data-native-open-file="true"]'


def configs():
    """The three deployment settings this check serves in turn, on one origin."""
    plain = {'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 20}
    restricted = {**plain, 'hidden': ['menu.file.import_from.petz_ii'], 'disabled': ['menu.file.import_from.catz_1_0', 'menu.options.cheat_options.delete_pet']}
    no_window = {**plain, 'hidden': ['menu.file.local_files']}
    return plain, restricted, no_window


def serve():
    assets = load_project_assets()
    handlers = []
    for config in configs():
        base = handler_for(assets, runtime_config=config)
        class Handler(base):
            def log_message(self, *args): pass
        handlers.append(Handler)
    server = PetzHTTPServer(('127.0.0.1', 0), handlers[0]); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, handlers, f'http://127.0.0.1:{server.server_port}'


def fixtures(out):
    """Pet files built here: a Petz II cat (0x4d3), a Catz 1.0 cat's INI (and one that names no cat), a Dogz 1.0 dog's
    folder (dogz.ini, saved.lnz and a stand-in Dogz.exe, as the native legacy import check builds them), its colours and
    its INI alone, and a .pet with a version mark no game writes."""
    folder = out / 'fixtures'; folder.mkdir(parents=True, exist_ok=True)
    stranger = bytearray(petz2('Stranger')); struct.pack_into('<I', stranger, 0x318, 0x0acb0001)
    files = {'Legacy.pet': petz2('Legacy'), 'Cleo.cat': CAT_FILE.encode('ascii'), 'saved.lnz': SAVED_LNZ.encode('ascii'), 'Nameless.cat': BAD_CAT.encode('ascii'),
             'Stranger.pet': bytes(stranger), 'dogz.ini': DOGZ_INI.encode('ascii')}
    for name, data in files.items(): (folder / name).write_bytes(data)
    dog = folder / 'dogz'; dog.mkdir(exist_ok=True)
    for name, data in {'dogz.ini': DOGZ_INI.encode('ascii'), 'saved.lnz': SAVED_LNZ.encode('ascii'), 'Dogz.exe': bytes(16)}.items(): (dog / name).write_bytes(data)
    return {**{name: folder / name for name in files}, 'dogz': [dog / 'dogz.ini', dog / 'saved.lnz', dog / 'Dogz.exe']}


def run(browser, server, handlers, origin, runtime, out):
    out.mkdir(parents=True, exist_ok=True)
    paths = fixtures(out)
    server.RequestHandlerClass = handlers[0]
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, has_touch=True, accept_downloads=True, service_workers='block')
    result = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        panel = page.locator(PANEL)

        def ticks(n):
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)

        def settle(timeout=180000):
            page.wait_for_function("()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]');return d&&d.getAttribute('aria-busy')==='false';}", timeout=timeout)
            page.wait_for_timeout(150)

        def file_menu():
            page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
            items = page.evaluate(FILE_MENU); page.keyboard.press('Escape'); return items

        def open_window():
            if panel.count() and panel.is_visible(): return
            page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
            page.get_by_role('menuitem', name='Local Files...', exact=True).click()
            panel.wait_for(state='visible', timeout=30000)
            page.wait_for_function("()=>!document.querySelector('[data-browser-options=local-files] [data-local-files-list]').textContent.includes('Reading')", timeout=30000)
            settle()

        def close_window():
            for _ in range(2):
                if panel.count(): page.keyboard.press('Escape')
            assert panel.count() == 0

        rows = lambda: page.evaluate(ROWS)
        results = lambda: {r['name']: r for r in page.evaluate(RESULTS)}
        status = lambda: panel.locator('[data-local-files-status]').inner_text()
        code = lambda: panel.locator('[data-local-files-status]').get_attribute('data-code')
        button = lambda name: panel.get_by_role('button', name=name, exact=True)
        stored = lambda: [(f['path'], f['version']) for f in page.evaluate(STORED)]
        folder = lambda key: (panel.locator(f'[data-local-files-folder={key}]').click(), page.wait_for_timeout(150))
        row = lambda file: panel.locator(f'[data-local-files-row="{file}"]')

        def choose(file):
            row(file).click(); page.wait_for_timeout(100)

        def upload(files):
            panel.locator('input[type=file]').set_input_files([str(p) for p in files])

        def message_box():
            box = page.locator(MESSAGE); box.wait_for(state='visible', timeout=120000)
            text = box.inner_text(); return box, text

        def dialog(template):
            box = page.locator(f'[data-native-dialog-id="{template}"]'); box.wait_for(state='visible', timeout=120000); return box

        def owner_name():
            """Dialog 189 comes first while the owner's name is empty or "unknown" (then typed and OK)."""
            first = page.locator('[data-native-dialog-id="189"],[data-native-dialog-id="171"],[data-native-dialog-id="168"]').first
            first.wait_for(state='visible', timeout=120000)
            if page.locator('[data-native-dialog-id="189"]').count():
                name = dialog(189); name.locator('[data-native-control-id="1211"]').click(); page.keyboard.press('Control+A'); page.keyboard.type('Robin')
                name.locator('[data-native-control-id="1"]').click(); name.wait_for(state='detached', timeout=60000)
                result['ownerDialog'] = True

        def covered():
            """The window under a dialog of the game: still open, lower than the dialog, and taking no input."""
            holder = panel.evaluate("e=>({covered:e.dataset.portCovered??null,inert:e.inert,visible:getComputedStyle(e).visibility})")
            assert holder['covered'] in ('under', 'veiled') and holder['inert'] is True, holder
            return holder

        # Two cats through the public UI: Biscuit is put away by Pepper's Adopt Now; Pepper is out.
        for breed, name in (('Calico', 'Biscuit'), ('Siamese', 'Pepper')):
            if name != 'Biscuit': to_adoption_center(page, poll, tick)
            adopt(page, poll, tick, breed, name, 'Owner Alpha')
        ticks(20)
        assert native(page, ROSTER) == ['Biscuit', 'Pepper'], native(page, ROSTER)
        pepper_id = native(page, "R=>{const w=R.owners.world,h=R.owners.heap;for(let i=0;i<w.global66aa04;i++){const b=h.bytes(w.global66aa00,i*0x430,0x430);if(String.fromCharCode(...b.subarray(2,2+b.subarray(2).indexOf(0)))==='Pepper')return new DataView(b.buffer,b.byteOffset).getUint16(0,true);}return null;}")
        assert pepper_id in native(page, SCENE), 'Pepper is out'

        # 1. The File menu, the folder and its rows.
        result['fileMenu'] = file_menu()
        assert 'Import From' not in result['fileMenu'] and 'Local Files...' in result['fileMenu'], result['fileMenu']
        open_window()
        assert panel.locator('[data-local-files-folder][aria-selected=true]').get_attribute('data-local-files-folder') == 'petz', 'the window opens on Petz'
        assert panel.locator('[data-local-files-folder]').first.get_attribute('data-local-files-folder') == 'petz'
        listed = rows(); result['rows'] = listed
        assert [(r['file'], r['cells'][0], r['cells'][1], r['cells'][3], r['title'], r['check']) for r in listed] == [
            ('Biscuit.pet', 'Biscuit the Calico', 'Cat', 'In the Case', 'Biscuit.pet', False), ('Pepper.pet', 'Pepper the Siamese', 'Cat', 'Out in the game', 'Pepper.pet', False)], listed
        assert all(r['cells'][2].endswith('KB') for r in listed) and len({r['height'] for r in listed}) == 1 and not any(r['wrapped'] for r in listed), listed
        assert panel.locator('[data-local-files-header] [data-column=status]').inner_text() == 'Where'
        assert panel.locator('[data-local-files-folder=petz]').inner_text() == 'Petz (2)'
        sizes = {'petz': page.evaluate(GEOMETRY)}
        page.screenshot(path=str(out / f'desktop-{runtime}-petz.png'))
        for key in ('skinz', 'songz', 'area'):
            folder(key); sizes[key] = page.evaluate(GEOMETRY)
        assert all(g == sizes['petz'] for g in sizes.values()), sizes
        assert panel.locator('[data-local-files-header] [data-column=status]').inner_text() == 'Whose'
        folder('petz')

        # 2. A Petz II pet while Pepper is out: the game's own "Put Petz Away" lies over the window, which stays open.
        upload([paths['Legacy.pet']])
        box, text = message_box(); result['putAway'] = text
        assert 'Put Petz Away' in text or 'put' in text.lower(), text
        covered(); page.screenshot(path=str(out / f'desktop-{runtime}-put-away.png'))
        box.get_by_role('button', name='OK', exact=True).click(); box.wait_for(state='detached', timeout=60000)
        settle(); line = results()['Legacy.pet']; result['putAwayLine'] = line
        assert line['code'] == 'pet-not-imported' and line['kind'] == 'refused' and 'Petz II' in line['text'], line
        assert native(page, ROSTER) == ['Biscuit', 'Pepper'] and panel.is_visible()

        # 3. Download Pepper's saved file, then delete Pepper (out) with the question.
        choose('Pepper.pet')
        with page.expect_download(timeout=60000) as download:
            button('Download').click()
        saved = Path(download.value.path()).read_bytes(); settle()
        (out / 'fixtures' / 'Pepper.pet').write_bytes(saved); paths['Pepper.pet'] = out / 'fixtures' / 'Pepper.pet'
        assert download.value.suggested_filename == 'Pepper.pet' and struct.unpack_from('<I', saved, 0x318)[0] == 0x0acb0003, download.value.suggested_filename
        assert 'saved to your downloads' in status(), status()
        before = {'roster': native(page, ROSTER), 'stored': stored()}
        question = panel.locator('[data-local-files-confirm]')
        button('Delete').click(); question.wait_for(state='visible')
        result['deleteQuestion'] = question.inner_text()
        assert 'Delete Pepper for good?' in result['deleteQuestion'] and 'cannot come back' in result['deleteQuestion'] and 'This cannot be undone' in result['deleteQuestion'], result['deleteQuestion']
        assert page.evaluate(GEOMETRY) == sizes['petz'], 'the question lies over the lists: the window keeps its size'
        page.screenshot(path=str(out / f'desktop-{runtime}-delete-question.png'))
        question.get_by_role('button', name='Cancel', exact=True).click(); question.wait_for(state='hidden')
        button('Delete').click(); question.wait_for(state='visible'); page.keyboard.press('Escape'); question.wait_for(state='hidden')
        assert panel.is_visible() and {'roster': native(page, ROSTER), 'stored': stored()} == before, 'Cancel and Escape change nothing'
        button('Delete').click(); question.wait_for(state='visible'); question.get_by_role('button', name='Delete', exact=True).click(); settle()
        ticks(10)
        assert native(page, ROSTER) == ['Biscuit'] and pepper_id not in native(page, SCENE), native(page, ROSTER)
        assert stored() == [('C:\\Petz\\Adopted Petz\\Biscuit.pet', 0x0acb0003)], stored()
        result['deleted'] = status(); assert 'Pepper was deleted' in result['deleted'], result['deleted']
        assert [r['file'] for r in rows()] == ['Biscuit.pet']

        # 4. The Petz II pet again: the game's sex question, Female, OK; the pet is in the Case.
        upload([paths['Legacy.pet']])
        owner_name()
        confirm = dialog(171); result['petz2Question'] = confirm.locator('[data-native-control-id="1131"]').inner_text()
        covered(); page.screenshot(path=str(out / f'desktop-{runtime}-petz2-question.png'))
        confirm.locator('[data-native-control-id="1207"]').click(); confirm.locator('[data-native-control-id="1"]').click(); confirm.wait_for(state='detached', timeout=60000)
        settle(); line = results()['Legacy.pet']; result['petz2Line'] = line
        assert line['code'] == 'pet-imported-now' and 'imported from Petz II' in line['text'], line
        assert sorted(native(page, ROSTER)) == ['Biscuit', 'Legacy'], native(page, ROSTER)
        assert [(r['file'], r['cells'][0], r['cells'][3]) for r in rows()] == [('Biscuit.pet', 'Biscuit the Calico', 'In the Case'), ('Legacy.pet', 'Legacy the Calico', 'In the Case')], rows()

        # 5. Upload is the one way in: a Catz 1.0 cat's INI goes to the Catz 1.0 import with the file chosen (no dialog 168).
        result['toolbar'] = [b.inner_text() for b in panel.locator('[data-local-files-toolbar] button').all()]
        assert result['toolbar'] == ['Upload...', 'Download', 'Rename', 'Delete'], result['toolbar']
        upload([paths['Cleo.cat']])
        owner_name()
        confirm = dialog(171); covered(); page.screenshot(path=str(out / f'desktop-{runtime}-catz-question.png'))
        assert page.locator('[data-native-dialog-id="168"]').count() == 0 and page.locator(OPEN_FILE).count() == 0, 'the file is chosen already'
        confirm.locator('[data-native-control-id="1207"]').click(); confirm.locator('[data-native-control-id="1"]').click(); confirm.wait_for(state='detached', timeout=60000)
        box, text = message_box(); result['catzImported'] = text; assert 'Cleo' in text, text
        box.get_by_role('button', name='OK', exact=True).click(); box.wait_for(state='detached', timeout=60000)
        settle(); line = results()['Cleo.cat']; result['catzLine'] = line
        assert line['code'] == 'pet-imported-now' and 'imported from Catz 1.0' in line['text'], line
        assert sorted(native(page, ROSTER)) == ['Biscuit', 'Cleo', 'Legacy'] and 'Cleo.pet' in [r['file'] for r in rows()], rows()
        # A Dogz 1.0 dog: its folder's three files dropped at once are one import.
        upload(paths['dogz'])
        confirm = dialog(171); confirm.locator('[data-native-control-id="1206"]').click(); confirm.locator('[data-native-control-id="1"]').click(); confirm.wait_for(state='detached', timeout=60000)
        box, text = message_box(); result['dogzImported'] = text; assert 'Rex' in text, text
        box.get_by_role('button', name='OK', exact=True).click(); box.wait_for(state='detached', timeout=60000)
        settle(); lines = results(); result['dogzLines'] = lines
        assert list(lines) == ['dogz.ini'] and lines['dogz.ini']['code'] == 'pet-imported-now' and 'Rex' in lines['dogz.ini']['text'] and 'Dogz 1.0' in lines['dogz.ini']['text'], lines
        assert sorted(native(page, ROSTER)) == ['Biscuit', 'Cleo', 'Legacy', 'Rex'], native(page, ROSTER)

        # 6. The downloaded Petz 5 cat back: imported, waiting for the reload; refusals.
        upload([paths['Pepper.pet']]); settle()
        line = results()['Pepper.pet']; result['petz5Line'] = line
        assert line['code'] == 'pet-imported' and line['ready'] == 'false' and 'joins the game when you reload' in line['text'], line
        waiting = next(r for r in rows() if r['file'] == 'Pepper.pet')
        assert waiting['waiting'] == 'true' and waiting['cells'][0] == 'Pepper the Siamese' and waiting['cells'][3] == 'Imported (after reload)', waiting
        assert panel.locator('[data-local-files-banner]').is_visible(), 'the reload notice'
        choose('Pepper.pet')
        assert button('Delete').is_disabled() and button('Download').is_disabled() and button('Rename').is_disabled()
        page.keyboard.press('Delete'); assert code() == 'pet-waiting', code()
        page.keyboard.press('F2'); assert 'keeps the name inside its file' in status(), status()
        cut = out / 'fixtures' / 'Cut.pet'; cut.write_bytes(saved[:len(saved) // 2])
        upload([cut, paths['Pepper.pet'], paths['saved.lnz'], paths['Stranger.pet'], paths['Nameless.cat']]); settle()
        lines = results(); result['refused'] = {k: v['code'] for k, v in lines.items()}
        assert result['refused'] == {'Cut.pet': 'pet-damaged', 'Pepper.pet': 'pet-exists', 'saved.lnz': 'dogz-companion', 'Stranger.pet': 'pet-unknown', 'Nameless.cat': 'pet-damaged'}, lines
        assert 'Petz 5 pet file that is damaged' in lines['Cut.pet']['text'] and 'Catz 1.0 pet file' in lines['Nameless.cat']['text'] and 'dogz.ini and saved.lnz together' in lines['saved.lnz']['text'], lines
        page.screenshot(path=str(out / f'desktop-{runtime}-refused.png'))
        upload([paths['dogz.ini']]); settle(); alone = results()['dogz.ini']; assert alone['code'] == 'dogz-companion', alone

        # 7. Reload game: the window opens again on Petz; Pepper is in the Case.
        button('Reload game').click()
        yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True); yes.wait_for(state='visible', timeout=60000)
        with page.expect_navigation(timeout=180000):
            yes.click()
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        panel.wait_for(state='visible', timeout=60000); settle()
        page.wait_for_function("()=>!document.querySelector('[data-browser-options=local-files] [data-local-files-list]').textContent.includes('Reading')", timeout=30000)
        assert panel.locator('[data-local-files-folder][aria-selected=true]').get_attribute('data-local-files-folder') == 'petz'
        reloaded = [(r['file'], r['cells'][3], r['waiting']) for r in rows()]; result['afterReload'] = reloaded
        assert reloaded == [('Biscuit.pet', 'In the Case', 'false'), ('Cleo.pet', 'In the Case', 'false'), ('Legacy.pet', 'In the Case', 'false'), ('Pepper.pet', 'In the Case', 'false'), ('Rex.pet', 'In the Case', 'false')], reloaded
        assert sorted(native(page, ROSTER)) == ['Biscuit', 'Cleo', 'Legacy', 'Pepper', 'Rex']
        page.screenshot(path=str(out / f'desktop-{runtime}-after-reload.png'))

        # 8. Phone layout.
        page.set_viewport_size({'width': 390, 'height': 844}); page.wait_for_timeout(800)
        phone = page.evaluate(TARGETS); result['phone'] = {'dialog': phone['dialog']}
        d = phone['dialog']
        assert d['left'] >= 0 and d['right'] <= 390 + 0.5 and d['top'] >= 0 and d['bottom'] <= 844 + 0.5, d
        assert all(b['height'] >= 43.5 for b in phone['buttons']), [b for b in phone['buttons'] if b['height'] < 43.5]
        assert all(r['height'] >= 43.5 for r in phone['rows']), phone['rows']
        heights = {round(r['height']) for r in phone['rows']}; assert len(heights) == 1, heights
        page.screenshot(path=str(out / f'phone-{runtime}-petz.png'))
        phone_sizes = {}
        for key in ('petz', 'skinz', 'songz'):
            folder(key); page.wait_for_timeout(300); phone_sizes[key] = page.evaluate(GEOMETRY)['window']
        assert len({tuple(v) for v in phone_sizes.values()}) == 1, phone_sizes
        folder('petz')
        page.set_viewport_size({'width': 1200, 'height': 900}); page.wait_for_timeout(500)
        close_window()

        # 9. A deployment restricting Import From > Petz II... and Catz 1.0... and the former Delete pet... key.
        server.RequestHandlerClass = handlers[1]
        page.reload(); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        open_window()
        upload([paths['Legacy.pet'], paths['Cleo.cat']]); settle()
        lines = results(); result['restrictedUpload'] = lines
        assert lines['Legacy.pet']['code'] == 'import-not-allowed' and 'Importing Petz II pets is turned off' in lines['Legacy.pet']['text'], lines
        assert lines['Cleo.cat']['code'] == 'import-not-allowed' and 'Importing Catz 1.0 pets is turned off' in lines['Cleo.cat']['text'], lines
        choose('Biscuit.pet'); assert button('Delete').is_disabled()
        page.keyboard.press('Delete'); assert code() == 'pet-delete-not-allowed', code()
        assert native(page, ROSTER).count('Biscuit') == 1
        close_window()

        # 10. Where Local Files cannot be opened, File > Import From is in the File menu again.
        server.RequestHandlerClass = handlers[2]
        page.reload(); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        result['fileMenuWithoutWindow'] = file_menu()
        assert 'Import From' in result['fileMenuWithoutWindow'] and 'Local Files...' not in result['fileMenuWithoutWindow'], result['fileMenuWithoutWindow']
        assert not errors, errors
        return result
    finally:
        server.RequestHandlerClass = handlers[0]
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both')
    parser.add_argument('--out', default='local/local-files-petz/check')
    args = parser.parse_args()
    server, handlers, origin = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    started = time.monotonic()
                    try:
                        found = run(browser, server, handlers, origin, runtime, Path(args.out) / runtime)
                        found['seconds'] = round(time.monotonic() - started)
                        print(json.dumps(found), flush=True)
                    except BaseException as error:
                        error.add_note(f'check_browser_local_files_petz failed on the {runtime} runtime')
                        print(json.dumps({'runtime': runtime, 'status': 'failed', 'error': repr(error)}), flush=True); raise
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
