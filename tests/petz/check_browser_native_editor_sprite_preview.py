"""Show the Editor's footprint (page 5) and hole (page 6) sprite previews, in either browser runtime.

Uses the ordinary skip-pregame configuration and no native state, biology, randomness or procedure
overrides. Goto > Footprint Type opens page 5 (dialog 257): its page setup (10011931) fills the combo
0x4da with the five +fc8 rows and selects +c84; choosing a footprint runs 100130d0, which loads
\\Art\\Sprites\\Foot\\Foot_<letter>1.spr into the preview (+d3c). The Editor timer (100134a0) steps its
frame every second update and pauses five steps after the last; the dialog's paint (10013aaa) fills the
preview control in the Editor's draw port (+f24) and draws the frame, except during the pause.
Goto > Hole Type opens page 6 (dialog 258) with the four +fd4 rows; a hole sprite runs forwards and
backwards (+dd8 turns), and choosing None removes the preview.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_editor_sprite_preview --runtime worker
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

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local/editor-media3'
# The Editor's fields and its draw port: the pixels of the fill colour 0xe7 (palette 662cd8) in the port's 24-bit rows.
STATE = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,b=(p,o,n)=>heap.bytes(p,o,n),i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);};
 const d3c=heap.readPointer(a,0xd3c),port=heap.readPointer(a,0xf24),pal=heap.bytes(world.global662cd8??world.getNativeBitmapDibPalette()),fill=[pal[0xe7*4],pal[0xe7*4+1],pal[0xe7*4+2]];
 const w=i32(port,0x14),h=i32(port,0x18),pitch=i32(port,0x1c),px=heap.bytes(heap.readPointer(port,0x94));let fills=0;
 for(let y=0;y<Math.min(h,120);y++)for(let x=0;x<Math.min(w,160);x++){const o=(h-1-y)*pitch+x*3;if(px[o]===fill[0]&&px[o+1]===fill[1]&&px[o+2]===fill[2])fills++;}
 return{page:i32(a,0xdd4),c84:i32(a,0xc84),c88:i32(a,0xc88),dd8:i32(a,0xdd8),preview:d3c!==null,kind:d3c?i32(d3c,0xc):null,frame:d3c?new DataView(b(d3c,0x112,2).slice().buffer).getInt16(0,true):null,de0:i32(a,0xde0),de4:i32(a,0xde4),fills,stack:heap.stackDiagnostics()};}"""


def run(browser, origin, runtime):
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

        def follow(updates):
            seen = []
            for _ in range(updates):
                s = state(); seen.append((s['frame'], s['fills'])); wait(1)
            return seen

        start(page, poll, runtime, origin)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Editor'); d = dialog(252)
        menu(d, 'Goto', 'Footprint Type'); d = dialog(257); wait(3)
        combo = d.locator('[data-native-control-id="1242"]')
        out['footRows'] = combo.locator('option').all_inner_texts()
        out['footStart'] = state()
        assert len(out['footRows']) == 5 and out['footStart']['page'] == 5 and not out['footStart']['preview'], out
        combo.select_option(index=1); wait(4)
        out['foot'] = state()
        assert out['foot']['c84'] == 1 and out['foot']['preview'] and out['foot']['kind'] == 1, out
        seen = follow(60); out['footFrames'] = sorted({f for f, _ in seen})
        drawn = [n for f, n in seen if f is not None and f >= 0]; paused = [n for f, n in seen if f is not None and f < 0]
        # Frames run 0.. and then pause at -5..-1; a drawn frame covers fill pixels, the pause leaves the control filled.
        assert min(out['footFrames']) == -5 and max(out['footFrames']) >= 1 and drawn and paused, out
        out['footFills'] = {'drawn': min(drawn), 'paused': max(paused)}
        assert out['footFills']['drawn'] < out['footFills']['paused'], out
        page.screenshot(path=str(OUT / f'browser-editor-footprint-{runtime}.png'))
        menu(d, 'Goto', 'Hole Type'); d = dialog(258); wait(3)
        combo = d.locator('[data-native-control-id="1253"]')
        out['holeRows'] = combo.locator('option').all_inner_texts()
        out['holeStart'] = state()
        assert len(out['holeRows']) == 4 and out['holeStart']['page'] == 6 and not out['holeStart']['preview'], out
        combo.select_option(index=2); wait(4)
        out['hole'] = state()
        assert out['hole']['c88'] == 2 and out['hole']['preview'] and out['hole']['kind'] == 1, out
        seen = follow(80); frames = [f for f, _ in seen]
        steps = {b - a for a, b in zip(frames, frames[1:]) if b != a}
        out['holeFrames'] = sorted(set(frames)); out['holeSteps'] = sorted(steps)
        # Forwards, then backwards once it is four past the last frame (+dd8 -1; it turns again at -6).
        assert 1 in steps and -1 in steps and native(page, 'R=>{const{world,heap}=R.owners,a=world.global66a820,x=heap.bytes(a);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(0xdd8,true);}') == -1, out
        page.screenshot(path=str(OUT / f'browser-editor-hole-{runtime}.png'))
        combo.select_option(index=0); wait(4)
        out['none'] = state()
        assert out['none']['c88'] == 0 and not out['none']['preview'], out
        assert out['none']['stack'] == {'frames': 0, 'bytes': 0} and not errors, (out, errors)
        print(json.dumps({'stage': 'editor-sprite-preview-accepted', 'result': out}), flush=True)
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
