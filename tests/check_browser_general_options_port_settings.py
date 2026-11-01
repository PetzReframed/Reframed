"""Port settings in General Options, the FPS / TPS overlay and the Go To website rows, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. The game area is
at the top of the page with Save pets, Close game, Back up and Restore below
it, and at phone width the page itself does not scroll sideways (the game area
scrolls inside its viewport). Options > General
Options opens the original dialog 128 (procedure 40b0b0) with the port's
browser settings panel attached below its frame: Presentation FPS and the
FPS / TPS overlay and voice command feedback switches. The original window
must be pixel-identical with the panel shown or hidden, Debug Options no longer
has a Presentation FPS select, and Options has no port Frame Rate submenu. The
server sets PETZ_FPS=40, which Presentation FPS shows until a choice is made.
The overlay is absent while off; switched on it shows FPS and TPS numbers that
update after the dialog closes (TPS near the 20 Hz update rate), persists in
localStorage and disappears when switched off. The voice command feedback
switch is on by default, and switched off it is stored as false. After a
reload the panel shows the stored rate and both switches as left. Go To lists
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
FEEDBACK = 'Show voice command feedback'
OPTIONS_ROWS = "()=>[...document.querySelector('[role=menubar] [role=menu]').children].map(e=>e.tagName==='HR'?'-':e.textContent)"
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
    page.mouse.move(2, 2); page.wait_for_timeout(200); page.keyboard.press('Escape')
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
        # The game area is at the top of the page; its buttons and status line are below it.
        game = page.get_by_label('Petz game', exact=True).bounding_box()
        for name in ('Save pets', 'Close game', 'Back up', 'Restore'):
            assert page.get_by_role('button', name=name, exact=True).bounding_box()['y'] >= game['y'] + game['height'], name
        shot = OUT / f'layout-{runtime}.png'; page.screenshot(path=str(shot), full_page=True); out['layoutScreenshot'] = str(shot)
        page.set_viewport_size({'width': 390, 'height': 844})
        out['phone'] = page.evaluate("()=>({scrollWidth:document.documentElement.scrollWidth,innerWidth:innerWidth})")
        assert out['phone']['scrollWidth'] <= out['phone']['innerWidth'], out['phone']
        shot = OUT / f'layout-phone-{runtime}.png'; page.screenshot(path=str(shot), full_page=True); out['phoneScreenshot'] = str(shot)
        page.set_viewport_size({'width': 1200, 'height': 900})
        out['gotoDefault'] = goto_rows(page, poll, tick)
        assert '11020' in out['gotoDefault'] and '11022' in out['gotoDefault'], out

        # Options has its original rows, the port's panels and the port Game Speed submenu, and no Frame Rate submenu.
        page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
        page.locator('[role=menubar] [role=menu]').wait_for(state='visible')
        out['optionsRows'] = page.evaluate(OPTIONS_ROWS); page.keyboard.press('Escape')
        assert out['optionsRows'] == ['General Options...', 'Screen Saver Options...', '-', 'Cleanup', 'Sound Options...', 'Debug Options...', 'Cheat Options...', 'Voice Commands...', '-', 'Game Speed'], out['optionsRows']
        assert page.locator('[data-ui-control="menu.options.frame_rate"],[data-port-command="frame-rate"]').count() == 0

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
        def stable():   # the dialog paints after it opens; wait until two shots agree
            shot = page.screenshot(clip=clip)
            for _ in range(20):
                page.wait_for_timeout(250); again = page.screenshot(clip=clip)
                if again == shot: return shot
                shot = again
            raise AssertionError('the dialog did not settle')
        with_panel = stable()
        page.evaluate("s=>{document.querySelector(s).style.display='none';}", EXTENSION)
        without_panel = stable()
        page.evaluate("s=>{document.querySelector(s).style.display='';}", EXTENSION)
        assert with_panel == without_panel, 'the original dialog must be pixel-identical with the port panel'
        out['originalPixelIdentical'] = True

        fps = extension.get_by_label('Presentation FPS', exact=True)
        out['fpsBefore'] = fps.input_value(); assert out['fpsBefore'] == '40', out   # PETZ_FPS until a choice is made
        assert page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')") is None
        fps.select_option('60')
        poll("()=>localStorage.getItem('petz-port.frame-rate')==='60'")
        overlay_box = extension.get_by_label('Show FPS / TPS overlay', exact=True)
        assert not overlay_box.is_checked() and page.locator(OVERLAY).count() == 0
        overlay_box.check()
        poll("()=>localStorage.getItem('petz-port.fps-overlay')==='true'")
        feedback = extension.get_by_label(FEEDBACK, exact=True)
        assert feedback.is_checked() and page.evaluate("()=>localStorage.getItem('petz-port.voice-feedback')") is None   # on by default
        feedback.uncheck(); poll("()=>localStorage.getItem('petz-port.voice-feedback')==='false'")
        poll("s=>document.querySelector(s)!==null", OVERLAY)
        control(page, 2).click()   # Cancel: the original options stay; the browser settings applied at once
        dialog.wait_for(state='detached', timeout=60000)
        assert page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')") == '60'
        # The overlay's TPS must follow the native update counter: compare it with the
        # tick rate measured from the page snapshot over the same seconds (a loaded
        # host can run the game below 20 updates per second).
        samples = []; page.wait_for_timeout(1200); t0 = page.evaluate('()=>performance.now()'); k0 = tick()
        for _ in range(6):
            page.wait_for_timeout(700); samples.append(overlay_text(page))
        measured = (tick() - k0) * 1000 / (page.evaluate('()=>performance.now()') - t0)
        out['overlaySamples'] = samples; out['measuredTps'] = round(measured, 1)
        values = [rates(t) for t in samples]
        assert len(set(samples)) > 1, samples   # the text updates
        tps = sum(v[1] for v in values) / len(values); out['overlayMeanTps'] = round(tps, 1)
        assert all(v[0] is not None and v[1] is not None for v in values) and abs(tps - measured) <= max(3, measured * 0.25), out
        assert measured < 1 or any(v[0] > 0 for v in values), out
        shot = OUT / f'overlay-{runtime}.png'; page.screenshot(path=str(shot)); out['overlayScreenshot'] = str(shot)

        assert not errors, errors
        page.close()

        # A reload keeps all three browser settings.
        page, errors, poll, tick = start(context, origin, runtime)
        poll("s=>document.querySelector(s)!==null", OVERLAY)
        open_general(page); extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        assert extension.get_by_label('Presentation FPS', exact=True).input_value() == '60'
        overlay_box = extension.get_by_label('Show FPS / TPS overlay', exact=True); assert overlay_box.is_checked()
        feedback = extension.get_by_label(FEEDBACK, exact=True); assert not feedback.is_checked()
        out['reloaded'] = {'fps': '60', 'overlay': True, 'voiceFeedback': False}
        overlay_box.uncheck(); poll("s=>document.querySelector(s)===null", OVERLAY)
        feedback.check(); poll("()=>localStorage.getItem('petz-port.voice-feedback')==='true'")
        extension.get_by_label('Presentation FPS', exact=True).select_option(out['fpsBefore'])
        control(page, 1).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        assert page.evaluate("()=>localStorage.getItem('petz-port.fps-overlay')") == 'false' and page.locator(OVERLAY).count() == 0
        assert page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')") == out['fpsBefore']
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
    servers = [serve({'fps': 40}), serve({'hidden': ['goto.www_petz_com', 'goto.petz_publisher']})]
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
