"""Options > Game Speed (port addition) with real input, in the production page.

PETZ_SKIP_PREGAME starts the page in the Adoption Center with the FPS / TPS
overlay on. Options > Game Speed lists the radio rows Pause, Normal, 2x and 3x
with Normal checked. Native updates per second (Shell +368 against the clock
where the Application runs) are measured at Normal, 2x and 3x: 2x and 3x must
raise the rate when the host holds 20 at Normal (a host whose updates take
more than 50 ms is update-bound and cannot go faster; then 2x and 3x must not
be slower). The achieved rates and overlay text are reported. Pause from the menu stops the ticks and Debug Options reports
Paused; Resume in Debug Options restores the chosen speed, which the menu still
checks; a Debug pause checks Pause in the menu, and Normal from the menu resumes
at 20. After a reload the speed is Normal again.
The page runs in its default worker runtime; --runtime main pins the
main-thread runtime instead."""
import argparse, json, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu
from tests.petz.native_application_context import application_worker, native

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'game-speed'
ROWS = "()=>[...document.querySelectorAll('[role=menubar] [data-port-command=game-speed][role=menuitemradio]')].map(e=>[e.textContent,e.getAttribute('aria-checked'),e.disabled])"
DEBUG = 'R=>R.debugOptions.status()'
RATE = "async(R,C,G,ms)=>{const a=[G.performance.now(),R.snapshot().tick];await new Promise(r=>G.setTimeout(r,ms));const b=[G.performance.now(),R.snapshot().tick];return (b[1]-a[1])*1000/(b[0]-a[0]);}"


def open_speeds(page):
    page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
    page.locator('[role=menubar] [data-ui-control="menu.options.game_speed"]').click()
    page.locator('[role=menubar] [data-port-command=game-speed][role=menuitemradio]').first.wait_for(state='visible')
    return page.evaluate(ROWS)


def choose(page, name):
    open_speeds(page)
    page.locator(f'[role=menubar] [data-ui-control="menu.options.game_speed.{name}"]').click()


def rows(page):
    result = open_speeds(page)
    page.locator('[role=menubar] [data-port-command=game-speed][role=menuitemradio]').first.focus(); page.keyboard.press('Escape')
    page.locator('[role=menubar] [role=menu]').wait_for(state='detached')
    return result


def until(check, page, timeout=60000):
    for _ in range(timeout // 100):
        if check(): return
        page.wait_for_timeout(100)
    raise AssertionError('timed out')


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    context.add_init_script("try{localStorage.setItem('petz-port.fps-overlay','true');}catch{}")
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        rate = lambda: round(native(page, RATE, 5000), 1)
        overlay = lambda: page.locator('[data-rate-overlay]').inner_text().strip()

        out['menu'] = open_speeds(page)
        assert out['menu'] == [['Pause', 'false', False], ['✓ Normal', 'true', False], ['2x', 'false', False], ['3x', 'false', False]], out
        shot = OUT / f'menu-{runtime}.png'; page.screenshot(path=str(shot)); out['menuScreenshot'] = str(shot)
        page.locator('[role=menubar] [data-port-command=game-speed][role=menuitemradio]').first.focus(); page.keyboard.press('Escape')
        page.locator('[role=menubar] [role=menu]').wait_for(state='detached')

        out['tps'] = {'normal': rate()}; out['overlay'] = {'normal': overlay()}
        for name in ('2x', '3x'):
            choose(page, name); page.wait_for_timeout(1500)
            out['tps'][name] = rate(); out['overlay'][name] = overlay()
            assert [r[1] for r in rows(page)] == ['false', 'false', 'true' if name == '2x' else 'false', 'true' if name == '3x' else 'false'], out
        shot = OUT / f'overlay-3x-{runtime}.png'; page.screenshot(path=str(shot)); out['overlayScreenshot'] = str(shot)
        normal, double, triple = out['tps']['normal'], out['tps']['2x'], out['tps']['3x']
        # Normal never exceeds the original rate, and a faster speed never slows the game.
        assert normal <= 22 and double >= normal * 0.9 and triple >= normal * 0.9, out
        # Only a host that holds 20 at Normal (timer-bound, not update-bound) can go faster.
        out['headroom'] = normal >= 18
        if out['headroom']: assert double >= normal * 1.5 and triple >= double * 0.95, out

        # Pause from the menu is the Debug pause.
        choose(page, 'pause'); until(lambda: native(page, DEBUG)['paused'], page)
        paused = native(page, DEBUG); assert paused['paused'] and not paused['running'], paused
        page.wait_for_timeout(1500); assert native(page, DEBUG)['runtime']['tick'] == paused['runtime']['tick'], 'paused ticks must not advance'
        out['pausedRows'] = rows(page); assert [r[1] for r in out['pausedRows']] == ['true', 'false', 'false', 'false'], out
        menu(page, '^Debug Options'); debug = page.locator('[data-browser-options="debug"]'); debug.wait_for(state='visible', timeout=60000)
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        assert 'Paused' in debug.inner_text(), debug.inner_text()
        debug.get_by_role('button', name='Resume', exact=True).click()
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        debug.get_by_role('button', name='Close window', exact=True).click(); debug.wait_for(state='detached')
        out['resumedRows'] = rows(page); assert [r[1] for r in out['resumedRows']] == ['false', 'false', 'false', 'true'], out   # still 3x
        out['tps']['resumed3x'] = rate(); assert out['tps']['resumed3x'] >= (double * 0.95 if out['headroom'] else normal * 0.5), out

        # A Debug pause checks Pause; Normal from the menu resumes at the original rate.
        menu(page, '^Debug Options'); debug = page.locator('[data-browser-options="debug"]'); debug.wait_for(state='visible', timeout=60000)
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        debug.get_by_role('button', name='Pause', exact=True).click()
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        debug.get_by_role('button', name='Close window', exact=True).click(); debug.wait_for(state='detached')
        out['debugPausedRows'] = rows(page); assert [r[1] for r in out['debugPausedRows']] == ['true', 'false', 'false', 'false'], out
        choose(page, 'normal'); until(lambda: native(page, DEBUG)['running'], page); page.wait_for_timeout(1500)
        out['tps']['normalAgain'] = rate(); assert out['tps']['normalAgain'] <= 22 and (not out['headroom'] or out['tps']['normalAgain'] >= 18), out
        assert [r[1] for r in rows(page)] == ['false', 'true', 'false', 'false'], out
        assert not errors, errors
        page.close()

        # The speed is not stored: a reload starts at Normal.
        page, errors, poll, tick = start(context, origin, runtime)
        choose(page, '2x'); page.wait_for_timeout(500); page.close()
        page, errors, poll, tick = start(context, origin, runtime)
        out['reloadedRows'] = rows(page); assert [r[1] for r in out['reloadedRows']] == ['false', 'true', 'false', 'false'], out
        assert not errors, errors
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
