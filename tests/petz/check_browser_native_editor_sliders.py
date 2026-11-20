"""Open the Editor's Travel Speed slider from the path popup and drag it, in either browser runtime.

Uses the ordinary skip-pregame configuration and no native state, biology, randomness or procedure
overrides. On Define Paths (page 14) New Path (0x4ec) builds a path; a right press on its line opens
its popup (exe menu 220). Travel Speed is grayed until the path has a bitmap (100064d0), so the
popup's Load Bitmap... gives it one first. Hovering Travel Speed sends WM_MENUSELECT to the Editor dialog (16c5f ->
100159c0): the modeless dialog 224 (procedure 10017250) opens beside the menu window that EnumWindows
finds (100158f0), its trackbar at the path's +3cc0 and the speed's label. A press on the trackbar ends
the menu; the closing WM_MENUSELECT keeps the slider because the button is down inside it. Dragging
sends WM_HSCROLL, which stores TBM_GETPOS in +3cc0 and shows its label; the release on the trackbar
sets Editor +f5c (100156d0) and the Editor timer then destroys the slider. Opened again it shows the
new speed, and a release on the dialog itself (WM_LBUTTONUP) destroys it. The trackbar (TBS_BOTH|TBS_NOTICKS)
draws no ticks; its thumb band lies 2 pixels from the top, 8 pixels inside each end.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_editor_sliders --runtime worker
"""
import argparse
import json
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_native_editor_save import session, start
from tests.petz.check_browser_native_editor_media import MOUSE, bmp24, explorer_choose
from tests.petz.check_browser_native_editor_property_pages import TICS
import tempfile

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local/editor-media2'
STATE = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);};
 const p=i32(a,0xd28)?heap.readPointer(heap.readPointer(a,0xd24),0):null;return{speed:p?i32(p,0x3cc0):null,slider:heap.readPointer(a,0xf58)!==null,released:heap.bytes(a,0xf5c,1)[0],stack:heap.stackDiagnostics()};}"""


def run(browser, origin, runtime):
    bitmap = Path(tempfile.mkdtemp(prefix='editor-sliders-')) / 'bird.bmp'; bitmap.write_bytes(bmp24(40, 30, lambda x, y: (255, x * 6, y * 8)))
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll = session(context)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)
        state = lambda: native(page, STATE)

        def dialog(n):
            poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null")
            return page.locator(f'[data-native-dialog-id="{n}"]')

        def menu(d, top, row):
            d.get_by_role('menuitem', name=top, exact=True).click()
            d.locator('[role=menu] button', has_text=row).first.click()
        offset = {}

        def to(x, y, steps=6):
            m = native(page, MOUSE)
            if not offset:
                page.mouse.move(m['left'] + 100 * m['sx'], m['top'] + 100 * m['sy']); wait(3)
                n = native(page, MOUSE); offset.update(dx=n['x'] - 100, dy=n['y'] - 100)
            page.mouse.move(m['left'] + (x - offset['dx']) * m['sx'], m['top'] + (y - offset['dy']) * m['sy'], steps=steps); wait(3)

        start(page, poll, runtime, origin)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Editor'); d = dialog(252)
        menu(d, 'Goto', 'Define Paths'); d = dialog(266); wait(3)
        d.locator('[data-native-control-id="1260"]').click(); wait(4)
        to(800, 75); page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] button', has_text='Load Bitmap...').first.click()
        explorer_choose(page, poll, [bitmap]); wait(6)
        out['before'] = state()
        to(800, 75); page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        row = page.locator('[data-native-track-popup="true"] button', has_text='Travel Speed').first
        row.hover(); wait(4)
        slider = dialog(224)
        poll("()=>{const e=document.querySelector('[data-native-dialog-id=\"224\"]');return e&&getComputedStyle(e).display!=='none';}")
        texts = lambda: {n: slider.locator(f'[data-native-control-id="{n}"]').inner_text() for n in (1265, 1266)}
        out['shown'] = {'texts': texts(), 'value': slider.locator('input[type=range]').input_value(), 'state': state()}
        out['tics'] = t = slider.locator('[data-native-control-id="1246"]').evaluate(TICS)
        assert t['tics'] is None and t['input'] == [8, 2, t['width'] - 16, 21], out
        menu_box = page.locator('[data-native-track-popup="true"]').bounding_box(); slider_box = slider.bounding_box()
        out['boxes'] = {'menu': menu_box, 'slider': slider_box}
        assert out['shown']['texts'][1265].startswith('Travel Speed') and out['shown']['texts'][1265].endswith(':'), out
        assert out['shown']['value'] == str(out['before']['speed']) and out['shown']['state']['slider'], out
        # Beside the menu: at its right edge, or flipped to its left when it would pass the screen's right (Shell +290).
        right, left = abs(slider_box['x'] - (menu_box['x'] + menu_box['width'])), abs(slider_box['x'] + slider_box['width'] - menu_box['x'])
        assert min(right, left) < 6 * max(1, slider_box['width'] / 250), out
        track = slider.locator('input[type=range]').bounding_box()
        page.mouse.move(track['x'] + track['width'] * 0.5, track['y'] + track['height'] / 2); page.mouse.down(); wait(3)
        assert page.locator('[data-native-track-popup="true"]').count() == 0 and state()['slider'], ('menu closed, slider kept', state())
        page.mouse.move(track['x'] + track['width'] * 0.95, track['y'] + track['height'] / 2, steps=8); wait(2)
        out['dragging'] = {'texts': texts(), 'state': state()}
        assert out['dragging']['state']['speed'] > out['before']['speed'] and out['dragging']['texts'][1266] != out['shown']['texts'][1266], out
        page.screenshot(path=str(OUT / f'browser-editor-slider-{runtime}.png'))
        # The release on the trackbar (100156d0) sets Editor +f5c; the Editor timer (its +f5c arm) then destroys the slider.
        page.mouse.up(); wait(6)
        out['released'] = state()
        assert not out['released']['slider'] and out['released']['released'] == 0 and out['released']['speed'] == out['dragging']['state']['speed'], out
        poll("()=>document.querySelector('[data-native-dialog-id=\"224\"]')===null")
        # Opened again it shows the new speed; a release on the dialog itself (WM_LBUTTONUP, 10015730) destroys it.
        to(800, 75); page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] button', has_text='Travel Speed').first.hover(); wait(4)
        slider = dialog(224); poll("()=>{const e=document.querySelector('[data-native-dialog-id=\"224\"]');return e&&getComputedStyle(e).display!=='none';}")
        out['again'] = {'value': slider.locator('input[type=range]').input_value(), 'texts': texts()}
        assert out['again']['value'] == str(out['dragging']['state']['speed']) and out['again']['texts'][1266] == out['dragging']['texts'][1266], out
        slider.locator('[data-native-control-id="1265"]').click(); wait(4)  # a Static without SS_NOTIFY: the dialog's own client
        out['closed'] = state()
        assert not out['closed']['slider'] and page.locator('[data-native-dialog-id="224"]').count() == 0, out
        assert out['closed']['stack'] == {'frames': 0, 'bytes': 0} and not errors, (out, errors)
        print(json.dumps({'stage': 'editor-sliders-accepted', 'result': out}), flush=True)
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass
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
