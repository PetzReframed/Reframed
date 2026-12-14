"""File > Import From > Dogz 1.0... and Catz 1.0... (ImportAnyPetz 4c4ed0 types 0 and 1) through the page.

An isolated browser profile with no pets adds its pet files with Upload... in File >
File Manager (the Petz folder), where these imports are now: each file runs its
game's import with the file already chosen (no dialog 168, no picker). A Catz 1.0
.cat (an INI naming Asiamese.lnz, with saved colours) answers the user name dialog
189 when it comes first, takes Female in dialog 171 and OK; the pet creation 4c5ea0
saves the new Siamese and "Petz Imported" names her. Dogz.exe uploaded together
with its dogz.ini and saved.lnz imports a male Great Dane. Cancel in dialog 171
imports nothing, and a .cat without a pet name is refused by the window's reader
with its sentence (it never reaches the game). Both pets come out of the Case, the
game runs a few hundred updates, Save pets saves them, and after an abrupt
reload both are in the roster again. Runs the main and the worker runtime.
No original Dogz 1.0 or Catz 1.0 file was available: the fixtures follow the
decompiled readers, and the pets are named by the roles catz1 and dogz1
(tests/petz/test-pets.js LEGACY_NAMES). The server is this check's own, on port 8111."""
from tests.petz.native_manual_save import save_petz
import argparse
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.native_application_context import native, wait_native, application_worker
from tests.petz.built_pets import names

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'import-1.0' / 'browser'
PORT = 8111
ROSTER = "R=>{const {world,heap}=R.owners;const s=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));return Array.from({length:world.global66aa04},(_,i)=>{const b=heap.bytes(world.global66aa00,i*0x430,0x430),d=new DataView(b.buffer,b.byteOffset,0x430);return{id:d.getUint16(0,true),name:s(b.subarray(2,258)),breed:s(b.subarray(0x102,0x202)),species:d.getInt32(0x310,true)};});}"
INFOS = "R=>{const {world,heap}=R.owners;return Array.from({length:world.global66aa04},(_,i)=>{const info=heap.readPointer(world.global66aa10,i*16+12),c=heap.bytes(info,0x9c0,8),d=new DataView(c.buffer,c.byteOffset,8);return{female:info.flag5bbb0,colored:c[0],skipped:c[1],eyelid:d.getInt32(4,true)};});}"
CASE_PETS = "R=>{const {world}=R.owners,s=world.global66ab54.execution;return [0,1].map(i=>s[i?'field3da8':'field3d98'].fieldc).filter(p=>p).map(p=>p.execution.field3694&65535);}"
CASE_SLOT = """(R,C,G,i)=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,shell=world.getShlGlobals(),b=heap.bytes(actor,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}"""
STORED = r"""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>({path:f.path,version:new DataView(f.bytes.buffer,f.bytes.byteOffset).getInt32(0x318,true)})).sort((a,b)=>a.path<b.path?-1:1);}finally{store.close();}}"""

def dogz_ini(name):
    """A Dogz 1.0 dog's dogz.ini naming the dog name."""
    return f'[Dogz]\r\nPet Name={name}\r\nage=3\r\nYour Pet=C:\\DOGZ\\DATA\\BIGDOG.LNZ\r\n'


SAVED_LNZ = '[256 Eyelid Color]\r\n20\r\n[256 Ball Color]\r\n' + '\r\n'.join(str(30 if i == 5 else 40 if i == 6 else i) for i in range(67)) + '\r\n'


def cat_file(name):
    """A Catz 1.0 cat's .cat file (an INI naming Asiamese.lnz, with saved colours) naming the cat name."""
    return f'[Catz]\r\npetName={name}\r\nAge1=2\r\nCat1=C:\\CATZ\\PTZFILES\\CAT\\RESOURCE\\ASIAMESE.LNZ\r\nsaved Cat 256 color=' + ' '.join(str(77 if i == 3 else i) for i in range(67)) + '\r\nsaved Cat 256 eyelid color=15\r\n'


BAD_CAT = '[Catz]\r\nAge1=2\r\n'


def fixtures(cat, dog):
    OUT.mkdir(parents=True, exist_ok=True)
    files = {'Dogz.exe': bytes(16), 'dogz.ini': dogz_ini(dog).encode('ascii'), 'saved.lnz': SAVED_LNZ.encode('ascii'), f'{cat}.cat': cat_file(cat).encode('ascii'), 'Bad.cat': BAD_CAT.encode('ascii')}
    for name, data in files.items(): (OUT / name).write_bytes(data)
    return {name: OUT / name for name in files}


def run(browser, origin, runtime):
    cat, dog = names()['catz1'], names()['dogz1']
    paths, cat_name = fixtures(cat, dog), f'{cat}.cat'
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime

        files = page.locator('[data-browser-options=local-files]')

        def idle_files():
            page.wait_for_function("()=>{const d=document.querySelector('[data-browser-options=local-files] [role=dialog]');return !d||d.getAttribute('aria-busy')==='false';}", timeout=240000)

        def open_files():
            if not files.count():
                page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
                page.get_by_role('menuitem', name='File Manager...', exact=True).click(); files.wait_for(state='visible', timeout=30000)
            idle_files()

        def close_files():
            """The window is closed once its import has ended, before the game area or the menus are used."""
            if files.count():
                idle_files(); files.get_by_role('button', name='Close window', exact=True).last.click(); files.wait_for(state='detached', timeout=30000)

        def upload(paths):
            """Upload... in File > File Manager: each pet file goes to its game's import with the file already chosen."""
            open_files(); files.locator('input[type=file]').set_input_files([str(p) for p in paths])

        def line(name):
            idle_files(); return files.locator(f'[data-local-files-results] [data-name="{name}"]').get_attribute('data-code')

        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        def dialog(template):
            box = page.locator(f'[data-native-dialog-id="{template}"]'); box.wait_for(state='visible', timeout=60000); return box

        def button(box, control):
            box.locator(f'[data-native-control-id="{control}"]').click()

        def closed(box):
            box.wait_for(state='detached', timeout=60000)

        def message_box():
            alert = page.locator('dialog[role=alertdialog][open]'); alert.wait_for(state='visible', timeout=120000)
            text = alert.inner_text(); alert.get_by_role('button', name='OK', exact=True).click(); alert.wait_for(state='detached', timeout=60000)
            return text

        def manual(files):
            upload(files)
            page.locator('[data-native-dialog-id="189"],[data-native-dialog-id="171"]').first.wait_for(state='visible', timeout=60000)
            if page.locator('[data-native-dialog-id="189"]').count():
                name = dialog(189); name.locator('[data-native-control-id="1211"]').click(); page.keyboard.press('Control+A'); page.keyboard.type('Robin'); button(name, 1); closed(name)
                out['userNameDialog'] = True
            assert page.locator('[data-native-dialog-id="168"]').count() == 0, 'the file is chosen already: no dialog 168'

        # Catz 1.0...: the .cat, dialog 171 Female and OK, the creation and "Petz Imported".
        manual([paths[cat_name]])
        confirm = dialog(171); out['catzConfirmText'] = confirm.locator('[data-native-control-id="1131"]').inner_text()
        button(confirm, 1207); page.screenshot(path=str(OUT / f'catz-confirm-{runtime}.png')); button(confirm, 1); closed(confirm)
        out['catzImported'] = message_box(); assert cat in out['catzImported'] and 'imported' in out['catzImported'], out
        wait_native(page, "R=>R.owners.world.global66aa04===1", timeout=120)
        # Dogz 1.0...: Dogz.exe with its siblings, dialog 171 Male and OK.
        manual([paths['Dogz.exe'], paths['dogz.ini'], paths['saved.lnz']])
        confirm = dialog(171); out['dogzConfirmText'] = confirm.locator('[data-native-control-id="1131"]').inner_text()
        button(confirm, 1206); page.screenshot(path=str(OUT / f'dogz-confirm-{runtime}.png')); button(confirm, 1); closed(confirm)
        out['dogzImported'] = message_box(); assert dog in out['dogzImported'], out
        wait_native(page, "R=>R.owners.world.global66aa04===2", timeout=120)
        out['roster'] = native(page, ROSTER); out['infos'] = native(page, INFOS)
        assert sorted((r['name'], r['breed'], r['species']) for r in out['roster']) == sorted([(cat, 'Siamese', 0), (dog, 'Great Dane', 1)]), out
        # +9c0 is recaptured from the ballz by +910(1) before the save, so the imported colours are not in it (original behaviour).
        assert sorted((r['name'], i['female']) for r, i in zip(out['roster'], out['infos'])) == sorted([(cat, 1), (dog, 0)]), out
        # Cancel in dialog 171 imports nothing; a .cat without a pet name is refused by the window with its sentence.
        manual([paths[cat_name]]); confirm = dialog(171); button(confirm, 2); closed(confirm)
        assert native(page, "R=>R.owners.world.global66aa04") == 2 and line(cat_name) == 'pet-not-imported'
        upload([paths['Bad.cat']]); idle_files(); out['badFile'] = files.locator('[data-local-files-results] [data-name="Bad.cat"]').inner_text()
        assert line('Bad.cat') == 'pet-damaged' and 'Catz 1.0 pet file' in out['badFile'], out
        assert native(page, "R=>R.owners.world.global66aa04") == 2 and not errors, errors
        # Both pets come out of the Case and the game runs a few hundred updates with them.
        close_files()
        for slot, pet in enumerate(out['roster']):
            where = native(page, CASE_SLOT, slot); page.mouse.move(where['x'], where['y']); page.mouse.down()
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2); page.mouse.up()
            popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
            popup.locator(f'[data-command-id="{pet["id"]}"]').click(); popup.wait_for(state='detached', timeout=60000)
            wait_native(page, "(R,C,G,id)=>(" + CASE_PETS + ")(R).includes(id)", pet['id'], timeout=120)
        out['casePets'] = native(page, CASE_PETS); assert sorted(out['casePets']) == sorted(r['id'] for r in out['roster']), out
        start_tick = tick(); poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", start_tick + 300, timeout=600)
        out['ticks'] = tick() - start_tick; page.screenshot(path=str(OUT / f'playing-{runtime}.png'))
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^(Saved \\d+ pets? in this browser|No pets are ready to save)\\.$/.test(e.textContent))")
        out['savePets'] = page.evaluate("()=>[...document.querySelectorAll('[role=status]')].map(e=>e.textContent).find(t=>/^(Saved|No pets)/.test(t))")
        out['stored'] = native(page, STORED)
        assert [(s['path'], s['version']) for s in out['stored']] == [(f'C:\\Petz\\Adopted Petz\\{n}.pet', 0x0acb0003) for n in sorted([cat, dog])], out
        page.close(); page, errors, poll, tick = start(context, origin, runtime)  # abrupt reload
        out['reloadedRoster'] = sorted(r['name'] for r in native(page, ROSTER)); assert out['reloadedRoster'] == sorted([cat, dog]), out
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        print(json.dumps(out), flush=True)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', PORT), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]): run(browser, f'http://127.0.0.1:{PORT}', runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
