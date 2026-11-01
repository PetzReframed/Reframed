"""One Escape closes each native popup on the production page, with real input.

Imports the saved test male cat (a read-only copy of the installed file), starts
through the original Intro and presses Escape once on:
1. the Adoption Center's Go To (Sprite_Adpt 4dd770 -> PickArea 4cec20, TrackPopupMenu);
2. the Adoption Center's Pick A Pet breed popup (Sprite_Adpt 4dddc0, 407cc0);
3. the Case's Pick A Pet popup in the Family Room (4e3420, 407cc0);
4. the Case's Go To (Sprite_Case 4e17a0 button 3, TrackPopupMenu);
5. the Petz Profile's Family Tree popup (413000, TrackPopupMenu owned by dialog 183).
Each popup is closed twice: once with Escape pressed as soon as the panel is in
the document (the worker may still be laying it out, hidden), once after it is
shown. In Windows the menu loop takes the first Escape, also one typed before
the menu appeared, and the key does not reach the game window or the owner
dialog: the check requires the popup gone after that one press, no keydown
Escape past the document (window bubble listener), the Go To hold (Shell +554)
released, and the Petz Profile still open after its menu closed. A key pressed while the
worker is still building the hidden popup may outlast the page's bounded event
wait and propagate past the document; it must still reach no game window (no
WM_KEYDOWN VK_ESCAPE posted).
The page runs in its default worker runtime; --runtime main pins the main thread."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native
from tests.check_browser_native_goto import SAVED_PET, AREA, SNAPSHOT, arrive, press
from tests.check_browser_native_menu_look import SHOWN, CASE_SLOT, ADOPTION_SLOT

PROFILE = '[data-native-dialog-id="183"]'
OUT_SLOTS = "R=>{const s=R.owners.world.global66ab54.execution;return[s.field3d98.fieldc?.execution?.field3694??null,s.field3da8.fieldc?.execution?.field3694??null];}"
# Escape keydowns whose propagation was not stopped (they reached the game client's and dialogs' listeners).
LEAKS = "()=>{window.popupEscapeLeaks=[];window.addEventListener('keydown',e=>{if(e.key==='Escape')popupEscapeLeaks.push(performance.now()|0);});}"
# WM_KEYDOWN / WM_SYSKEYDOWN VK_ESCAPE that the client input posts to a game window, where the Application runs.
GAME_ESCAPES = "R=>{const h=R.owners.messages.hostServices,post=h.postMessageA;globalThis.popupGameEscapes=[];h.postMessageA=(w,m,wp,lp)=>{if((m===0x100||m===0x104)&&wp===0x1b)popupGameEscapes.push(m);return post(w,m,wp,lp);};return true;}"
TAKE_GAME_ESCAPES = "R=>globalThis.popupGameEscapes.splice(0)"


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'), timeout=180000)
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        page.locator('input[type=file]').set_input_files(SAVED_PET)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=60000)
        page.get_by_role('button', name='Run', exact=True).click()
        seen, until = [], time.monotonic() + 300
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            if state['phase'] == 'playing' and state['tick'] >= 20: break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in seen:
                    seen.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(): button.click(); break
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        worker = any(w.url.split('?')[0].endswith('/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'popups': []}
        assert out['runtime'] == runtime, out
        page.evaluate(LEAKS); assert native(page, GAME_ESCAPES)
        # Positive control: with no popup and the main window's client focused, Escape is posted to the game.
        native(page, "R=>{const {world,windows}=R.owners;windows.clientElement(world.getShlGlobals().field540).focus();return true;}")
        page.keyboard.press('Escape'); page.wait_for_timeout(500)
        out['control'] = {'gameEscapes': native(page, TAKE_GAME_ESCAPES), 'leaks': page.evaluate("()=>popupEscapeLeaks.splice(0)")}
        print(json.dumps({'control': out['control']}), flush=True)
        assert out['control']['gameEscapes'] == [0x100], out['control']

        def escape_once(name, opener, selector, fast):
            opener()
            if fast: page.wait_for_selector(selector, state='attached', timeout=120000)
            else: poll(SHOWN, selector)
            hidden = page.evaluate("s=>getComputedStyle(document.querySelector(s)).visibility==='hidden'", selector)
            page.keyboard.press('Escape')
            closed = True
            try: poll(f"()=>document.querySelector('{selector}')===null", timeout=30)
            except AssertionError: closed = False
            r = {'popup': name, 'fast': fast, 'hiddenAtEscape': hidden, 'closedByOneEscape': closed, 'leaks': page.evaluate("()=>popupEscapeLeaks.splice(0)"), 'gameEscapes': native(page, TAKE_GAME_ESCAPES),
                 'shell554': native(page, "R=>R.owners.world.getShlGlobals().flag554")}
            out['popups'].append(r); print(json.dumps(r), flush=True)
            if not closed:
                page.keyboard.press('Escape'); poll(f"()=>document.querySelector('{selector}')===null", timeout=60)
            # The Petz Profile is modal: the world does not update while it is open.
            if name == 'profile-family-tree': page.wait_for_timeout(500)
            else: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 5)
            return r

        def go_to(global_name, offset, destination):
            press(page, poll, tick, global_name, offset); poll(SHOWN, '[data-native-track-popup="true"]')
            page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{destination}")').click()
            poll("()=>document.querySelector('[data-native-track-popup=true]')===null"); arrive(page, poll, tick, destination)

        track, custom = '[data-native-track-popup="true"]', '[data-native-popup="true"]'
        if native(page, AREA) != 'Adoption Center': go_to('global66ab54', 0x3ca4, 'Adoption Center')
        for fast in (True, False):
            escape_once('adoption-go-to', lambda: press(page, poll, tick, 'global66aacc', 0x3c90), track, fast)
            slot = native(page, ADOPTION_SLOT); assert slot >= 0
            escape_once('adoption-pick-a-pet', lambda: press(page, poll, tick, 'global66aacc', 0x3c60 + slot * 16), custom, fast)
        go_to('global66aacc', 0x3c90, 'Family Room')
        for fast in (True, False):
            slot = native(page, CASE_SLOT); assert slot >= 0
            escape_once('case-pick-a-pet', lambda: press(page, poll, tick, 'global66ab54', 0x3c74 + slot * 16), custom, fast)
            escape_once('case-go-to', lambda: press(page, poll, tick, 'global66ab54', 0x3ca4), track, fast)
        assert native(page, AREA) == 'Family Room'
        # Other keys on the shown Case Go To: arrows and a letter neither close it nor change the scene
        # (the browser popup has no keyboard row selection; recorded for both runtimes), then one Escape.
        press(page, poll, tick, 'global66ab54', 0x3ca4); poll(SHOWN, track)
        focus = "()=>document.activeElement?.textContent??null"; keys = {'focusBefore': page.evaluate(focus)}
        for key in ('ArrowDown', 'ArrowUp', 'KeyA'): page.keyboard.press(key)
        page.wait_for_timeout(1000)
        keys.update(open=page.locator(track).count() == 1, focusAfter=page.evaluate(focus), area=native(page, AREA), leaks=page.evaluate("()=>popupEscapeLeaks.splice(0)"), gameEscapes=native(page, TAKE_GAME_ESCAPES))
        page.keyboard.press('Escape')
        try: poll(f"()=>document.querySelector('{track}')===null", timeout=30); keys['closedByOneEscape'] = True
        except AssertionError: keys['closedByOneEscape'] = False
        out['otherKeys'] = keys; print(json.dumps({'otherKeys': keys}), flush=True)
        assert keys['open'] and keys['area'] == 'Family Room' and keys['closedByOneEscape'] and not keys['leaks'] and not keys['gameEscapes'], keys
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 5)
        # Take the cat out of the Case (Pick A Pet row 3004), then open his Petz Profile from his slot's species icon.
        slot = native(page, CASE_SLOT); press(page, poll, tick, 'global66ab54', 0x3c74 + slot * 16); poll(SHOWN, custom)
        page.locator(f'{custom} [data-command-id="3004"]').click(); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        until = time.monotonic() + 120
        while 3004 not in native(page, OUT_SLOTS):
            if time.monotonic() > until: raise AssertionError({'slots': native(page, OUT_SLOTS)})
            page.wait_for_timeout(200)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        out_slot = native(page, OUT_SLOTS).index(3004)
        press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * out_slot); page.locator(PROFILE).wait_for(state='visible', timeout=60000)
        tree = page.locator(f'{PROFILE} [data-native-control-id="1187"]')
        for fast in (True, False):
            r = escape_once('profile-family-tree', lambda: tree.click(), track, fast)
            r['profileOpen'] = page.locator(PROFILE).is_visible(); print(json.dumps({'profileOpen': r['profileOpen']}), flush=True)
        page.locator(f'{PROFILE} [data-native-control-id="2"]').click(); page.locator(PROFILE).wait_for(state='detached', timeout=60000)
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: out = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(out), flush=True)
    # A keydown that arrives while the worker is still building the popup can outlast the page's
    # bounded event wait (250 ms) and propagate past the document after the popup handled it;
    # by then the popup has closed and focus left it, so no game window receives it (gameEscapes).
    failed = [r for r in out['popups'] if not r['closedByOneEscape'] or r['gameEscapes'] or (r['leaks'] and not r['hiddenAtEscape']) or (r['shell554'] and 'go-to' in r['popup']) or r.get('profileOpen') is False]
    assert not failed, failed


if __name__ == '__main__':
    main()
