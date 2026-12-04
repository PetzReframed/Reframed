"""A toy in front of the Case covers the port's Case buttons (port addition, browser-case-controls.js).

The Case search's magnifier and the gear that shows or hides the menu bar are drawn in the Case's picture, as the
Case's own buttons are, and each one's page button takes the pointer only where the frame shows it. Real input on
the production page, empty roster, isolated storage: Go To the Family Room and Cheat Options "Unlock supported
toys", then, with the open Case showing both buttons:
- with nothing over them, neither page button draws anything, and at every pixel of each button in the presented
  game canvas the button takes the pointer (document.elementFromPoint gives the button);
- a toy taken from the Case is held so that it covers part of a button, the gear and then the magnifier: where the
  toy changed the button's pixels in the presented canvas the button takes no pointer (the point gives what is
  under the button, so a press there goes to the game), and at its other pixels it still does;
- the toy put back into the Case: both buttons take the pointer at every pixel again.
Screenshots of the covered buttons go to local/case-controls/.
Default worker runtime; --runtime main runs the same input on the main thread. --fps sets PETZ_FPS (default 60,
so the presenter shows in-between frames)."""
import argparse, json, os, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, menu, unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_case_search import STATE

OUT = 'local/case-controls'
BUTTONS = (('gear', '[data-case-menu] > [data-petz-menu-toggle]'), ('magnifier', '[data-case-search-button=true]'))
# The presented game canvas under a button, pixel by pixel (canvas pixels, RGB), whether the button takes the pointer
# at each pixel's centre, and the button's own look.
SAMPLE = r"""selector=>{const b=document.querySelector(selector),canvas=[...b.parentElement.parentElement.querySelectorAll('canvas')].find(c=>c.offsetWidth>0);
 const c=canvas.getBoundingClientRect(),k=canvas.width/c.width,r=b.getBoundingClientRect(),x0=Math.round((r.left-c.left)*k),y0=Math.round((r.top-c.top)*k),w=Math.round(r.width*k),h=Math.round(r.height*k);
 const d=canvas.getContext('2d').getImageData(x0,y0,w,h).data,pixels=[],hits=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,e=document.elementFromPoint(c.left+(x0+x+0.5)/k,c.top+(y0+y+0.5)/k);pixels.push([d[i],d[i+1],d[i+2]]);hits.push(e===b||b.contains(e));}
 const s=getComputedStyle(b);return{at:[x0,y0,w,h],page:[r.left,r.top,r.width,r.height],pixels,hits,clip:s.clipPath,background:s.backgroundColor,children:b.children.length};}"""


def run(browser, origin, runtime, fps):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime, 'fps': fps}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        state = lambda: native(page, STATE)
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=600)
        sample = lambda selector: page.evaluate(SAMPLE, selector)
        progress = lambda label, **data: print(json.dumps({'stage': label, 'runtime': runtime, 'fps': fps, **data}), flush=True)

        def to(x, y, steps=4):
            t = state()['transform']
            page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps)
            wait(2)

        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        wait(20)
        assert native(page, AREA) == 'Family Room'
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy); unlock_supported_toys(panel); poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        wait(10)
        s = state(); assert s['open'] == 1 and len(s['paths']) > 40, s['open']
        page.mouse.move(5, 5); wait(6)

        # Nothing over them: each page button draws nothing and takes the pointer at every pixel of its picture.
        settled = {}
        for name, selector in BUTTONS:
            u = sample(selector); settled[name] = u
            assert u['background'] == 'rgba(0, 0, 0, 0)' and u['children'] == 0, (name, u['background'], u['children'])
            assert all(u['hits']) and u['clip'] == 'none', (name, u['clip'], u['hits'].count(False))
        result['settled'] = {name: u['at'] for name, u in settled.items()}; progress('settled', buttons=result['settled'])

        # A toy from the Case, held over part of each button in turn: from the button's left, it is moved right until
        # it covers some of the button's pixels and leaves others.
        pick = max(i for i, row in enumerate(s['shown']) if row >= 0)
        to(*s['cells'][pick]); page.mouse.down(); wait(4)
        try:
            held = state()['held']; assert held, 'a toy is on the cursor'
            result['toy'] = held[0]
            os.makedirs(OUT, exist_ok=True)
            for name, selector in BUTTONS:
                before = settled[name]; x0, y0, w, h = before['at']; found = None
                for dx in range(-24, w + 1, 3):
                    to(x0 + dx, y0 + h // 2, steps=2); wait(3)
                    u = sample(selector)
                    changed = {i for i, (p, q) in enumerate(zip(u['pixels'], before['pixels'])) if p != q}
                    if len(changed) >= 20 and len(u['pixels']) - len(changed) >= 20:
                        found = (dx, u, changed); break
                assert found, (name, 'the held toy never covered part of the button')
                dx, u, changed = found
                # A pixel the toy covers takes no pointer; one that still shows the button takes it.
                wrong = [i for i, hit in enumerate(u['hits']) if hit == (i in changed)]
                assert not wrong and u['clip'] != 'none', (name, len(wrong), wrong[:5], u['clip'])
                left, top, width, height = u['page']
                page.screenshot(path=f'{OUT}/{name}-covered-{runtime}-{fps}.png', clip={'x': left - 24, 'y': top - 24, 'width': width + 48, 'height': height + 48})
                result[name] = {'cursor': dx, 'covered': len(changed), 'shown': len(u['pixels']) - len(changed), 'clip': u['clip']}
                progress(name, **result[name])
            # Back into the Case.
            to(*state()['cells'][4], steps=8)
        finally:
            page.mouse.up()
        wait(15)
        assert state()['held'] == [], 'the toy went back into the Case'
        page.mouse.move(5, 5); wait(6)
        for name, selector in BUTTONS:
            u = sample(selector)
            assert all(u['hits']) and u['clip'] == 'none' and u['pixels'] == settled[name]['pixels'], (name, u['clip'], u['hits'].count(False))
        result['restored'] = True; progress('restored')
        assert not errors, errors
        print(json.dumps(result), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--fps', type=int, choices=[20, 40, 60], default=60)
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'skipPregame': True, 'fps': args.fps})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.fps)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
