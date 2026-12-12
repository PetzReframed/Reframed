"""Occupied-slot message on the production page with empty browser storage.

Pressing a slot button whose slot already holds a pet makes Sprite_Adpt input
(4dd770) call 401b40. Inside DoWM_TIMER it only stores the texts and queues
shell request 7; the command pass then opens dialog 176 through 401a80 with
procedure 4014f0. The check requires the dialog's title and text, closes it
with "Don't Show this Message Again" checked, and requires that the next press
on an occupied slot opens nothing (the shutoff byte, DlgGlobals +0x167).
The page runs in the main-thread runtime by default; --runtime worker uses the
worker runtime (native state is read where the Application runs)."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.native_dialog_geometry import check_dialog_geometry
from tests.petz.check_browser_native_goto import BUTTON



def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='main')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                page = browser.new_context(viewport={'width': 1200, 'height': 900}).new_page()
                print(json.dumps(run(page, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


def run(page, origin, runtime):
    errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    snapshot = "()=>{const s=entryModule.applicationSession.snapshot();return{tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"

    def poll(expression, arg=None, timeout=240):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = page.evaluate(snapshot)
            if state['error'] or errors:
                raise RuntimeError(state['error'] or '\n'.join(errors))
            if page.evaluate(expression, arg):
                return
            page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)

    def wait(ticks):
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", page.evaluate(snapshot)['tick'] + ticks)

    def press(index):
        point = native(page, BUTTON, ['global66aacc', 0x3c60 + index * 16])
        page.mouse.move(point['x'], point['y']); page.mouse.down()
        wait(2)
        page.mouse.up()

    OCCUPIED = "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]!==null)??-1;}"
    occupied = lambda: native(page, OCCUPIED)
    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    if occupied() < 0:
        press(0)
        poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
        page.locator('[data-native-submenu-panel] [data-command-id="3015"]').click()
    until = time.monotonic() + 120
    while occupied() < 0:
        assert time.monotonic() < until, 'no slot pet arrived'
        page.wait_for_timeout(100)
    wait(20)
    slot = occupied()
    FLAG = "R=>R.owners.heap.bytes(R.owners.world.getNativeApplicationGlobals(),0x167,1)[0]"
    flag = lambda: native(page, FLAG)
    assert flag() == 1
    press(slot)
    dialog = page.locator('[role=dialog][data-native-dialog-id="176"]')
    dialog.wait_for(timeout=60000); check_dialog_geometry(page, 176, placed_by_procedure=True)  # WM_INITDIALOG fits the dialog to its text
    seen = page.evaluate("""()=>{const d=document.querySelector('[role=dialog][data-native-dialog-id="176"]'),c=id=>d.querySelector(`[data-native-control-id="${id}"]`),shown=id=>getComputedStyle(c(id)).display!=='none';
        return{title:d.getAttribute('aria-label'),text:c(1106).textContent,buttons:[1,6,7].filter(shown),checkbox:c(1105).getAttribute('aria-checked')};}""")
    assert seen['buttons'] == [1] and seen['checkbox'] == 'false' and seen['text'] and seen['title'], seen
    assert native(page, "R=>R.owners.world.getNativeApplicationGlobals().field34") >= 1
    dialog.locator('[data-native-control-id="1105"]').click()
    dialog.locator('[data-native-control-id="1"]').click()
    dialog.wait_for(state='detached', timeout=30000)
    assert flag() == 0
    wait(10)
    slot = occupied()
    press(slot)
    wait(20)
    assert page.locator('[role=dialog][data-native-dialog-id="176"]').count() == 0
    assert not errors, errors
    return {'runtime': runtime, 'dialog': seen, 'shutoff': flag(), 'tick': page.evaluate(snapshot)['tick']}


if __name__ == '__main__':
    main()
