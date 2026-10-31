"""Port settings in General Options, the FPS / TPS overlay and the Go To website rows, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. Options > General
Options opens the original dialog 128 (procedure 40b0b0) with the port's
browser settings panel attached below its frame: Presentation FPS and the
FPS / TPS overlay switch. The original window must be pixel-identical with the
panel shown or hidden, and Debug Options no longer has a Presentation FPS
select. The overlay is absent while off; switched on it shows FPS and TPS
numbers that update after the dialog closes (TPS near the 20 Hz update rate),
persists in localStorage and disappears when switched off. Go To lists
www.petz.com and Petz Publisher by default; a second server with
PETZ_UI_HIDDEN=goto.www_petz_com,goto.petz_publisher leaves both rows and their
orphaned separator out while the other rows keep their command IDs.
The page runs in its default worker runtime; --runtime main pins the
main-thread runtime instead."""
import argparse, json, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start, menu, open_general, control, DIALOG
from tests.check_browser_native_goto import press
from tests.native_application_context import application_worker

ROOT = Path(__file__).parents[1]
OUT = ROOT / 'local' / 'fps-settings'
OVERLAY = '[data-rate-overlay]'
EXTENSION = DIALOG + ' [data-port-general-options]'
POPUP = "()=>[...document.querySelector('[data-native-track-popup]').children].map(e=>e.tagName==='HR'?'-':e.dataset.commandId??e.dataset.nativeSubmenu)"


def overlay_text(page):
    node = page.locator(OVERLAY)
    return node.inner_text() if node.count() else None


def rates(text):
    m = re.fullmatch(r'FPS (\d+|–)\s+TPS (\d+|–)', text.strip())
    assert m, text
    return [None if v == '–' else int(v) for v in m.groups()]


def goto_rows(page, poll, tick):
    press(page, poll, tick, 'global66aacc', 0x3c90)
    poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
    rows = page.evaluate(POPUP)
    page.keyboard.press('Escape')
    poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
    return rows


def run(browser, origin, hidden_origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        assert page.locator(OVERLAY).count() == 0 and page.evaluate("()=>localStorage.getItem('petz-port.fps-overlay')") is None
        out['gotoDefault'] = goto_rows(page, poll, tick)
        assert '11020' in out['gotoDefault'] and '11022' in out['gotoDefault'], out

        # Debug Options no longer holds the FPS select.
        menu(page, '^Debug Options'); debug = page.locator('[data-browser-options="debug"]'); debug.wait_for(state='visible', timeout=60000)
        assert debug.get_by_label('Presentation FPS', exact=True).count() == 0
        debug.get_by_role('button', name='Close', exact=True).click(); debug.wait_for(state='detached')

        open_general(page)
        extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        dialog = page.locator(DIALOG); box = dialog.bounding_box(); panel = extension.bounding_box()
        out['dialog'] = box; out['panel'] = panel
        assert abs(panel['y'] - (box['y'] + box['height'])) < 1 and abs(panel['width'] - box['width']) < 1, out
        shot = OUT / f'general-options-{runtime}.png'
        page.screenshot(path=str(shot), clip={'x': box['x'] - 4, 'y': box['y'] - 4, 'width': box['width'] + 8, 'height': box['height'] + panel['height'] + 8})
        out['screenshot'] = str(shot)
        clip = {k: box[k] for k in ('x', 'y', 'width', 'height')}
        with_panel = page.screenshot(clip=clip)
        page.evaluate("s=>{document.querySelector(s).style.display='none';}", EXTENSION)
        without_panel = page.screenshot(clip=clip)
        page.evaluate("s=>{document.querySelector(s).style.display='';}", EXTENSION)
        assert with_panel == without_panel, 'the original dialog must be pixel-identical with the port panel'
        out['originalPixelIdentical'] = True

        fps = extension.get_by_label('Presentation FPS', exact=True)
        out['fpsBefore'] = fps.input_value(); fps.select_option('60')
        poll("()=>localStorage.getItem('petz-port.frame-rate')==='60'")
        overlay_box = extension.get_by_label('Show FPS / TPS overlay', exact=True)
        assert not overlay_box.is_checked() and page.locator(OVERLAY).count() == 0
        overlay_box.check()
        poll("()=>localStorage.getItem('petz-port.fps-overlay')==='true'")
        poll("s=>document.querySelector(s)!==null", OVERLAY)
        control(page, 2).click()   # Cancel: the original options stay; the browser settings applied at once
        dialog.wait_for(state='detached', timeout=60000)
        assert page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')") == '60'
        samples = []
        for _ in range(6):
            page.wait_for_timeout(700); samples.append(overlay_text(page))
        out['overlaySamples'] = samples
        values = [rates(t) for t in samples[1:]]
        assert len(set(samples)) > 1 or all(v[0] and v[1] for v in values), samples
        last = values[-1]; out['overlayLast'] = last
        assert last[0] is not None and last[0] > 0 and last[1] is not None and 5 <= last[1] <= 25, samples
        shot = OUT / f'overlay-{runtime}.png'; page.screenshot(path=str(shot)); out['overlayScreenshot'] = str(shot)

        open_general(page); extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        assert extension.get_by_label('Presentation FPS', exact=True).input_value() == '60'
        overlay_box = extension.get_by_label('Show FPS / TPS overlay', exact=True); assert overlay_box.is_checked()
        overlay_box.uncheck(); poll("s=>document.querySelector(s)===null", OVERLAY)
        extension.get_by_label('Presentation FPS', exact=True).select_option(out['fpsBefore'])
        control(page, 1).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        assert page.evaluate("()=>localStorage.getItem('petz-port.fps-overlay')") == 'false' and page.locator(OVERLAY).count() == 0
        assert not errors, errors
        page.close()

        hidden_page, errors, poll, tick = start(context, hidden_origin, runtime)
        out['gotoHidden'] = goto_rows(hidden_page, poll, tick)
        default = out['gotoDefault']; i = default.index('11020')
        assert out['gotoHidden'] == default[:i - 1] + default[i + 2:], out   # the rows and the separator before them
        assert not errors, errors
        return out
    finally:
        context.close()


def serve(config):
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, **config})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    servers = [serve({}), serve({'hidden': ['goto.www_petz_com', 'goto.petz_publisher']})]
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                origins = [f'http://127.0.0.1:{s.server_port}' for s in servers]
                print(json.dumps(run(browser, *origins, args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        for s in servers: s.shutdown(); s.server_close()


if __name__ == '__main__':
    main()
