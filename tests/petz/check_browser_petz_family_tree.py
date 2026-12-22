"""Petz Profile Family Tree window (413dc0, WndProc 4137b0) opened by real input.

An isolated browser profile imports the male cat, built through the port's adoption
(tests/petz/built_pets.py), and the native-generated family save (the built female cat
with her dependent kittens of the male cat, made by tests/petz/check_browser_native_family.py
--export-family, in local/browser-family-input/native-family.pet) under the female cat's name. The
male cat is taken out of the Case and his species icon opens the Petz Profile;
Pick A Pet chooses the first kitten. Family Tree's popup 413000 now lists
"2 Generations"; choosing it opens the "Family Tree" window above the profile:
the kitten, her mother (above) and her father (below), both found in the roster.
A real press on the vertical scroll bar's arrow scrolls by 3 pixels (WM_VSCROLL
SB_LINEUP from a tree opened scrolled 3 or more, else SB_LINEDOWN),
Family Tree again brings the open window forward instead of the popup, the close
button hides the window and ends its loop (659544 = 0, "Family Tree Position"
saved). A second opening is closed by the profile's Cancel (DestroyWindow).
The page runs in its default worker runtime; --runtime main pins the main thread."""
import argparse
import hashlib
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, press
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet, CAT_ID
from tests.petz.built_pets import names, pet_files, newborn_names
from tests.petz.check_browser_native_family import family_input

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'petz-family-tree'
FAMILY = ROOT / 'local' / 'browser-family-input' / 'native-family.pet'
DIALOG = '[data-native-dialog-id="183"]'
CONTROL = lambda id: f'{DIALOG} [data-native-control-id="{id}"]'
TREE = '[data-native-window-class="Petz 5 Shell Window Class by PF.Magictree"]'
STORED_NAMES = r"""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}"""
STATE = r"""R=>{const w=R.owners.world,h=R.owners.heap,d=h.bytes(w.getNativeApplicationGlobals(),0x14,16),v=new DataView(d.buffer,d.byteOffset,16);
 return{open:w.global659544!==null&&w.global659544!==0,loop:Boolean(w.nativeFamilyTreeLoop),generations:w.global658ae0,cell:w.global658adc,width:w.global658e04,height:w.global658f14,h:w.global6590e0,v:w.global659214,pet:w.global658f2c,
  position:[0,4,8,12].map(o=>v.getInt32(o,true))};}"""


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    # The father of the family's kittens is the built male cat (prepare_native_family_browser.test.mjs builds the
    # same pair); the first kitten has the first of newborn_names(), which the family check typed.
    male_path = pet_files('maleCat')['maleCat']; kitten_name = newborn_names()[0]
    male = male_path.read_bytes(); family = family_input('native-family.pet').read_bytes()
    originals = {'male': hashlib.sha256(male).hexdigest(), 'family': hashlib.sha256(family).hexdigest()}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        for name, data in ((male_path.name, male), (names()['femaleCat'] + '.pet', family)):
            page.locator('input[type=file]').set_input_files({'name': name, 'mimeType': 'application/octet-stream', 'buffer': data})
            for _ in range(120):
                if name in page.evaluate(STORED_NAMES): break
                page.wait_for_timeout(250)
        assert page.evaluate(STORED_NAMES) == sorted([male_path.name, names()['femaleCat'] + '.pet']), page.evaluate(STORED_NAMES)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        out['roster'] = native(page, "R=>{const {world,heap}=R.owners;return Array.from({length:world.global66aa04},(_,i)=>{const b=heap.bytes(world.global66aa00,i*0x430,0x102),info=heap.readPointer(world.global66aa10,i*16+12);return{id:b[0]|b[1]<<8,name:String.fromCharCode(...b.subarray(2,b.indexOf(0,2))),generations:info.field5bbb4.field2c};});}")
        print(json.dumps({'stage': 'roster', 'roster': out['roster']}), flush=True)
        kitten = next(r for r in out['roster'] if r['name'] == kitten_name)
        assert kitten['generations'] == 2, out['roster']

        # The game may start in the Nursery (the mother's dependent kittens); the Case is used in the Family Room.
        # Port note: Go To from that Nursery currently fails in native-alpo-physics-area (runtime memory pointer
        # check), so the page is reloaded until a session starts in the Family Room.
        out['starts'] = []
        for _ in range(6):
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 200)
            out['starts'].append(native(page, AREA))
            if out['starts'][-1] == 'Family Room': break
            page.close(); page, errors, poll, tick = start(context, origin, runtime)
        assert out['starts'][-1] == 'Family Room', out['starts']
        admit_native_case_pet(page, poll)
        if page.locator('[data-native-popup="true"]').count():
            page.mouse.click(1190, 890); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        slots = native(page, "R=>{const s=R.owners.world.global66ab54.execution;return [s.field3d98.fieldc?.execution?.field3694??null,s.field3da8.fieldc?.execution?.field3694??null];}")
        print(json.dumps({'stage': 'case', 'starts': out['starts'], 'slots': slots}), flush=True)
        cat_id = native(page, CAT_ID, names()['maleCat']); assert cat_id in slots, slots
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 100)

        def open_profile():
            press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * slots.index(cat_id))
            page.locator(DIALOG).wait_for(state='visible', timeout=60000)
            page.locator(CONTROL(1186)).click()
            popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
            popup.locator('[data-command-id]', has_text=f'{kitten_name} the').click(); popup.wait_for(state='detached', timeout=60000)
            assert page.locator(CONTROL(1183)).inner_text().startswith(f'{kitten_name} the '), page.locator(CONTROL(1183)).inner_text()

        def open_tree():
            page.locator(CONTROL(1187)).click()
            menu = page.locator('[data-native-track-popup="true"]'); menu.wait_for(state='visible', timeout=60000)
            rows = [(e.inner_text(), e.is_disabled()) for e in menu.locator('button').all()]
            assert rows == [('2 Generations', False)], rows
            menu.locator('button', has_text='2 Generations').click(); menu.wait_for(state='detached', timeout=60000)
            page.locator(TREE).last.wait_for(state='visible', timeout=60000)
            poll("()=>true"); page.wait_for_timeout(500)
            return rows

        open_profile()
        out['menu'] = open_tree()
        out['opened'] = native(page, STATE)
        tree = page.locator(TREE)
        out['window'] = {'label': tree.get_attribute('aria-label'), 'box': tree.bounding_box()}
        shot = OUT / f'family-tree-{runtime}.png'; page.screenshot(path=str(shot)); out['screenshot'] = str(shot)
        print(json.dumps({'stage': 'opened', **out}), flush=True)
        o = out['opened']
        assert o['open'] and o['loop'] and o['generations'] == 2 and o['width'] == 2 * 0xd1 - 0x15, o
        assert o['height'] == 2 * o['cell'] * 2 + 32 and o['h'] == 0, o
        assert out['window']['label'] == 'Family Tree', out['window']
        assert tree.locator('.nd-caption').is_visible() and tree.get_by_text('2 Generations', exact=True).is_visible()
        # SB_LINEUP and SB_LINEDOWN move 3 pixels when the tree is taller than the client.
        # A smaller window opens in the overview. The arrow is pressed with the real pointer: the bar's
        # press gesture takes only the primary pointer, which a dispatched pointerdown is not (isPrimary false), so a
        # dispatched press never reached the window procedure.
        actual = tree.get_by_role('button', name='Actual Size')
        if actual.is_visible():
            actual.click()
        before = o['v']
        code, step = ('0', -3) if before >= 3 else ('1', 3)
        arrow = tree.locator(f'[data-native-scrollbar="vertical"] [data-native-scroll-code="{code}"]')
        if not arrow.is_disabled():
            arrow.click()
            page.wait_for_timeout(300); out['scrolled'] = native(page, STATE)
            assert out['scrolled']['v'] == before + step, (before, step, out['scrolled'])
        else: out['scrolled'] = 'tree fits the client'
        # Family Tree again: the open window comes forward (ShowWindow, SetForegroundWindow) and no popup opens.
        # The window covers the profile's buttons (as on Windows), so the button gets the click event directly.
        page.locator(CONTROL(1187)).dispatch_event('click'); page.wait_for_timeout(500)
        assert page.locator('[data-native-track-popup="true"]').count() == 0 and tree.is_visible()
        # The close button: WM_SYSCOMMAND SC_CLOSE -> WM_CLOSE hides the window and posts WM_QUIT.
        tree.locator('button[aria-label="Close"]').click()
        poll("()=>!document.querySelector('[data-native-window-class=\"Petz 5 Shell Window Class by PF.Magictree\"]')?.checkVisibility?.()")
        out['closed'] = native(page, STATE)
        assert not out['closed']['open'] and not out['closed']['loop'], out['closed']
        assert page.locator(DIALOG).is_visible() and not errors, errors
        # A second opening, then the profile's Cancel destroys the window (DestroyWindow 659544, WM_DESTROY).
        out['menuAgain'] = open_tree()
        assert native(page, STATE)['open']
        page.locator(CONTROL(2)).dispatch_event('click'); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        out['cancelled'] = native(page, STATE)
        out['windows'] = page.locator(TREE).count()
        assert not out['cancelled']['open'] and not out['cancelled']['loop'], out['cancelled']
        assert out['windows'] == 1, out['windows']  # the window hidden by WM_CLOSE stays; the destroyed one is gone
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        assert hashlib.sha256(male_path.read_bytes()).hexdigest() == originals['male']
        assert hashlib.sha256(FAMILY.read_bytes()).hexdigest() == originals['family']
        print(json.dumps({'stage': 'family-tree-accepted', 'result': out}), flush=True)
        (OUT / f'browser-{runtime}.json').write_text(json.dumps(out, indent=2), encoding='utf-8')
        return out
    except Exception:
        try:
            page.screenshot(path=str(OUT / f'failure-{runtime}.png'))
            print(json.dumps({'stage': 'family-tree-failure', 'errors': errors, 'state': page.evaluate("()=>entryModule.applicationSession.snapshot().error?.message??null"),
                              'tree': native(page, STATE), 'windows': page.evaluate("()=>[...document.querySelectorAll('[data-native-window-class]')].map(e=>[e.dataset.nativeWindowClass,e.getAttribute('style')])")}), flush=True)
        except Exception as error:
            print('Failure diagnostics: ' + str(error), flush=True)
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
