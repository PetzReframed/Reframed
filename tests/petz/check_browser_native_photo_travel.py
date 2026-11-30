"""Go To with the Petz Photo dialog open, on the production page.

PETZ_SKIP_PREGAME starts the page in the Adoption Center with no pets. The
check sets DlgGlobals +29, as the Case's camera button (Shell request 5,
402fb0) and the space bar (403590) do; the next WM_TIMER (404310) runs
DoPhotoDialog 418900, which opens the modeless Petz Photo dialog 135 (with no
pet out, the port's dialog without a photo). DlgGlobals +24 then holds its
window and +28 says it is open.

With the dialog open the check visits every scene of the loaded catalog and the
Adoption Center, queueing each through SetArea (4ceb10) as every Go To row
does, then goes to the Nursery and posts the Go To menu's first travel row
(WM_COMMAND 0x2cec+3 with the installed catalog -> 4046b0 -> SetAreaByMenuText 409900) as the menu does.
Area::RealGoToArea (4aefd0) asks IsWindow of DlgGlobals +24 on every entry and
shows the dialog again only after a TransitionArea (4b1660) hid it (+30); no
installed scene has one, so the dialog must stay open and unchanged in every
scene, with the game still running. Back in the Family Room the Case's size is
changed twice with the pointer: Sprite_Case::SetSize (4e2b90) posts 0x85d to
the open dialog (PostMessageA) whenever the Case's Host value (+353c) changes.
After the close box (the dialog has no Cancel) the window is gone (+24 NULL) and one more Go To must pass.

--from and --to run one move instead of the tour (a scene name; --to may be
"first travel row").

--with-pet makes its own pet first (Pick A Pet and Adopt Now in the Adoption
Center, which moves the game to the Family Room with the pet out) and opens the
dialog with the Space bar, so the dialog holds a photo of the pet. It then
takes the first travel row, goes to the Kitchen and returns to the Family Room
(the pets come along; the Nursery is left out, since leaving it puts every pet
back into the Case); with a pet in the room, Take Another Photo must then take
a new photo.

The page runs in its default worker runtime; --runtime main pins the
main-thread runtime."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, CATALOG, expected_goto_groups, press_until

DIALOG = '[data-native-dialog-id="135"]'
FIRST_TRAVEL_ROW = 'first travel row'
# DlgGlobals: the photo dialog's window +24 (and whether it is a live window), open +28, wanted +29, hidden by a transition +30.
PHOTO = "R=>{const w=R.owners.world,d=w.getNativeApplicationGlobals(),h=d.field24;return{open:d.flag28,wanted:d.flag29,hidden:d.flag30,window:h!==null&&h!==0,live:h!==null&&h!==0&&Boolean(w.isWindow(h))};}"
CAMERA = "R=>{R.owners.world.getNativeApplicationGlobals().flag29=1;return true;}"
# Oberon::SetArea 4ceb10, the call of every Go To row (native-application-menu-command.js).
SET_AREA = """async(R,C,G,name)=>{const {createNativeOberonInitialization}=await import('/petz/native-oberon-initialization.js'),w=R.owners.world;
 return createNativeOberonInitialization(w).request(w.global66a810,Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0)))!==null;}"""
COMMAND = "(R,C,G,id)=>{const w=R.owners.world;w.postMessageA(w.getShlGlobals().field540,0x111,id,0);return true;}"
# Sprite_Case: its size +3c60 and the Host value +353c that SetSize (4e2b90) derives from it (0 for size 0, else 2).
CASE = "R=>{const s=R.owners.world.global66ab54.execution;return{size:s.field3c60,host:s.field353c};}"
# The photo 65975c (a DIB handle) and the pets hosted by the current scene.
HAS_PHOTO = "R=>{const h=R.owners.world.global65975c;return h!==null&&h!==0&&h!==undefined;}"
# A mark in the photo's unused biXPelsPerMeter: set (true), or asked for (false; a photo taken since has none).
MARK = "(R,C,G,set)=>{const {world,heap}=R.owners,h=world.global65975c;if(h===null||h===0||h===undefined)return true;const p=world.globalLock(h),b=heap.bytes(p,24,1);if(set)b[0]=0x5a;const marked=b[0]===0x5a;world.globalUnlock(h);return marked;}"
PETS = """async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{world,manager}=R.owners;
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{return isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===world.global66a820;}catch{return false;}}).length;}"""
OPEN = {'open': 1, 'wanted': 0, 'hidden': 0, 'window': True, 'live': True}
CLOSED = {'open': 0, 'wanted': 0, 'hidden': 0, 'window': False, 'live': False}


def run(browser, origin, runtime, start=None, destination=None, with_pet=False):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        notices = []

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                # A scene's first-visit help (Area::RunUpdate -> request 16 -> 41b1d0) is a MessageBox.
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notices.append(notice.first.inner_text()); notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        def tick():
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            return state['tick']

        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'startArea': native(page, AREA), 'moves': []}
        catalog = native(page, CATALOG)
        travel_rows = expected_goto_groups(catalog['scenes'], catalog['height'])[2]
        # The menu's first travel row has the lowest travel command (0x2cec plus the place it was inserted at).
        first, first_command = min(((name, int(command)) for name, command in travel_rows if int(command) >= 0x2cec), key=lambda row: row[1])
        out['firstTravelRow'] = first

        def go(name):
            """Queue the scene and wait until it is current and has run 20 ticks."""
            target = first if name == FIRST_TRAVEL_ROW else name
            if native(page, AREA) == target: return
            if name == FIRST_TRAVEL_ROW: native(page, COMMAND, first_command)
            else: assert native(page, SET_AREA, name), {'noScene': name}
            until = time.monotonic() + 120
            while native(page, AREA) != target:
                tick()
                if time.monotonic() > until: raise AssertionError('Scene did not change to ' + target)
                page.wait_for_timeout(100)
            ticks(20)

        def move(name):
            left = native(page, AREA); go(name)
            state = native(page, PHOTO); shown = page.locator(DIALOG).is_visible()
            out['moves'].append({'from': left, 'to': native(page, AREA), 'photo': state, 'dialogShown': shown})
            assert state == OPEN and shown, out

        if with_pet:
            # Imported here: that check reads the original executable when it is imported.
            from tests.petz.check_browser_native_photo_formats import adopt, take
            from tests.petz.built_pets import names
            out['adopted'] = adopt(page, poll, tick, names()['adopted']); take(page, poll)
            assert native(page, HAS_PHOTO), out
        else:
            if start: go(start)
            native(page, CAMERA)
            page.locator(DIALOG).wait_for(state='visible', timeout=60000)
        out['opened'] = {'area': native(page, AREA), 'photo': native(page, PHOTO)}
        assert out['opened']['photo'] == OPEN, out
        if with_pet:
            for name in (FIRST_TRAVEL_ROW, 'Kitchen', 'Family Room'): move(name)
            until = time.monotonic() + 120
            while not native(page, PETS):
                tick(); assert time.monotonic() < until, out
                page.wait_for_timeout(200)
            native(page, MARK, True)
            page.locator(f'{DIALOG} [data-native-control-id="{0x41c}"]').click()
            until = time.monotonic() + 60
            while native(page, MARK, False):
                tick(); assert time.monotonic() < until and not page.locator('dialog[role=alertdialog][open]').count(), out
                page.wait_for_timeout(100)
            out['retaken'] = {'area': native(page, AREA), 'pets': native(page, PETS), 'photo': native(page, PHOTO)}
            assert out['retaken']['photo'] == OPEN, out
        elif destination:
            move(destination)
        else:
            scenes = [name for name, _ in catalog['scenes'] if name not in ('Adoption Center', 'Nursery', first)]
            for name in scenes + ['Adoption Center', 'Nursery', FIRST_TRAVEL_ROW, 'Family Room']: move(name)
            assert {m['to'] for m in out['moves']} >= {name for name, _ in catalog['scenes']} | {'Adoption Center'}, out
            # In the Family Room, with the dialog still open, the Case's inventory arrow (button 5; the unfold arrow 6
            # when the Case is folded) changes the Case's size and with it its Host value.
            out['caseSizes'] = []
            for _ in range(2):
                before = native(page, CASE); button = 6 if before['size'] == 2 else 5
                press_until(page, poll, tick, 'global66ab54', 0x3c74 + button * 16, lambda: native(page, CASE)['size'] != before['size'])
                ticks(20); after = native(page, CASE); out['caseSizes'].append([before, after])
                assert after['host'] != before['host'] and native(page, PHOTO) == OPEN and page.locator(DIALOG).is_visible(), out
        page.locator(f'{DIALOG} .nd-close').click()  # the dialog's close box (it has no Cancel)
        page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        go('Kitchen' if native(page, AREA) != 'Kitchen' else 'Family Room')
        out['closed'] = {'area': native(page, AREA), 'photo': native(page, PHOTO)}
        assert out['closed']['photo'] == CLOSED, out
        out['notices'] = len(notices)
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--from', dest='start', help='open the camera in this scene instead of the Adoption Center')
    parser.add_argument('--to', dest='destination', help=f'one move to this scene (or "{FIRST_TRAVEL_ROW}") instead of the tour')
    parser.add_argument('--with-pet', action='store_true', help='adopt a pet, photograph it with the Space bar and travel with the photo in the dialog')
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
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.start, args.destination, args.with_pet)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
