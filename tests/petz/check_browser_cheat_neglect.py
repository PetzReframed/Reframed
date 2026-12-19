"""Cheat Options, Pet Manager's Reset Neglect and deleting a pet in File Manager.

Its own server on a free port with PETZ_SKIP_PREGAME (a fresh profile starts in the
Adoption Center). Three cats are made here through the public UI (the rehoming check's
adoption helper); Adopt Now puts the earlier ones away, so the third is out.
- The first cat is given back with the Petz Profile's Return (opened from the third cat's
  Case icon, Pick A Pet, Return, both questions Yes): its file is in Returned Petz.
- The second cat is returned at the Adoption Center's Rehome a Pet (its file is deleted).
- Neglect... on the third cat (out) first opens its confirmation, which names the pet; Escape,
  No and the close button change nothing; Cheat Options has no Delete pet... any more. File >
  File Manager' Petz folder deletes the cat (the removal that button had): it is gone from the
  room, the Case's slots, the roster and the browser's saved pets.
- Pets that left lists only the first cat, as returned: not the deleted or the rehomed one.
  Restore brings it back into the Case with its neglect reset; it then leaves the list,
  comes out through the Case's pet list and stays.
- Neglect... and Yes on it while it is out: the panel steps aside, the game's Runaway Petz
  dialog (180) appears and "I understand" closes it; the cat leaves the roster, its file is
  in RunAway Petz and the list shows it as ran away. Restore brings it back again (neglect 0,
  care times now, no runaway date); it comes out of the Case and stays.
- Set need raises its neglect to one below its limit; Reset neglect puts it back to 0.
- After a reload the roster and the saved files are still exactly that one cat.
Screenshots (the panel, the confirmation, the list of pets that left and the runaway dialog
at 1200x900; the panel and confirmation at 390x844) go to local/cheat-neglect/.
--runtime main|worker (default: both)."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_options import menu, open_pet_manager, start as start_anywhere, tool_ready
from tests.petz.check_browser_rehoming import start, adopt, to_adoption_center, open_rehome, ROSTER, FILES
from tests.petz.built_pets import names
from tests.petz.check_browser_native_goto import AREA, travel, press as press_native

OUT = Path('local/cheat-neglect')
PANEL = '[data-browser-options="cheat"]'
CONFIRM = 'dialog[data-cheat-confirm]'
PROFILE = '[data-native-dialog-id="183"]'
PET = """async(R,C,G,name)=>{const [{nativeLoadInfoRows},{nativePetzInfoTraits}]=await Promise.all([import('/petz/native-breed-load-info.js'),import('/petz/native-petz-info-storage.js')]);const w=R.owners.world,h=R.owners.heap,rows=nativeLoadInfoRows(w.global66aa00);
 for(let i=0;i<w.global66aa04;i++){const b=rows[i].field2;if(String.fromCharCode(...b.subarray(0,b.indexOf(0)))!==name)continue;const info=h.readPointer(w.global66aa10,i*16+12);
  return{id:rows[i].field0&65535,neglect:nativePetzInfoTraits(info.field9b0.field0)[7].field4,limit:info.field28,care:[info.field30,info.field34,info.field38,info.field3c],stamp:[...h.bytes(info,0x5bc70,16)],now:Math.floor(Date.now()/1000)};}
 return null;}"""
WHERE = """R=>{const w=R.owners.world,h=R.owners.heap,s=w.global66ab54.execution,scene=[];for(let i=0;i<(w.global66a860|0);i++){const p=h.readPointer(w.global66a85c,i*4);if(p)scene.push(p.execution.field3694&65535);}
 return{scene,slots:[s.field3d98.fieldc,s.field3da8.fieldc].map(p=>p?p.execution.field3694&65535:null)};}"""


def serve():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 20})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}'


def files(page):
    return sorted(f['path'] for f in page.evaluate(FILES))


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime}
    # The names of the three cats the check adopts, by role (tests/petz/test-pets.js ADOPTION_NAMES).
    first, second, third = (names()[role] for role in ('adopted', 'secondAdopted', 'thirdAdopted'))
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.location.get('url', '').endswith('/favicon.ico') else None)
        assert ('worker' if application_worker(page) else 'main') == runtime
        for breed, name in (('Calico', first), ('Siamese', second), ('Calico', third)):
            if name != first: to_adoption_center(page, poll, tick)
            adopt(page, poll, tick, breed, name, 'Owner Alpha')
        first_state, _, third_state = (native(page, PET, n) for n in (first, second, third))
        assert native(page, ROSTER) == [first, second, third] and third_state['id'] in native(page, WHERE)['scene']
        panel = page.locator(PANEL)

        def settled():
            poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
            alert = panel.locator('[role=alert]').inner_text()
            assert alert == '', alert

        def open_panel():
            menu(page, '^Cheat Options'); panel.wait_for(state='visible', timeout=60000); settled()

        def close_panel():
            panel.get_by_role('button', name='Close window', exact=True).last.click(); panel.wait_for(state='detached')

        def texts(label):
            return panel.get_by_label(label, exact=True).evaluate("e=>[...e.options].map(o=>o.textContent)")

        def choose(label, text):
            select = panel.get_by_label(label, exact=True)
            value = next(o['value'] for o in select.evaluate("e=>[...e.options].map(o=>({value:o.value,text:o.textContent}))") if o['text'] == text)
            select.select_option(value)

        def press(name):
            button = panel.get_by_role('button', name=name, exact=True)
            assert button.is_enabled(), name
            button.click()

        def ask(name, pet):
            press(name)
            box = page.locator(CONFIRM); box.wait_for(state='visible')
            text = box.inner_text()
            assert pet in text and 'cannot be undone' in text, text
            assert page.evaluate("()=>document.activeElement?.textContent") == 'No', 'No has the focus'
            return box

        def ticks(n):
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)

        def take_out(pet):
            if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            admit_native_case_pet(page, poll, pet['id']); ticks(40)
            assert pet['id'] in native(page, WHERE)['scene'], 'it came out of the Case and stayed'

        # The first cat goes back through the Petz Profile's Return (opened from the third cat's Case icon).
        slot = native(page, WHERE)['slots'].index(third_state['id'])
        press_native(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * slot)
        profile = page.locator(PROFILE); profile.wait_for(state='visible', timeout=60000)
        profile.locator('[data-native-control-id="1186"]').click()
        popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        popup.locator('[data-command-id]', has_text=f'{first} the ').click(); popup.wait_for(state='detached', timeout=60000)
        profile.locator('[data-native-control-id="1268"]').click()
        for template in ('161', '162'):
            question = page.locator(f'[data-native-dialog-id="{template}"]'); question.wait_for(state='visible', timeout=60000)
            question.locator('[data-native-control-id="1"]').click(); question.wait_for(state='detached', timeout=60000)
        profile.wait_for(state='detached', timeout=60000); ticks(20)
        assert native(page, ROSTER) == [second, third] and f'C:\\Petz\\Returned Petz\\{first}.pet' in files(page), files(page)
        # The second cat is returned at the Adoption Center's Rehome a Pet: its file is deleted.
        to_adoption_center(page, poll, tick)
        open_rehome(page, poll, tick)
        page.locator(f'[data-rehoming=rehome] [role=option]:has-text("{second}")').click()
        page.get_by_role('button', name='Return Pet...').click()
        page.locator('[data-rehoming=confirm-return] [role=dialog]').wait_for()
        page.get_by_role('button', name=f'Yes, return {second}').click()
        page.locator('[data-rehoming=done] [role=dialog]').wait_for(timeout=60000); page.get_by_role('button', name='OK').click()
        assert native(page, ROSTER) == [third] and not any(second.lower() in f.lower() for f in files(page)), files(page)

        open_panel()
        assert texts('Pet') == ['Choose A Pet', third], texts('Pet')
        assert texts('Pet That Left') == [f'{first} (Returned)'], texts('Pet That Left')
        assert panel.get_by_role('button', name='Delete pet...').count() == 0 and panel.get_by_role('button', name='Neglect...').is_disabled()
        choose('Pet', third)
        page.screenshot(path=str(OUT / f'desktop-{runtime}-panel.png'))
        before = {'roster': native(page, ROSTER), 'files': files(page)}
        box = ask('Neglect...', third); page.screenshot(path=str(OUT / f'desktop-{runtime}-confirm.png'))
        page.keyboard.press('Escape'); box.wait_for(state='detached'); assert panel.is_visible(), 'Escape answers the box, not the panel'
        box = ask('Neglect...', third); box.get_by_role('button', name='No').click(); box.wait_for(state='detached')
        box = ask('Neglect...', third); box.locator('.nd-close').click(); box.wait_for(state='detached')
        settled()
        assert {'roster': native(page, ROSTER), 'files': files(page)} == before, 'cancelling changes nothing'
        close_panel()

        # Delete the cat that is out, in File > File Manager' Petz folder (its question, then Delete).
        local = page.locator('[data-browser-options=local-files]')
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click(); page.get_by_role('menuitem', name='File Manager...', exact=True).click()
        local.wait_for(state='visible', timeout=30000); page.wait_for_function("()=>document.querySelector('[data-browser-options=local-files] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        local.locator(f'[data-local-files-row="{third}.pet"]').click(); local.get_by_role('button', name='Delete', exact=True).click()
        question = local.locator('[data-local-files-confirm]'); question.wait_for(state='visible')
        assert f'Delete {third} for good?' in question.inner_text(), question.inner_text()
        question.get_by_role('button', name='Delete', exact=True).click()
        page.wait_for_function("file=>document.querySelector('[data-browser-options=local-files] [role=dialog]')?.getAttribute('aria-busy')==='false'&&!document.querySelector('[data-browser-options=local-files] [data-local-files-row=\"'+file+'\"]')", arg=f'{third}.pet', timeout=120000)
        deleted = local.locator('[data-local-files-status]').inner_text(); local.get_by_role('button', name='Close window', exact=True).last.click(); local.wait_for(state='detached')
        where = native(page, WHERE)
        assert native(page, ROSTER) == [] and third_state['id'] not in where['scene'] and third_state['id'] not in where['slots'], where
        assert files(page) == [f'C:\\Petz\\Returned Petz\\{first}.pet'], files(page)
        open_panel()
        assert texts('Pet') == ['No Pets Available'] and texts('Pet That Left') == [f'{first} (Returned)'], 'neither the deleted nor the rehomed cat is offered'
        result['deleted'] = {'slots': where['slots'], 'files': files(page), 'message': deleted}
        page.screenshot(path=str(OUT / f'desktop-{runtime}-left-returned.png'))

        # Both entry points move the file and restore the pet to the Case.
        if runtime == 'worker':
            close_panel()
            page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
            page.get_by_role('menuitem', name='File Manager...', exact=True).click()
            local.locator('[data-local-files-folder=returned]').click()
            saved = local.locator(f'[data-local-files-row="{first}.pet"]')
            saved.click()
            local.get_by_role('button', name='Move to Petz', exact=True).click()
            saved.wait_for(state='detached', timeout=60000)
            local.locator('[data-local-files-folder=petz]').click()
            saved.wait_for(state='visible')
            local.get_by_role('button', name='Close window', exact=True).last.click()
            local.wait_for(state='detached')
            open_panel()
        else:
            press('Restore'); settled()
        back = native(page, PET, first)
        assert native(page, ROSTER) == [first] and files(page) == [f'C:\\Petz\\Adopted Petz\\{first}.pet'], files(page)
        assert back['neglect'] == 0 and all(abs(c - back['now']) <= 5 for c in back['care']) and back['stamp'] == [0] * 16 and back['limit'] == first_state['limit'], (back, first_state)
        assert texts('Pet That Left') == ['No Pet Has Run Away Or Been Returned'] and panel.get_by_label('Pet That Left', exact=True).is_disabled()
        result['restoredReturned'] = back
        close_panel(); take_out(back)

        # Neglect it while it is out: put away, then the game's runaway check.
        open_panel(); choose('Pet', first)
        ask('Neglect...', first).get_by_role('button', name='Yes').click()
        runaway = page.locator('[role=dialog][data-native-dialog-id="180"]'); runaway.wait_for(state='visible', timeout=60000)
        assert panel.evaluate("e=>getComputedStyle(e).visibility") == 'hidden', 'the panel steps aside for the dialog'
        page.screenshot(path=str(OUT / f'desktop-{runtime}-runaway-dialog.png'))
        result['runawayDialog'] = runaway.inner_text()
        runaway.locator('[data-native-control-id="1"]').click(); settled()
        assert native(page, ROSTER) == [] and back['id'] not in native(page, WHERE)['scene']
        assert files(page) == [f'C:\\Petz\\RunAway Petz\\{first}.pet'], files(page)
        assert texts('Pet That Left') == [f'{first} (Ran Away)']
        page.screenshot(path=str(OUT / f'desktop-{runtime}-left-ran-away.png'))
        result['neglected'] = {'files': files(page), 'message': panel.locator('[role=status]').first.inner_text()}

        # Restore again: back in the Case, neglect reset; it then comes out of the Case and stays.
        press('Restore'); settled()
        back = native(page, PET, first)
        assert native(page, ROSTER) == [first] and files(page) == [f'C:\\Petz\\Adopted Petz\\{first}.pet'], files(page)
        assert back['neglect'] == 0 and all(abs(c - back['now']) <= 5 for c in back['care']) and back['stamp'] == [0] * 16, back
        result['restoredRunaway'] = back
        close_panel(); take_out(back)

        # Pet Manager resets neglect after Set Need raises it to one below the limit.
        manager = open_pet_manager(page)
        manager.get_by_label('Pet', exact=True).select_option(label=first)
        manager.get_by_label('Need', exact=True).select_option('7')
        manager.get_by_label('Need Value (0\u2013100)', exact=True).fill(str(back['limit'] - 1))
        manager.get_by_role('button', name='Set Need', exact=True).click()
        tool_ready(manager)
        near = native(page, PET, first); assert near['neglect'] == back['limit'] - 1, near
        reset_button = manager.get_by_role('button', name='Reset Neglect', exact=True)
        reset_button.click()
        tool_ready(manager)
        reset = native(page, PET, first); assert reset['neglect'] == 0 and all(abs(c - reset['now']) <= 5 for c in reset['care']), reset
        assert page.locator(CONFIRM).count() == 0, 'Reset neglect asks nothing'
        result['reset'] = {'near': near['neglect'], 'after': reset['neglect']}

        # Phone layout (390x844): the panel's buttons and the confirmation keep 44-pixel targets inside the screen.
        page.set_viewport_size({'width': 390, 'height': 844}); page.wait_for_timeout(500)
        reset_button.scroll_into_view_if_needed()
        sizes = {'Reset Neglect': reset_button.bounding_box()}
        manager.get_by_role('button', name='Close window', exact=True).click()
        manager.wait_for(state='detached')
        open_panel(); choose('Pet', first)
        panel.get_by_role('button', name='Neglect...').scroll_into_view_if_needed()
        page.screenshot(path=str(OUT / f'phone-{runtime}-panel.png'))
        sizes.update({name: panel.get_by_role('button', name=name, exact=True).bounding_box() for name in ['Neglect...', 'Restore']})
        assert all(b['height'] >= 43.5 and b['x'] >= 0 and b['x'] + b['width'] <= 390 for b in sizes.values()), sizes
        box = ask('Neglect...', first); page.screenshot(path=str(OUT / f'phone-{runtime}-confirm.png'))
        frame = box.bounding_box(); buttons = {n: box.get_by_role('button', name=n).bounding_box() for n in ['Yes', 'No']}
        assert frame['x'] >= 0 and frame['x'] + frame['width'] <= 390 and frame['y'] >= 0 and frame['y'] + frame['height'] <= 844, frame
        assert all(b['height'] >= 43.5 and b['width'] >= 43.5 for b in buttons.values()), buttons
        box.get_by_role('button', name='No').click(); box.wait_for(state='detached')
        result['phone'] = {'panel': sizes, 'confirm': frame, 'buttons': buttons}
        page.set_viewport_size({'width': 1200, 'height': 900}); close_panel()
        assert native(page, ROSTER) == [first]

        # A reload keeps exactly that cat.
        page.close(); errors.clear()
        page, errors, poll, tick = start_anywhere(context, origin, runtime)  # the game resumes where it was, not in the Adoption Center
        assert native(page, ROSTER) == [first] and files(page) == [f'C:\\Petz\\Adopted Petz\\{first}.pet'], (native(page, ROSTER), files(page))
        assert native(page, PET, first)['neglect'] < back['limit']
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        assert not errors, errors
        result['reload'] = {'roster': native(page, ROSTER), 'files': files(page)}
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both'); args = parser.parse_args()
    server, origin = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    try: print(json.dumps(run(browser, origin, runtime)), flush=True)
                    except BaseException as error:  # the failure's own text does not say which runtime failed: a line here and a note under its traceback
                        error.add_note(f'check_browser_cheat_neglect failed on the {runtime} runtime')
                        print(json.dumps({'runtime': runtime, 'status': 'failed', 'error': repr(error)}), flush=True); raise
            finally:
                browser.close()
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
