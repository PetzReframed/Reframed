"""The Case's camera options tab darkens with the game picture (port addition, browser-camera-options.js).

The darkening is the game's own: the Area's day/night backdrop fade (4ad7c0) sets the renderer's
brightness (+b8) and each frame publication (48e350) applies it to the whole game picture through
43e770 (one of nine levels, a byte transform). The tab is a page element on top of the Case's camera
button; it gets the same level with that frame as an SVG table filter, as the Case search does.
Real input on the production page, an empty isolated profile, no pets: Auto Save Photos is switched on
(Shell +3e4) so the tab shows in the Family Room, then Cheat Options > Rooms > Time of day > Always
night starts the fade. At the first dark level the check stops the game timer and samples the still
picture:
- the level the game last applied (global 6443bc) is below full brightness and the tab shows the same;
- each pixel of the tab is its full-brightness colour (sampled before) through that level's byte
  transform, within 1 per channel;
- the Case's camera button under the tab (game pixels) is its full-brightness colour through the same
  transform, within 1;
at steady night the level is full again, the tab has no filter and its pixels are the bright ones.
  .venv\\Scripts\\python.exe -X utf8 tests/check_browser_camera_options_shade.py --runtime worker --out local/camera-shade/worker
"""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start, menu
from tests.check_browser_native_goto import AREA, travel
from tests.check_browser_native_kitchen_cabinet_door import decode_png
from tests.check_browser_native_family_mode_upgrade import close_game
from tests.native_application_context import native, application_worker

SHELL = r"""(R,C,G,[offset,value])=>{const s=R.owners.world.getShlGlobals(),b=R.owners.heap.bytes(s,offset,1);if(value!==null)b[0]=value;return b[0];}"""
# The level the game last applied to its picture and the one the tab shows, as level indices (8 = full), and the room's day/night state.
LEVEL = r"""async R=>{const {nativeSurfaceBrightnessIndex,NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS:t}=await import('/native-surface-brightness.js'),{world:w,heap:h}=R.owners,a=w.global66a820,i=nativeSurfaceBrightnessIndex(w.global6443bc|0);
 return{game:i,tab:w.nativeCameraOptions.level(),table:Array.from(t[i<0?8:i]),night:a.field690?h.bytes(a.field690,0x14,1)[0]:null,backdrop:a.field6a4,pending:a.field9c4};}"""
TAB = "()=>{const b=document.querySelector('[data-camera-options-button]'),t=b.firstElementChild,r=t.getBoundingClientRect();return{rect:[r.left,r.top,r.right,r.bottom],hidden:b.closest('[data-camera-options]').hidden,filter:getComputedStyle(t).filter};}"
BUSY = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime}; page = None
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        native(page, SHELL, [0x3e4, 1]); page.mouse.move(5, 5)
        poll("()=>{const r=document.querySelector('[data-camera-options]');return r&&!r.hidden;}", timeout=60)

        def pixels(rect):
            png = decode_png(page.screenshot())
            return {(x, y): png[y][x] for y in range(int(rect[1]), int(rect[3])) for x in range(int(rect[0]), int(rect[2]))}
        def near(name):
            r = page.evaluate(TAB)['rect']; page.screenshot(path=str(out / name), clip={'x': max(0, r[0] - 70), 'y': max(0, r[1] - 30), 'width': 260, 'height': 170})

        level = native(page, LEVEL); assert level['game'] == 8 and level['tab'] == 8 and level['night'] == 0, level
        before = page.evaluate(TAB); assert before['filter'] == 'none' and not before['hidden'], before
        r = before['rect']; under = [r[0], r[3], r[2], r[3] + 12]; bright, case = pixels(r), pixels(under); near(f'day-{runtime}.png')
        assert len(set(bright.values())) >= 3, 'the tab has its fill, edge and dots'

        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible'); poll(BUSY)
        panel.get_by_role('tab', name='Rooms', exact=True).click(); panel.get_by_label('Time of day', exact=True).select_option('night'); poll(BUSY)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close', exact=True).click(); panel.wait_for(state='detached'); page.mouse.move(5, 5)

        # The fade: stop the game timer at the first dark level and sample the still picture.
        until = time.monotonic() + 120
        while True:
            if errors: raise RuntimeError('\n'.join(errors))
            first = native(page, LEVEL)
            if first['game'] not in (8, -1): native(page, 'R=>R.stop()'); break
            assert time.monotonic() < until, ('no dark level during the fade to night', first); page.wait_for_timeout(20)
        first = native(page, LEVEL); page.wait_for_timeout(500); now = page.evaluate(TAB); got, game = pixels(r), pixels(under); second = native(page, LEVEL); near(f'fade-{runtime}.png')
        assert first['game'] < 8 and first['game'] == second['game'] == first['tab'] == second['tab'] and now['rect'] == r and not now['hidden'], (first, second, now)
        assert now['filter'] == f'url("#petz-camera-shade-{first["game"]}")', now
        table = first['table']; shaded = lambda colour: tuple(table[c] for c in colour)
        off = [k for k in got if max(abs(a - b) for a, b in zip(got[k], shaded(bright[k]))) > 1]
        assert len(got) >= 150 and not off, ('tab pixels shaded as the game', len(got), [(k, got[k], shaded(bright[k])) for k in off[:5]])
        goff = [k for k in game if max(abs(a - b) for a, b in zip(game[k], shaded(case[k]))) > 1]
        assert len(game) >= 150 and not goff, ('the camera button under the tab was shaded by the same transform', [(k, game[k], shaded(case[k])) for k in goff[:5]])
        assert any(got[k] != bright[k] for k in got), 'the level is visibly darker'
        result['fade'] = {'level': first['game'], 'filter': now['filter'], 'tabPixels': len(got), 'casePixels': len(game)}
        print(json.dumps({'stage': 'fade', 'runtime': runtime, **result['fade']}), flush=True)
        native(page, 'R=>R.start()')

        # Steady night: full brightness again, no filter, the bright tab.
        until = time.monotonic() + 120
        while True:
            if errors: raise RuntimeError('\n'.join(errors))
            last = native(page, LEVEL)
            if last['game'] == 8 and last['tab'] == 8 and last['night'] == 1 and last['backdrop'] % 2 == 1 and last['pending'] == 0: break
            assert time.monotonic() < until, ('the fade did not end at night', last); page.wait_for_timeout(50)
        page.wait_for_timeout(1000); after = page.evaluate(TAB); assert after['filter'] == 'none' and not after['hidden'] and after['rect'] == r, after
        assert pixels(r) == bright, 'the tab is bright again'; near(f'night-{runtime}.png')
        result['night'] = {'level': last['game'], 'filter': after['filter']}; print(json.dumps({'stage': 'night', 'runtime': runtime, **result['night']}), flush=True)
        # Leave the profile's settings as they were for the close.
        native(page, SHELL, [0x3e4, 0]); assert not errors, errors
        result['close'] = close_game(page, poll); result['status'] = 'passed'
        return result
    except BaseException as error:
        result['status'] = 'failed'; result['error'] = repr(error)
        if page:
            try: page.screenshot(path=str(out / f'failure-{runtime}.png'))
            except Exception: pass
        raise
    finally:
        (out / f'evidence-{runtime}.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8'); context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both'); parser.add_argument('--out', type=Path, required=True); args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', runtime, args.out), default=str), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
