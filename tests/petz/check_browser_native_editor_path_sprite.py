"""Fly a path's bitmap in the original Editor and in the saved custom scene, in either browser runtime.

Uses the ordinary skip-pregame configuration and no native state, biology, randomness or procedure
overrides. On Define Paths (page 14) New Path (0x4ec) builds the line (0,75)-(1024,75); its popup's
Load Bitmap... (0x4ee9 -> Browse 10013cb0, OFN_ALLOWMULTISELECT) gives it two bitmaps and clears
+3cf4. The next Editor update (1000c030 -> +314 UpdateBMPSprite 100069c0) launches
a Sprite_StaticBMP (100052d0): the start point is on the left edge, so the sprite starts just off the
screen, then flies along the line ((speed + 1) * 0.02)^2 * 5 a update and changes bitmap every
(100 - rate) / 5 updates; past the end it is deleted and the offscreen pause restarts. The playscene is
saved with the path's embedded bitmaps (1000640f) and entered again from Go To > Custom Scenes after a
reload (mode 22), where the sprite is built from the embedded copies (+3cd8) and flies the same way.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_editor_path_sprite --runtime worker
"""
import argparse
import json
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT, travel, press, arrive
from tests.petz.check_browser_native_editor_save import session, start
from tests.petz.check_browser_native_editor_media import bmp24, MOUSE, explorer_choose

ROOT = Path(__file__).parents[2]
NAME = 'Browser Flight'
OUT = ROOT / 'local/editor-media2'
# The first path (+d24) and its flying sprite (+3cf0).
STATE = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},rect=(p,o)=>[0,4,8,12].map(k=>i32(p,o+k));
 const n=i32(a,0xd28),p=n?heap.readPointer(heap.readPointer(a,0xd24),0):null,sh=world.getShlGlobals();if(!p)return{page:a.fielddd4,count:n,stack:heap.stackDiagnostics()};
 const s=heap.readPointer(p,0x3cf0),pc=i32(p,0x3c68),pp=heap.readPointer(p,0x3c64),pts=[];for(let k=0;k<pc;k++)pts.push([i32(pp,k*8),i32(pp,k*8+4)]);
 const d=new DataView(heap.bytes(p).buffer,heap.bytes(p).byteOffset+0x3d10,8).getFloat64(0,true);
 let sprite=null;if(s){const fn=i32(s,0x3c68),fd=heap.readPointer(s,0x3c64),films=[];for(let k=0;k<fn;k++){const f=heap.readPointer(fd,k*4);films.push([i32(f,0xc),i32(f,0x120),i32(f,0x11c)]);}
  sprite={table:heap.readPointer(s,0)?.rva??null,films,index:i32(s,0x3c70),draw:rect(s,0x140)};}
 return{page:a.fielddd4,count:n,points:pts,names:i32(p,0x3cd0),memories:i32(p,0x3cdc),segment:i32(p,0x3cf8),distance:d,sign:i32(p,0x3d1c),next:i32(p,0x3cf4)>>>0,sprite,screen:[sh.field2ac.field0??sh.field2ac.left,sh.field2ac.field4??sh.field2ac.top,sh.field2ac.field8??sh.field2ac.right,sh.field2ac.fieldc??sh.field2ac.bottom],stack:heap.stackDiagnostics()};}"""


def run(browser, origin, runtime, files):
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

        def popup(row):
            to(400, 75); page.mouse.down(button='right'); wait(3); page.mouse.up(button='right')
            poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
            page.locator('[data-native-track-popup="true"] button', has_text=row).first.click()

        def fly(label, frames):
            """Sample the sprite each few updates until it is gone; return the samples."""
            samples = []
            for _ in range(frames):
                s = state(); samples.append(s)
                assert s['stack'] == {'frames': 0, 'bytes': 0} and not errors, (label, s, errors)
                if samples[-1]['sprite'] is None and len(samples) > 1 and samples[-2]['sprite'] is not None:
                    break
                wait(5)
            out[label] = [{'segment': s.get('segment'), 'distance': s.get('distance'), 'draw': s['sprite'] and s['sprite']['draw'], 'index': s['sprite'] and s['sprite']['index']} for s in samples]
            return samples

        def check(samples, label):
            flying = [s for s in samples if s['sprite']]
            assert len(flying) >= 5, (label, out[label])
            first = flying[0]; w = first['sprite']['draw'][2] - first['sprite']['draw'][0]
            assert first['sprite']['table'] == 0x1f190 and [f[0] for f in first['sprite']['films']] == [2, 2], (label, first)
            xs = [s['sprite']['draw'][0] for s in flying]
            assert all(b > a for a, b in zip(xs, xs[1:])) and all(s['sprite']['draw'][1] == 75 - 15 for s in flying[:3]), (label, xs)
            assert xs[0] < first['screen'][0] + w, (label, xs)  # launched just off the left edge
            assert len({s['sprite']['index'] for s in flying}) == 2, (label, out[label])
            assert samples[-1]['sprite'] is None and samples[-1]['next'] > 0, (label, samples[-1])

        def choose(paths):
            explorer_choose(page, poll, paths); wait(6)

        start(page, poll, runtime, origin)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Editor'); d = dialog(252)
        menu(d, 'Goto', 'Define Paths'); d = dialog(266); wait(3)
        d.locator('[data-native-control-id="1260"]').click(); wait(4)
        popup('Load Bitmap...'); choose([files['a'], files['b']])
        # Browse clears +3cf4 (100142f5..), so with the pause past the next update launches the sprite.
        out['loaded'] = s = state()
        assert s['names'] == 2 and s['points'] == [[0, 75], [1024, 75]] and s['next'] == 0, out
        check(fly('editorFlight', 120), 'editorFlight')
        page.screenshot(path=str(OUT / f'browser-editor-path-sprite-{runtime}.png'))
        # Save on page 20 (the path's embedded bitmaps), reload, enter the custom scene.
        menu(d, 'Goto', 'Save Your Playscene'); d = dialog(272)
        d.locator('[data-native-control-id="1269"]').fill(NAME); d.locator('[data-native-control-id="10001"]').click()
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=120000)
        alert.get_by_role('button', name='OK').click(); alert.wait_for(state='detached', timeout=60000)
        page.close(); page, errors, poll = session(context); start(page, poll, runtime, origin); offset.clear()
        press(page, poll, tick, 'global66aacc', 0x3c90); poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
        poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
        page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{NAME}")').click()
        poll("()=>document.querySelector('[data-native-track-popup=true]')===null"); arrive(page, poll, tick, NAME)
        out['custom'] = s = state()
        assert s['page'] == 22 and s['memories'] == 2, out
        # The saved pause (+3cc4 14) is Editor +f14[(+f18 * 14) / 101] seconds after entering; wait for the launch.
        for _ in range(200):
            if state()['sprite']:
                break
            wait(10)
        check(fly('customFlight', 160), 'customFlight')
        page.screenshot(path=str(OUT / f'browser-custom-path-sprite-{runtime}.png'))
        print(json.dumps({'stage': 'editor-path-sprite-accepted', 'result': out}), flush=True)
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    folder = Path(tempfile.mkdtemp(prefix='editor-path-sprite-'))
    files = {'a': folder / 'bird-a.bmp', 'b': folder / 'bird-b.bmp'}
    files['a'].write_bytes(bmp24(40, 30, lambda x, y: (255, x * 6, y * 8)))
    files['b'].write_bytes(bmp24(40, 30, lambda x, y: (x * 6, 255, y * 8)))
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
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, files)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
