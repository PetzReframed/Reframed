"""One Escape closes each native popup on the production page, with real input.

Imports the test male cat built for the run (tests/petz/built_pets.py), starts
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
It then drives the popups' keyboard as the original takes it. The Case's Go To
(TrackPopupMenu, the Windows menu loop) opens with no row highlighted; Down, Up,
Home and End move the highlight over the rows (wrapping, a grayed row included);
an unmatched letter and Tab change nothing; Enter on the grayed current scene
ends the menu with no travel. The Case's Pick A Pet (407cc0, window procedure
408510) opens with nothing selected; Up from there selects the last row, Down
wraps and steps to the test cat's row, Home, a letter and Right change nothing,
and Enter takes him out. The Petz Profile's Family Tree popup holds only the
grayed "No Family History": keys stay in the menu, Down highlights the row and
Enter ends the menu with the profile still open. No key pressed on a shown popup
may propagate past the document or be posted to a game window.
The page runs in its default worker runtime; --runtime main pins the main thread."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, goto_row
from tests.petz.check_browser_native_goto import built_cat, AREA, SNAPSHOT, arrive, press
from tests.petz.check_browser_native_menu_look import SHOWN, CASE_SLOT, ADOPTION_SLOT
from tests.petz.native_case_admission_browser import CAT_ID
from tests.petz.built_pets import names
from pathlib import Path
CAT_FILE = None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out

PROFILE = '[data-native-dialog-id="183"]'
OUT_SLOTS = "R=>{const s=R.owners.world.global66ab54.execution;return[s.field3d98.fieldc?.execution?.field3694??null,s.field3da8.fieldc?.execution?.field3694??null];}"
# Escape keydowns whose propagation was not stopped (they reached the game client's and dialogs' listeners).
LEAKS = "()=>{window.popupEscapeLeaks=[];window.popupKeyLeaks=[];window.addEventListener('keydown',e=>{popupKeyLeaks.push(e.key);if(e.key==='Escape')popupEscapeLeaks.push(performance.now()|0);});}"
# WM_KEYDOWN / WM_SYSKEYDOWN VK_ESCAPE that the client input posts to a game window, where the Application runs.
GAME_ESCAPES = "R=>{const h=R.owners.messages.hostServices,post=h.postMessageA;globalThis.popupGameEscapes=[];globalThis.popupGameKeys=[];h.postMessageA=(w,m,wp,lp)=>{if(m===0x100||m===0x104){popupGameKeys.push(wp);if(wp===0x1b)popupGameEscapes.push(m);}return post(w,m,wp,lp);};return true;}"
TAKE_GAME_ESCAPES = "R=>globalThis.popupGameEscapes.splice(0)"
# Every WM_KEYDOWN / WM_SYSKEYDOWN virtual key posted to a game window since the last take.
TAKE_GAME_KEYS = "R=>globalThis.popupGameKeys.splice(0)"
# The popup's highlighted row as [text, command id, disabled], or null; and all its rows.
LIT = "s=>{const r=document.querySelector(s+' [data-menu-highlight=\"true\"]');return r?[r.textContent,r.dataset.commandId??null,r.disabled]:null;}"
ROWS = "s=>[...document.querySelectorAll(s+' [role=menuitem]')].map(r=>[r.textContent,r.dataset.commandId??null,r.disabled])"


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'), timeout=180000)
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        page.locator('input[type=file]').set_input_files(CAT_FILE)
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
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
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
            page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{goto_row(destination)}")').click()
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
        # The keyboard of the shown Case Go To (the Windows menu loop). The pointer leaves the
        # menu first, so only keys move the highlight.
        def lit_after(selector, key, expected):
            page.keyboard.press(key)
            until = time.monotonic() + 30
            while page.evaluate(LIT, selector) != expected:
                if time.monotonic() > until: raise AssertionError({'key': key, 'expected': expected, 'lit': page.evaluate(LIT, selector)})
                page.wait_for_timeout(50)

        def quiet(selector):
            return {'leaks': page.evaluate("()=>popupKeyLeaks.splice(0)"), 'gameKeys': native(page, TAKE_GAME_KEYS), 'open': page.locator(selector).count() == 1}

        def shown_away(selector):
            poll(SHOWN, selector); page.mouse.move(1, 1); page.wait_for_timeout(300)
            page.evaluate("()=>popupKeyLeaks.splice(0)"); native(page, TAKE_GAME_KEYS)
        press(page, poll, tick, 'global66ab54', 0x3ca4); shown_away(track)
        rows = page.evaluate(ROWS, track)
        keys = {'rows': [r[0] for r in rows], 'litAtOpen': page.evaluate(LIT, track), 'focusInPopup': page.evaluate("s=>document.activeElement===document.querySelector(s)", track)}
        assert keys['litAtOpen'] is None and keys['focusInPopup'], keys
        lit_after(track, 'ArrowDown', rows[0]); lit_after(track, 'ArrowUp', rows[-1]); lit_after(track, 'ArrowDown', rows[0])
        lit_after(track, 'End', rows[-1]); lit_after(track, 'Home', rows[0])
        for key in ('KeyQ', 'Tab'): lit_after(track, key, rows[0])
        grayed = next(i for i, r in enumerate(rows) if r[2])
        for _ in range(grayed - 1): page.keyboard.press('ArrowDown')
        if grayed: lit_after(track, 'ArrowDown', rows[grayed])
        keys['grayed'] = rows[grayed][0]; keys.update(quiet(track))
        page.keyboard.press('Enter')
        try: poll(f"()=>document.querySelector('{track}')===null", timeout=30); keys['closedByEnter'] = True
        except AssertionError: keys['closedByEnter'] = False
        page.wait_for_timeout(500); keys['area'] = native(page, AREA); after = quiet(track); keys['leaks'] += after['leaks']; keys['gameKeys'] += after['gameKeys']
        out['goToKeys'] = keys; print(json.dumps({'goToKeys': keys}), flush=True)
        assert keys['open'] and keys['closedByEnter'] and keys['area'] == 'Family Room' and not keys['leaks'] and not keys['gameKeys'], keys
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 5)
        # Take the cat out of the Case (its Pick A Pet row is its registry ID), then open his Petz Profile from his slot's
        # species icon. With the keyboard of 407cc0's window procedure 408510.
        cat_id = native(page, CAT_ID, names()['maleCat'])
        slot = native(page, CASE_SLOT); press(page, poll, tick, 'global66ab54', 0x3c74 + slot * 16); shown_away(custom)
        pets = page.evaluate(ROWS, custom); picked = {'rows': [p[1] for p in pets], 'litAtOpen': page.evaluate(LIT, custom)}
        assert picked['litAtOpen'] is None and str(cat_id) in picked['rows'], picked
        cat = picked['rows'].index(str(cat_id))
        lit_after(custom, 'ArrowUp', pets[-1]); lit_after(custom, 'ArrowDown', pets[0])
        for _ in range(cat): page.keyboard.press('ArrowDown')
        for key in ('Shift', 'Home', 'KeyQ', 'ArrowRight'): lit_after(custom, key, pets[cat])
        picked.update(quiet(custom)); page.keyboard.press('Enter'); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        out['pickAPetKeys'] = picked; print(json.dumps({'pickAPetKeys': picked}), flush=True)
        assert picked['open'] and not picked['leaks'] and not picked['gameKeys'], picked
        until = time.monotonic() + 120
        while cat_id not in native(page, OUT_SLOTS):
            if time.monotonic() > until: raise AssertionError({'slots': native(page, OUT_SLOTS)})
            page.wait_for_timeout(200)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        out_slot = native(page, OUT_SLOTS).index(cat_id)
        press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * out_slot); page.locator(PROFILE).wait_for(state='visible', timeout=60000)
        tree = page.locator(f'{PROFILE} [data-native-control-id="1187"]')
        for fast in (True, False):
            r = escape_once('profile-family-tree', lambda: tree.click(), track, fast)
            r['profileOpen'] = page.locator(PROFILE).is_visible(); print(json.dumps({'profileOpen': r['profileOpen']}), flush=True)
        # Keys on the Family Tree popup whose only row is grayed ("No Family History").
        windows = "()=>document.querySelectorAll('[role=dialog],[data-native-window]').length"
        before = page.evaluate(windows); tree.click(); shown_away(track)
        history = page.evaluate(ROWS, track); family = {'rows': history, 'litAtOpen': page.evaluate(LIT, track)}
        assert len(history) == 1 and history[0][2] and family['litAtOpen'] is None, family
        for key in ('KeyX', 'Digit2', 'Tab'): lit_after(track, key, None)
        lit_after(track, 'ArrowDown', history[0]); lit_after(track, 'ArrowDown', history[0])
        family.update(quiet(track)); page.keyboard.press('Enter')
        poll(f"()=>document.querySelector('{track}')===null", timeout=30); page.wait_for_timeout(500)
        family['profileOpen'] = page.locator(PROFILE).is_visible(); family['windowsAdded'] = page.evaluate(windows) - before
        after = quiet(track); family['leaks'] += after['leaks']; family['gameKeys'] += after['gameKeys']
        out['familyTreeKeys'] = family; print(json.dumps({'familyTreeKeys': family}), flush=True)
        assert family['open'] and family['profileOpen'] and not family['windowsAdded'] and not family['leaks'] and not family['gameKeys'], family
        page.locator(f'{PROFILE} [data-native-control-id="2"]').click(); page.locator(PROFILE).wait_for(state='detached', timeout=60000)
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'popup-escape', help='folder for the cat built for the run')
    args = parser.parse_args()
    global CAT_FILE
    CAT_FILE = built_cat(args.out)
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
