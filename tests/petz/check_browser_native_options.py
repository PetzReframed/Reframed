"""Options > General Options and Screen Saver Options on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center; the check travels to
the Family Room through Go To. It opens Options > General Options in the
original menu bar (WM_COMMAND 0x4e2a -> 4046b0 -> DoGeneralDialog 40a890) and
requires dialog 128 with its procedure 40b0b0: every check box mirrors its
ShlGlobals byte, the Playpen Wallpaper group shows its preview, scroll bar and name
(port addition, Petz 4's chooser; check_browser_native_playpen.py uses it and
check_browser_classic_panels checks the places) and the world keeps updating behind it. The Sound Effects group (now in Sound Options) is
hidden and OK leaves its bytes unchanged. With real clicks it toggles Mouse
Holes Closed and Weather Effects and chooses Always Night: the ShlGlobals bytes and the
Family Room's day/night controller (Area +690, updated from +4fc by Area::RunUpdate) must
follow at once, with the dialog open (port addition); Cancel must put them back; the same
clicks and Escape (IDOK) must keep them, with the stored options. The Options menu must
have no Screen Saver Options (0x4e2c, command 20012): only Petz for Windows,
whose host has the screen saver, shows it (web/petz/desktop-screen-saver.js).
With Startup in Desktop Mode then stored as 1 (the dialog keeps that box
disabled: Desktop mode is not available in the browser port), a second page in
the same browser context must still start in the normal scene, with the saved options
(including Weather Effects through the original-bug startup correction)
and show them in the dialog; there Help and Reset are pressed, Show On-screen Tips is
clicked and the title-bar Close button (WM_CLOSE; IDOK for this dialog in the port) ends
the dialog and keeps the change.
The page runs in its default worker runtime; --runtime main pins the
main-thread runtime instead."""
import argparse, json, re, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.native_dialog_geometry import check_dialog_geometry
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel

BOXES = {0x3FB: 0x3EF, 0x3F9: 0x3F0, 0x3FD: 0x3F1, 0x3F8: 0x3EC, 0x401: 0x3ED, 0x403: 0x3EE, 0x3FA: 0x3E4,
         0x402: 0x3E5, 0x404: 0x3F2, 0x400: 0x3F3, 0x40B: 0x4F8}
OPTIONS = """R=>{const {world,heap}=R.owners,s=world.getShlGlobals(),area=world.global66a820,d=heap.bytes(s,0x4fc,4),b=heap.bytes(s,0x3f4,260);
 let night=null;if(heap.bytes(area,0x694,1)[0]&&area.field690){const c=heap.bytes(area.field690,0x10,4);night=new DataView(c.buffer,c.byteOffset,4).getInt32(0,true);}
 const dlg=world.getNativeApplicationGlobals();
 return{bytes:Object.fromEntries([0x3e4,0x3e5,0x3ec,0x3ed,0x3ee,0x3ef,0x3f0,0x3f1,0x3f2,0x3f3,0x4f8].map(o=>[o.toString(16),heap.bytes(s,o,1)[0]])),
  mode:new DataView(d.buffer,d.byteOffset,4).getInt32(0,true),wallpaper:String.fromCharCode(...b.slice(0,b.indexOf(0))),controller:night,
  warnings:[...heap.bytes(dlg,0x166,11)],rows:world.global658f88??null,row:world.global658fac??null,modal:s.field550};}"""
# The stored registry values the browser keeps for HKLM\\Software\\StudioMythos\\Petz 5\\4.00.00.
# Read the same committed generation as the application; raw registry entries
# remain only as a migration baseline after the first atomic world checkpoint.
EFFECTIVE_STORAGE = """const key='petz-native.application.v1:world-checkpoint.v1',values=new Map(Object.entries(localStorage)),checkpoint=JSON.parse(localStorage.getItem(key)??'null');
 if(checkpoint){if(checkpoint.version!==1||!Array.isArray(checkpoint.entries))throw Error('Unexpected world checkpoint');for(const[k,v]of checkpoint.entries)v===null?values.delete(k):values.set(k,v);} """
STORED = """()=>{"""+EFFECTIVE_STORAGE+r"""const out={};for(const[k,value]of values){if(!/:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4\.00\.00$/i.test(k))continue;
 const r=JSON.parse(value);for(const v of r.values??[]){const name=v.name??v[0];if(['PLAY SOUND EFFECTS','COVER MOUSE HOLE','WEATHER ENABLED','DAY-NIGHT MODE','PLAYPEN WALLPAPER'].includes(String(name).toUpperCase()))out[String(name).toUpperCase()]=v.data??v.bytes??v[2]??v;}}return out;}"""
DIALOG = '[data-native-dialog-id="128"]'
# Deliberately changes only this isolated test profile's authoritative registry
# generation. A legacy raw-key edit would be shadowed by the checkpoint.
DESKTOP = """()=>{"""+EFFECTIVE_STORAGE+r"""for(const[k,value]of values){if(!/:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4\.00\.00$/i.test(k))continue;
 const r=JSON.parse(value),v=r.values.find(v=>v.name==='START IN FULLSCREEN');if(!v)return false;v.bytes=[1];const encoded=JSON.stringify(r);
 if(checkpoint){const row=checkpoint.entries.find(row=>row[0]===k);if(row)row[1]=encoded;else checkpoint.entries.push([k,encoded]);localStorage.setItem(key,JSON.stringify(checkpoint));}
 else localStorage.setItem(k,encoded);return true;}return false;}"""


def control(page, id):
    return page.locator(f'{DIALOG} [data-native-control-id="{id}"]')


def checked(page, id):
    return control(page, id).get_attribute('aria-checked') == 'true'


def start(context, origin, runtime, path='/petz/'):
    # path: Petz 5's page, or '/' for a check of the site root's redirect (tests/shared/check_browser_game_chooser.py).
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + path + ('?runtime=main' if runtime == 'main' else ''))
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

    def poll(expression, arg=None, timeout=240):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            if state['phase'] is not None and page.evaluate(expression, arg): return  # None: the session is not published yet
            page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)

    tick = lambda: page.evaluate(SNAPSHOT)['tick']
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    return page, errors, poll, tick


def menu(page, item):
    page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
    page.get_by_role('menuitem', name=re.compile(item, re.I)).click()


def scene(page, item):
    """Click a row of the Scene menu, by the name the menu shows (Mouse Holes Closed, Disable Ants, Disable
    Cockroaches). The menu has a row only in a room where its creatures live and is greyed out in a room with none, so
    the game must be in such a room. The click on the menu waits until it is enabled."""
    page.get_by_role('menubar').get_by_role('menuitem', name='Scene', exact=True).click()
    page.get_by_role('menuitemcheckbox', name=item, exact=True).click()


def scene_effect(page, kind, mode):
    caption = {'weather': 'Weather Effects', 'time': 'Day-Night Effects'}[kind]
    label = {'natural': 'Natural Weather', 'default': 'Use Global', 'night': 'Always Night',
             'day': 'Off (Always Day)'}.get(mode, mode.title())
    page.get_by_role('menubar').get_by_role('menuitem', name='Scene', exact=True).click()
    page.get_by_role('menuitem', name=caption, exact=True).click()
    page.get_by_role('menuitemradio', name=label, exact=True).click()


def open_toy_case(page):
    page.get_by_role('menubar').get_by_role('menuitem', name='Tools', exact=True).click()
    page.get_by_role('menuitem', name='Toy Case...', exact=True).click()
    panel = page.locator('[data-browser-options="cheat"]')
    tool_ready(panel)
    return panel


def unlock_supported_toys(panel, **click):
    """Ensure all supported toys are unlocked on an open Toy Case panel."""
    button = panel.get_by_role('button', name='Unlock All', exact=True)
    if button.is_disabled():
        always = panel.get_by_role('checkbox', name='Always unlock all Toyz', exact=True)
        if always.is_checked():
            return
    button.click(**click)


def open_pet_manager(page):
    page.get_by_role('menubar').get_by_role('menuitem', name='Tools', exact=True).click()
    page.get_by_role('menuitem', name='Pet Manager...', exact=True).click()
    panel = page.locator('[data-browser-options="pet-manager"]')
    tool_ready(panel)
    return panel


def tool_ready(panel, timeout=60000):
    panel.locator('[role="dialog"][aria-busy="false"]').wait_for(state='visible', timeout=timeout)
    alert = panel.locator('[role="alert"]').inner_text()
    assert not alert, alert


def open_pregnancy(page, pet_id=None):
    """Use the live pet ID on the Pregnancy tab without selecting a breeding pair."""
    page.get_by_role('menubar').get_by_role('menuitem', name='Tools', exact=True).click()
    page.get_by_role('menuitem', name='Breed...', exact=True).click()
    panel = page.locator('[data-browser-options="breed"]')
    tool_ready(panel)
    tab = panel.get_by_role('tab', name='Pregnancy', exact=True)
    tab.click()
    assert tab.get_attribute('aria-selected') == 'true'
    tool_ready(panel)
    if pet_id is not None:
        panel.get_by_label('Pet', exact=True).select_option(str(pet_id))
    return panel


def pregnancy_action(panel, label):
    panel.get_by_role('button', name=label, exact=True).click()
    tool_ready(panel)


def open_general(page):
    menu(page, r'^General Options')
    page.locator(DIALOG).wait_for(state='visible', timeout=60000)


def set_pet_limit(page, value, cap):
    """Commit the next game's limit through General Options without resizing the current Case."""
    before = page.evaluate("()=>entryModule.applicationSession.snapshot().petLimit")
    open_general(page)
    select = page.locator(DIALOG).get_by_role('combobox', name='Maximum Pets Out', exact=True)
    select.wait_for(state='visible')
    offered = select.evaluate("e=>[...e.options].map(o=>Number(o.value))")
    assert offered == list(range(2, cap + 1)), offered
    assert select.input_value() == str(before['next']), before
    select.select_option(str(value))
    control(page, 1).click()
    page.locator(DIALOG).wait_for(state='detached', timeout=60000)
    page.wait_for_function("n=>entryModule.applicationSession.snapshot().petLimit.next===n", arg=value)
    after = page.evaluate("()=>entryModule.applicationSession.snapshot().petLimit")
    assert after == {'current': before['current'], 'next': value, 'pending': value != before['current']}, after
    return after


def close_general(page):
    """Close General Options and keep its changes. Options apply as they are changed,
    and its caption's X sends IDOK (the dialog platform's closeCommand), the original OK step, as Escape does."""
    page.locator(DIALOG).get_by_label('Close window', exact=True).click()


def mirrored(page, options):
    # A worker Application's DOM writes reach the page asynchronously, so the
    # check boxes may still be settling when the dialog first shows.
    until = time.monotonic() + 15
    while True:
        result = {hex(id): checked(page, id) == bool(options['bytes'][format(offset, 'x')]) for id, offset in BOXES.items()}
        if all(result.values()) or time.monotonic() > until: return result
        page.wait_for_timeout(100)


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        wait_ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main'}
        out['toFamilyRoom'] = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room'); out['toFamilyRoom'].pop('rows')
        before = native(page, OPTIONS); out['before'] = before

        # General Options: the dialog mirrors the options and the world holds still.
        open_general(page)
        dialog = page.locator(DIALOG)
        out['title'] = dialog.get_attribute('aria-label')
        # Port layout (browserGeneralOptionsLayout): logo and Sound Effects hidden, groups moved
        # up and the dialog 56 units shorter, so only the size-independent classic checks apply
        # here; check_browser_classic_panels asserts the places.
        out['layout'] = check_dialog_geometry(page, 128, placed_by_procedure=True)
        out['mirrored'] = mirrored(page, before)
        assert all(out['mirrored'].values()), out
        out['wallpaperGroup'] = {hex(id): control(page, id).is_visible() for id in (0x3FC, 0x3FE, 0x52F, 0x405)}
        assert all(out['wallpaperGroup'].values()), out
        # Port limitation: Startup in Desktop Mode stays disabled; Desktop mode is not available in the browser port.
        out['desktopModeDisabled'] = control(page, 0x400).is_disabled()
        assert out['desktopModeDisabled'], out
        out['radios'] = {hex(id): checked(page, id) for id in (0x4F8, 0x4F9, 0x4FA, 0x4FB)}
        # The original OK, Cancel and Help buttons are visible. Focus starts on OK.
        out['buttons'] = {hex(id): control(page, id).is_visible() for id in (1, 2, 9)}
        assert out['buttons'] == {'0x1': True, '0x2': True, '0x9': True}, out
        page.wait_for_function("s=>Boolean(document.activeElement?.closest?.(s))&&document.activeElement.dataset.nativeControlId==='1'", arg=DIALOG, timeout=15000)
        out['open'] = native(page, OPTIONS)
        # Petz 4's rows: the 60 shipped wallpapers other than Logo.bmp, then "Logo". With nothing stored the chosen one is
        # "Plain", row 41 (port deviation: the original starts with "Logo").
        assert out['open']['rows'] == 61 and out['open']['row'] == 41 and out['open']['modal'] == 1, out
        held = tick(); page.wait_for_timeout(1500); out['ticksWhileOpen'] = tick() - held
        # DialogBox's modal loop still dispatches WM_TIMER: after the +34 countdown tick the world keeps
        # updating behind General Options (40a890 runs from the menu, outside 402f30).
        assert out['ticksWhileOpen'] > 0, out

        # The Sound Effects group moved to Sound Options (port layout): its boxes are hidden
        # here, still set from the bytes, so OK leaves +3ec/+3ed/+3ee as they are.
        out['soundHidden'] = [control(page, i).is_visible() for i in (0x3F8, 0x401, 0x403)]
        assert out['soundHidden'] == [False, False, False], out
        # Real clicks: Show On-screen Tips, Weather, Always Night.
        control(page, 0x3FD).click(); control(page, 0x40B).click(); control(page, 0x4FA).click()
        # Port addition: they apply on the click, with the dialog still open; the room's
        # day/night controller follows from the next Area update, without a room change.
        wait_ticks(10)
        live = native(page, OPTIONS); out['live'] = live
        assert live['bytes']['3f1'] == 1 - before['bytes']['3f1'] and live['bytes']['4f8'] == 1 - before['bytes']['4f8'] and live['mode'] == 3 and live['modal'] == 1, out
        assert all(live['bytes'][o] == before['bytes'][o] for o in before['bytes'] if o not in ('3f1', '4f8')), out
        if live['controller'] is not None: assert live['controller'] == 5, out
        # Cancel restores the live options and discards the pending pet limit.
        limit = dialog.get_by_role('combobox', name='Maximum Pets Out', exact=True)
        saved_limit = limit.input_value()
        limit.select_option('3' if saved_limit == '2' else '2')
        control(page, 2).click()
        dialog.wait_for(state='detached', timeout=60000)
        wait_ticks(10)
        cancelled = native(page, OPTIONS); out['cancelled'] = cancelled
        assert cancelled['bytes'] == before['bytes'] and cancelled['mode'] == before['mode'] and cancelled['modal'] == 0, out
        if cancelled['controller'] is not None: assert cancelled['controller'] == before['controller'], out
        # Again, and Escape, which keeps them (IDOK for this dialog in the port).
        open_general(page)
        assert limit.input_value() == saved_limit
        out['mirroredAfterCancel'] = mirrored(page, cancelled)
        assert all(out['mirroredAfterCancel'].values()), out
        control(page, 0x3FD).click(); control(page, 0x40B).click(); control(page, 0x4FA).click()
        out['radiosChosen'] = {hex(id): checked(page, id) for id in (0x4F8, 0x4F9, 0x4FA, 0x4FB)}
        assert out['radiosChosen'] == {'0x4f8': False, '0x4f9': False, '0x4fa': True, '0x4fb': False}, out
        page.keyboard.press('Escape')
        dialog.wait_for(state='detached', timeout=60000)
        wait_ticks(10)
        after = native(page, OPTIONS); out['after'] = after
        flipped = lambda o: after['bytes'][o] == 1 - before['bytes'][o]
        assert flipped('3f1') and flipped('4f8') and after['mode'] == 3 and after['modal'] == 0, out
        assert all(after['bytes'][o] == before['bytes'][o] for o in before['bytes'] if o not in ('3f1', '4f8')), out
        out['stored'] = page.evaluate(STORED)
        if after['controller'] is not None: assert after['controller'] == 5, out

        # Screen Saver Options: the page hides it unless the Windows desktop host has the screen saver
        # (desktopScreenSaver, web/petz/desktop-screen-saver.js; web/shared/ui-availability.js hides command 20012).
        out['windowsSaverHost'] = page.evaluate("()=>window.__REFRAMED_WINDOWS_PETZ_SAVER__===true")
        assert out['windowsSaverHost'] is False, out
        page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
        general = page.get_by_role('menuitem', name=re.compile(r'^General Options', re.I)); general.wait_for(timeout=60000)
        out['screenSaverRows'] = page.get_by_role('menuitem', name=re.compile(r'^Screen Saver Options', re.I)).count() + page.locator('[data-ui-command="20012"]').count()
        assert out['screenSaverRows'] == 0, out
        page.keyboard.press('Escape')
        general.wait_for(state='hidden', timeout=60000)
        resumed = tick(); wait_ticks(10); out['ticksAfterMenu'] = tick() - resumed
        assert not errors and not page.evaluate(SNAPSHOT)['error'], errors
        # Store Startup in Desktop Mode as the original would; the next start must still be normal.
        out['storedDesktop'] = page.evaluate(DESKTOP)
        assert out['storedDesktop'], out
        page.close()

        # A new page in the same context starts with the saved options and shows them.
        page, errors, poll, tick = start(context, origin, runtime)
        reloaded = native(page, OPTIONS); out['reloaded'] = reloaded
        # Original-bug correction restores the saved Weather Enabled byte at active startup.
        assert reloaded['bytes'] == {**after['bytes'], '4f8': 0, '3f3': 1} and reloaded['mode'] == 3 and out['stored']['WEATHER ENABLED'] == [0], out
        out['startArea'] = native(page, AREA)
        assert out['startArea'] == 'Adoption Center', out
        open_general(page)
        out['reloadedMirrored'] = mirrored(page, reloaded)
        assert all(out['reloadedMirrored'].values()) and checked(page, 0x4FA) and checked(page, 0x400) and control(page, 0x400).is_disabled(), out
        control(page, 9).click()  # Help: DoHelpThing(0); the browser has no WinHelp viewer
        control(page, 0x473).click()  # Reset: warnings and confirmations back on
        control(page, 0x3FD).click()
        page.locator(DIALOG).get_by_label('Close window', exact=True).click()  # WM_CLOSE: for this dialog the port sends IDOK, so X keeps the change; only the Cancel button puts it back
        page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 10)
        final = native(page, OPTIONS); out['afterClose'] = final
        assert final['bytes'] == {**reloaded['bytes'], '3f1': 1 - reloaded['bytes']['3f1']} and final['mode'] == reloaded['mode'] and final['warnings'] == [1, 1, final['warnings'][2], final['warnings'][3], final['warnings'][4], 1, 1, 1, 1, 1, 1], out
        assert not errors and not page.evaluate(SNAPSHOT)['error'], errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
