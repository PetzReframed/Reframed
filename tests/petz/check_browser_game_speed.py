"""Check the General Options speed slider, real tick rates, and Debug pause/resume with public controls."""
import argparse, json, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, close_general, DIALOG
from tests.petz.native_application_context import application_worker, native

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'game-speed'
DEBUG = 'R=>R.debugOptions.status()'
RATE = "async(R,C,G,ms)=>{const a=[G.performance.now(),R.snapshot().tick];await new Promise(r=>G.setTimeout(r,ms));const b=[G.performance.now(),R.snapshot().tick];return (b[1]-a[1])*1000/(b[0]-a[0]);}"


def open_speed(page):
    open_general(page)
    slider = page.locator(DIALOG).get_by_role('slider', name='Game Speed', exact=True)
    slider.wait_for(state='visible')
    return slider


def choose(page, name):
    rate = {'pause': 0, 'normal': 1}.get(name)
    if rate is None:
        rate = float(str(name).removesuffix('x'))
    slider = open_speed(page)
    slider.press('Home')
    for _ in range(round(rate * 2)):
        slider.press('ArrowRight')
    assert float(slider.input_value()) == rate
    close_general(page)
    page.locator(DIALOG).wait_for(state='detached')


def selected_rate(page):
    value = float(open_speed(page).input_value())
    close_general(page)
    page.locator(DIALOG).wait_for(state='detached')
    return value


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

        slider = open_speed(page)
        assert [slider.get_attribute(key) for key in ('min', 'max', 'step')] == ['0', '3', '0.5']
        assert slider.get_attribute('aria-valuetext') == '1× (Normal)'
        shot = OUT / f'speed-slider-{runtime}.png'
        page.screenshot(path=str(shot))
        out['sliderScreenshot'] = str(shot)
        close_general(page)
        page.locator(DIALOG).wait_for(state='detached')

        out['tps'] = {'normal': rate()}; out['overlay'] = {'normal': overlay()}
        for name in ('0.5x', '1.5x', '2x', '2.5x', '3x'):
            choose(page, name); page.wait_for_timeout(1500)
            out['tps'][name] = rate(); out['overlay'][name] = overlay()
            assert selected_rate(page) == float(name[:-1]), out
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
        out['pausedRate'] = selected_rate(page); assert out['pausedRate'] == 0, out
        menu(page, '^Debug Options'); debug = page.locator('[data-browser-options="debug"]'); debug.wait_for(state='visible', timeout=60000)
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        assert 'Paused' in debug.inner_text(), debug.inner_text()
        debug.get_by_role('button', name='Resume', exact=True).click()
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        debug.get_by_role('button', name='Close window', exact=True).click(); debug.wait_for(state='detached')
        out['resumedRate'] = selected_rate(page); assert out['resumedRate'] == 3, out
        out['tps']['resumed3x'] = rate(); assert out['tps']['resumed3x'] >= (double * 0.95 if out['headroom'] else normal * 0.5), out

        # A Debug pause checks Pause; Normal from the menu resumes at the original rate.
        menu(page, '^Debug Options'); debug = page.locator('[data-browser-options="debug"]'); debug.wait_for(state='visible', timeout=60000)
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        debug.get_by_role('button', name='Pause', exact=True).click()
        poll("()=>document.querySelector('[data-browser-options=debug] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        debug.get_by_role('button', name='Close window', exact=True).click(); debug.wait_for(state='detached')
        out['debugPausedRate'] = selected_rate(page); assert out['debugPausedRate'] == 0, out
        choose(page, 'normal'); until(lambda: native(page, DEBUG)['running'], page); page.wait_for_timeout(1500)
        out['tps']['normalAgain'] = rate(); assert out['tps']['normalAgain'] <= 22 and (not out['headroom'] or out['tps']['normalAgain'] >= 18), out
        assert selected_rate(page) == 1, out
        assert not errors, errors
        page.close()

        # The speed is not stored: a reload starts at Normal.
        page, errors, poll, tick = start(context, origin, runtime)
        choose(page, '2x'); page.wait_for_timeout(500); page.close()
        page, errors, poll, tick = start(context, origin, runtime)
        out['reloadedRate'] = selected_rate(page); assert out['reloadedRate'] == 1, out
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
