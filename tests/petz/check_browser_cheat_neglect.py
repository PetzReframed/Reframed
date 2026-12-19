"""File Manager handles neglected, returned and deleted pets. Pet Manager resets neglect.

A fresh profile adopts three cats through the game. The Petz Profile returns the first,
the Adoption Center rehomes the second and the third remains out in the room.
- Escape, No and the close button cancel Neglect without changing any saved files.
- Deleting the third cat removes it from the room, roster, Case and saved files.
  Only the first cat appears in Petz > Returned. Move to Petz brings it back.
- Neglect a pet in the Case and out in the room. File Manager steps aside for the
  Runaway Petz dialog. Move to Petz in Petz > Runaway clears neglect, resets care
  times and restores the pet to the Case. The restored pet can come out again.
- Pet Manager sets neglect to one below the limit and Reset Neglect clears it.
- The phone layout keeps the actions and confirmation reachable. A reload still
  finds the first cat and its saved file.
Screenshots go to local/cheat-neglect/.
--runtime main|worker (default: both)."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_options import open_pet_manager, start as start_anywhere, tool_ready
from tests.petz.check_browser_rehoming import start, adopt, to_adoption_center, open_rehome, ROSTER, FILES
from tests.petz.built_pets import names
from tests.petz.check_browser_native_goto import AREA, travel, press as press_native

OUT = Path('local/cheat-neglect')
PANEL = '[data-browser-options="local-files"]'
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
            panel.locator('[role=dialog][aria-busy=false]').wait_for(state='visible', timeout=120000)
            status = panel.locator('[data-local-files-status]')
            assert not status.get_attribute('data-code'), status.inner_text()

        def row(name):
            return panel.locator(f'[data-local-files-row="{name}.pet"]')

        def listed():
            return panel.locator('[data-local-files-row]:not([data-file-directory])').evaluate_all(
                "rows=>rows.map(r=>[r.dataset.localFilesRow,r.dataset.status])")

        def open_panel(name):
            page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
            page.get_by_role('menuitem', name='File Manager...', exact=True).click()
            row(name).wait_for(state='visible', timeout=60000)
            settled()

        def close_panel():
            panel.get_by_role('button', name='Close window', exact=True).last.click()
            panel.wait_for(state='detached')

        def drawer(key):
            toggle = panel.locator(f'[data-file-toggle={key}]')
            if toggle.is_visible() and toggle.get_attribute('aria-expanded') == 'false':
                toggle.click()

        def folder(key):
            drawer('folders')
            panel.locator(f'[data-local-files-folder={key}]').click()
            assert panel.locator(f'[data-local-files-folder={key}]').get_attribute('aria-selected') == 'true'

        def button(name):
            return panel.get_by_role('button', name=name, exact=True)

        def context_action(pet, action):
            row(pet).click(button='right')
            panel.locator('[data-file-menu]').get_by_role('menuitem', name=action, exact=True).click()

        def ask(pet, *, context_menu=False):
            if context_menu:
                context_action(pet, 'Neglect...')
            else:
                drawer('actions')
                button('Neglect...').click()
            box = page.locator(CONFIRM)
            box.wait_for(state='visible')
            text = box.inner_text()
            assert pet in text and 'run away' in text.lower(), text
            assert page.evaluate("()=>document.activeElement?.textContent") == 'No', 'No has the focus'
            return box

        def restore(pet, *, context_menu=False):
            if context_menu:
                context_action(pet, 'Move to Petz')
            else:
                row(pet).click()
                button('Move to Petz').click()
            row(pet).wait_for(state='detached', timeout=60000)
            settled()
            assert listed() == [] and button('Move to Petz').is_disabled()
            folder('petz')
            assert listed() == [[f'{pet}.pet', 'case']], listed()
            back = native(page, PET, pet)
            assert native(page, ROSTER) == [pet] and files(page) == [f'C:\\Petz\\Adopted Petz\\{pet}.pet'], files(page)
            assert back['neglect'] == 0 and all(abs(c - back['now']) <= 5 for c in back['care']) and back['stamp'] == [0] * 16, back
            return back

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

        open_panel(third)
        assert listed() == [[f'{third}.pet', 'out']], listed()
        assert button('Neglect...').is_disabled()
        row(third).click()
        page.screenshot(path=str(OUT / f'desktop-{runtime}-panel.png'))
        before = {'roster': native(page, ROSTER), 'files': files(page)}
        box = ask(third); page.screenshot(path=str(OUT / f'desktop-{runtime}-confirm.png'))
        page.keyboard.press('Escape'); box.wait_for(state='detached'); assert panel.is_visible(), 'Escape only closes the confirmation'
        box = ask(third); box.get_by_role('button', name='No', exact=True).click(); box.wait_for(state='detached')
        box = ask(third); box.locator('.nd-close').click(); box.wait_for(state='detached')
        settled()
        assert {'roster': native(page, ROSTER), 'files': files(page)} == before, 'cancelling changes nothing'

        # Deletion remains a separate action with its own confirmation.
        button('Delete').click()
        question = panel.locator('[data-local-files-confirm]'); question.wait_for(state='visible')
        assert f'Delete {third} for good?' in question.inner_text(), question.inner_text()
        question.get_by_role('button', name='Delete', exact=True).click()
        row(third).wait_for(state='detached', timeout=120000)
        settled()
        assert listed() == [] and button('Neglect...').is_disabled()
        where = native(page, WHERE)
        assert native(page, ROSTER) == [] and third_state['id'] not in where['scene'] and third_state['id'] not in where['slots'], where
        assert files(page) == [f'C:\\Petz\\Returned Petz\\{first}.pet'], files(page)
        result['deleted'] = {'slots': where['slots'], 'files': files(page), 'message': panel.locator('[data-local-files-status]').inner_text()}
        folder('runaway')
        assert listed() == [] and button('Move to Petz').is_disabled()
        folder('returned')
        assert listed() == [[f'{first}.pet', 'returned']], 'neither the deleted nor the rehomed cat is offered'
        page.screenshot(path=str(OUT / f'desktop-{runtime}-left-returned.png'))
        back = restore(first)
        assert back['limit'] == first_state['limit'], (back, first_state)
        result['restoredReturned'] = back

        result['runaway'] = {}
        for place in ('case', 'out'):
            if place == 'out':
                close_panel()
                take_out(back)
                open_panel(first)
                row(first).click()
            assert listed() == [[f'{first}.pet', place]], listed()
            ask(first, context_menu=place == 'case').get_by_role('button', name='Yes', exact=True).click()
            runaway = page.locator('[role=dialog][data-native-dialog-id="180"]')
            runaway.wait_for(state='visible', timeout=60000)
            assert panel.is_hidden(), 'File Manager steps aside for the native dialog'
            page.screenshot(path=str(OUT / f'desktop-{runtime}-{place}-runaway-dialog.png'))
            dialog_text = runaway.inner_text()
            runaway.locator('[data-native-control-id="1"]').click()
            runaway.wait_for(state='detached', timeout=60000)
            settled()
            assert native(page, ROSTER) == [] and back['id'] not in native(page, WHERE)['scene']
            assert files(page) == [f'C:\\Petz\\RunAway Petz\\{first}.pet'], files(page)
            assert listed() == [] and button('Neglect...').is_disabled()
            result['runaway'][place] = {'dialog': dialog_text, 'files': files(page), 'message': panel.locator('[data-local-files-status]').inner_text()}
            folder('runaway')
            assert listed() == [[f'{first}.pet', 'runaway']], listed()
            page.screenshot(path=str(OUT / f'desktop-{runtime}-{place}-left-ran-away.png'))
            back = restore(first, context_menu=place == 'out')
            result['runaway'][place]['restored'] = back
        close_panel()
        take_out(back)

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
        open_panel(first)
        row(first).click()
        drawer('actions')
        button('Neglect...').scroll_into_view_if_needed()
        sizes['Neglect...'] = button('Neglect...').bounding_box()
        page.screenshot(path=str(OUT / f'phone-{runtime}-panel.png'))
        box = ask(first); page.screenshot(path=str(OUT / f'phone-{runtime}-confirm.png'))
        frame = box.bounding_box(); buttons = {n: box.get_by_role('button', name=n).bounding_box() for n in ['Yes', 'No']}
        assert frame['x'] >= 0 and frame['x'] + frame['width'] <= 390 and frame['y'] >= 0 and frame['y'] + frame['height'] <= 844, frame
        assert all(b['height'] >= 43.5 and b['width'] >= 43.5 for b in buttons.values()), buttons
        box.get_by_role('button', name='No').click(); box.wait_for(state='detached')
        settled()
        folder('runaway')
        drawer('actions')
        button('Move to Petz').scroll_into_view_if_needed()
        sizes['Move to Petz'] = button('Move to Petz').bounding_box()
        assert all(b['height'] >= 43.5 and b['x'] >= 0 and b['x'] + b['width'] <= 390 for b in sizes.values()), sizes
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
