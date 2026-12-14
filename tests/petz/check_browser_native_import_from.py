"""File > Import From > Petz 3... and Petz II... (ImportAnyPetz 4c4ed0) through the page.

An isolated browser profile with no pets adds its pet files with Upload... in File >
File Manager (the Petz folder), where these imports are now: each file runs its
game's import with the file already chosen, so dialog 168 and the file picker are
not shown. A Petz 4 female cat (0xacb0002, the Petz 3 format) goes to the Petz 3
import: the test doe (a Bunny), built for the run through the port's adoption with
the pigs and bunnies switch off and written in Petz 4's form by the port's Petz 4
writer (tests/petz/build-test-pets.mjs, petz4), under --out. The user name
dialog 189 comes first and is answered by keyboard (a fresh profile's owner is
"unknown"), then Cancel in dialog 192 imports nothing. A synthetic Petz II (0x4d3)
Calico named by the role petzII (tests/petz/test-pets.js LEGACY_NAMES) goes to the Petz II import: dialog 171 takes Female, the rescan converts
her and the Case popup lists her. The Petz 4 cat again: dialog 192 names her and
OK copies her into Adopted Petz; the arm's rescan (41c510) publishes and saves her. Both pets
are in the roster, stored in browser storage as Petz 5 files, survive Save pets
and an abrupt reload and are in the roster again. The page runs in its default worker runtime; --runtime
main pins the main thread. The server is this check's own, on a free port."""
from tests.petz.native_manual_save import save_petz
import argparse
import json
import struct
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.native_application_context import native, wait_native, application_worker
from tests.petz.built_pets import build_pets, names

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'import-from' / 'browser'
# The Petz 4 bunny: the test doe with the pigs and bunnies switch off (her file names Petz 4's \Resource\Catz\Bunny.cat),
# in Petz 4's form.
PETZ4_BUNNY = {'role': 'doe', 'pigsBunnies': False, 'petz4': True}
ROSTER = "R=>{const {world,heap}=R.owners;return Array.from({length:world.global66aa04},(_,i)=>{const b=heap.bytes(world.global66aa00,i*0x430+2,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});}"
STORED = r"""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>({path:f.path,version:new DataView(f.bytes.buffer,f.bytes.byteOffset).getInt32(0x318,true)})).sort((a,b)=>a.path<b.path?-1:1);}finally{store.close();}}"""
CASE_SLOT = """R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,shell=world.getShlGlobals(),b=heap.bytes(actor,0x3c74,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}"""


def petz2(name, pet_id=3010):
    """A synthetic Petz II (0x4d3) Calico named name (a role's of LEGACY_NAMES), as the native Petz II conversion tests
    build it."""
    b = bytearray(0x84e4)
    struct.pack_into('<h', b, 0, pet_id); b[2:2 + len(name)] = name.encode(); b[0x102:0x108] = b'Calico'
    struct.pack_into('<i', b, 0x318, 0x4d3); struct.pack_into('<i', b, 0x324, 12); struct.pack_into('<i', b, 0x344, 90)
    for o in (0x7c98, 0x7c9c, 0x7ca0, 0x7ca4, 0x7ca8, 0x7cac, 0x7cd0, 0x7cd4, 0x7cd8): struct.pack_into('<i', b, 0x320 + o, 50)
    struct.pack_into('<H', b, 0x31e, sum(b[0x320:]) & 0xffff); struct.pack_into('<H', b, 0x31c, sum(b[:0x320]) & 0xffff)
    return bytes(b)


def run(browser, origin, runtime, out_dir, bunny):
    """bunny: the built Petz 4 cat's row (build_pets)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    petz4_cat, petz2_name = bunny['file'], names()['petzII']
    legacy = out_dir / f'{petz2_name}.pet'; legacy.write_bytes(petz2(petz2_name))
    both = sorted([bunny['name'], petz2_name])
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

        # The Petz 4 cat (the Petz 3 import): without an owner name (empty or "unknown") dialog 189 comes first (typed,
        # OK); Cancel in dialog 192 imports nothing. (A pet in the scene, such as the Adoption Center's sample pet,
        # would stop at "Put Petz Away"; the Family Room of a profile without pets has none.)
        upload([petz4_cat])
        page.locator('[data-native-dialog-id="189"],[data-native-dialog-id="192"]').first.wait_for(state='visible', timeout=60000)
        out['owner'] = native(page, "R=>{const s=R.owners.world.getShlGlobals(),b=R.owners.heap.bytes(s,0x240,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}")
        if page.locator('[data-native-dialog-id="189"]').count():
            name = dialog(189); out['userNameDefault'] = name.locator('[data-native-control-id="1211"]').input_value(); name.locator('[data-native-control-id="1211"]').click(); page.keyboard.press('Control+A'); page.keyboard.type('Robin'); button(name, 1); closed(name)
            out['userNameDialog'] = True
        confirm = dialog(192); assert page.locator('[data-native-dialog-id="168"]').count() == 0, 'the file is chosen already: no dialog 168'
        page.screenshot(path=str(out_dir / f'petz3-cancel-{runtime}.png')); button(confirm, 2); closed(confirm)
        assert native(page, ROSTER) == [] and line(petz4_cat.name) == 'pet-not-imported', 'Cancel imports nothing'
        def case_rows():
            close_files()
            slot = native(page, CASE_SLOT); page.mouse.move(slot['x'], slot['y']); page.mouse.down()
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2); page.mouse.up()
            popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
            rows = sorted(e.inner_text() for e in popup.locator('[data-command-id]').all())
            page.screenshot(path=str(out_dir / f'case-{runtime}.png')); page.keyboard.press('Escape'); popup.wait_for(state='detached', timeout=60000)
            return rows
        # Petz II...: dialog 171 takes Female (0x4b7); the converted pet is listed in the Case popup.
        upload([legacy])
        confirm = dialog(171); out['petz2Text'] = confirm.locator('[data-native-control-id="1131"]').inner_text()
        button(confirm, 1207); page.screenshot(path=str(out_dir / f'petz2-confirm-{runtime}.png')); button(confirm, 1); closed(confirm)
        wait_native(page, "R=>R.owners.world.global66aa04===1", timeout=240)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        out['case'] = case_rows(); assert out['case'] == [f'{petz2_name} the Calico'], out
        # Petz 3...: the Petz 4 cat (a Bunny). Her Case icon (a special breed's bitmap 0x41a from its own
        # module) is not loadable by the browser bitmap platform, so the Case popup is not opened with her
        # in the roster (a separate port limitation, reported with this check).
        upload([petz4_cat])
        confirm = dialog(192); out['petz3Text'] = confirm.locator('[data-native-control-id="1131"]').inner_text()
        page.screenshot(path=str(out_dir / f'petz3-confirm-{runtime}.png')); button(confirm, 1); closed(confirm)
        wait_native(page, "R=>R.owners.world.global66aa04===2", timeout=240)
        out['roster'] = native(page, ROSTER); assert sorted(out['roster']) == both, out
        assert line(petz4_cat.name) == 'pet-imported-now'
        out['female'] = native(page, "R=>{const {world,heap}=R.owners;return Array.from({length:world.global66aa04},(_,i)=>heap.readPointer(world.global66aa10,i*16+12).flag5bbb0);}")
        assert out['female'] == [1, 1], out
        out['stored'] = native(page, STORED)
        assert [(s['path'], s['version']) for s in out['stored']] == [(f'C:\\Petz\\Adopted Petz\\{n}.pet', 0x0acb0003) for n in both], out
        close_files(); save_petz(page)
        # Save pets saves the pets out in the world; these two are in the Case, already saved by the rescan's SaveAll.
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^(Saved \\d+ pets? in this browser|No pets are ready to save)\\.$/.test(e.textContent))")
        out['savePets'] = page.evaluate("()=>[...document.querySelectorAll('[role=status]')].map(e=>e.textContent).find(t=>/^(Saved|No pets)/.test(t))")
        assert not errors, errors
        page.close(); page, errors, poll, tick = start(context, origin, runtime)  # abrupt reload
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        out['reloadedRoster'] = sorted(native(page, ROSTER)); assert out['reloadedRoster'] == both, out
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        print(json.dumps(out), flush=True)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, default=OUT, help='screenshots, the Petz II file and the built Petz 4 cat (pets/)')
    args = parser.parse_args()
    bunny = build_pets(args.out / 'pets', PETZ4_BUNNY)[0]
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out, bunny)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
