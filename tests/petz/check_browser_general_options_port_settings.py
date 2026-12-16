"""Integrated General Options settings, live preview/rollback and persistence.
Real input checks desktop/small layout, FPS/overlay/voice choices, Cancel
rollback, Escape/titlebar keeping (the window has no OK button), the neglect choices in
Behavior Options (moved there from General Options), persistence across reload, rate telemetry,
website menu visibility and strict shutdown. Each run owns fresh browser storage
and free-port servers. --runtime main selects main; default selects worker.
"""
import argparse, json, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, close_general, control, DIALOG
from tests.petz.check_browser_native_goto import press
from tests.petz.native_application_context import application_worker, native, wait_native
from tests.petz.check_browser_native_snow_decoration import close_observed

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'fps-settings'
OVERLAY = '[data-rate-overlay]'
FEEDBACK = 'Show Voice Command Feedback'
PUT_AWAY = 'Prevent Neglect While Put Away'
OFFLINE = 'Prevent Neglect While Game Is Closed'
NEGLECT_STATE = 'R=>[R.owners.world.nativeNeglectPutAway,R.owners.world.nativeNeglectOffline]'

def neglect_state(page, expected):
    wait_native(page, '(R,C,G,want)=>JSON.stringify([R.owners.world.nativeNeglectPutAway,R.owners.world.nativeNeglectOffline])===JSON.stringify(want)', expected)

def open_behavior(page):
    """Options > Behavior Options, loaded: its boxes are enabled once the game's choices have arrived."""
    menu(page, '^Behavior Options'); panel = page.locator('[data-browser-options="behavior"]'); panel.wait_for(state='visible', timeout=60000)
    panel.locator('[data-behavior-switch="neglectPutAway"]:not([disabled])').wait_for(state='visible', timeout=60000)
    return panel

OPTIONS_ROWS = "()=>[...document.querySelector('[role=menubar] [role=menu]').children].map(e=>e.tagName==='HR'?'-':e.textContent)"
EXTENSION = DIALOG + ' [data-port-general-options]'
POPUP = "()=>[...document.querySelector('[data-native-track-popup]').children].map(e=>e.tagName==='HR'?'-':e.dataset.commandId??e.dataset.nativeSubmenu)"


def overlay_text(page):
    node = page.locator(OVERLAY)
    return node.inner_text() if node.count() else None


def rates(text):
    m = re.fullmatch(r'FPS (\d+|ג€“)\s+TPS (\d+|ג€“)(?:\s+GPU \w+)?', text.strip())
    assert m, text
    return [None if v == 'ג€“' else int(v) for v in m.groups()]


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
        # The removed footer action must not return outside the game viewport.
        assert page.get_by_role('button',name='Close game',exact=True).count()==0
        shot = OUT / f'layout-{runtime}.png'; page.screenshot(path=str(shot), full_page=True); out['layoutScreenshot'] = str(shot)
        page.set_viewport_size({'width': 390, 'height': 844})
        out['phone'] = page.evaluate("()=>({scrollWidth:document.documentElement.scrollWidth,innerWidth:innerWidth})")
        assert out['phone']['scrollWidth'] <= out['phone']['innerWidth'], out['phone']
        shot = OUT / f'layout-phone-{runtime}.png'; page.screenshot(path=str(shot), full_page=True); out['phoneScreenshot'] = str(shot)
        page.set_viewport_size({'width': 1200, 'height': 900})
        out['gotoDefault'] = goto_rows(page, poll, tick)
        assert '11020' in out['gotoDefault'] and '11022' in out['gotoDefault'], out

        # Options has its original rows, the port's panels (Hosts Options among them) with Game Speed and Presentation FPS inside General Options.
        page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
        page.locator('[role=menubar] [role=menu]').wait_for(state='visible')
        out['optionsRows'] = page.evaluate(OPTIONS_ROWS); page.keyboard.press('Escape')
        assert out['optionsRows'] == ['General Options...', 'Hosts Options...', 'Sound Options...', 'Voice Commands Options...', 'Behavior Options...', 'Mutation Options...', 'Hex Options...', 'Keybind Options...', 'Online Options...', '-', 'Cheat Options...', 'Debug Options...', '-', 'Cleanup'], out['optionsRows']
        assert page.locator('[data-ui-control="menu.options.frame_rate"],[data-port-command="frame-rate"]').count() == 0

        # Debug Options no longer holds the FPS select.
        menu(page, '^Debug Options'); debug = page.locator('[data-browser-options="debug"]'); debug.wait_for(state='visible', timeout=60000)
        assert debug.get_by_label('Presentation FPS', exact=True).count() == 0
        debug.get_by_role('button', name='Close window', exact=True).click(); debug.wait_for(state='detached')

        open_general(page)
        extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        dialog = page.locator(DIALOG)
        from tests.petz.check_browser_classic_panels import general_layout, general_reflow
        out['generalLayout'] = general_layout(page, runtime)
        page.screenshot(path=str(OUT / f'general-options-{runtime}.png'), full_page=True)
        page.set_viewport_size({'width': 700, 'height': 600})  # phone mode: General Options is one scrollable column
        out['generalSmallLayout'] = general_reflow(page)
        page.screenshot(path=str(OUT / f'general-options-small-{runtime}.png'), full_page=True)
        page.set_viewport_size({'width': 1200, 'height': 900})
        fps = extension.get_by_label('Presentation FPS', exact=True)
        out['fpsBefore'] = fps.input_value(); assert out['fpsBefore'] == '40', out   # PETZ_FPS until a choice is made
        assert page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')") is None
        fps.select_option('60')
        poll("()=>localStorage.getItem('petz-port.frame-rate')==='60'")
        overlay_box = extension.get_by_label('Show FPS / TPS Overlay', exact=True)
        assert not overlay_box.is_checked() and page.locator(OVERLAY).count() == 0
        overlay_box.check()
        poll("()=>localStorage.getItem('petz-port.fps-overlay')==='true'")
        feedback = extension.get_by_label(FEEDBACK, exact=True)
        assert feedback.is_checked() and page.evaluate("()=>localStorage.getItem('petz-port.voice-feedback')") is None   # on by default
        feedback.uncheck(); poll("()=>localStorage.getItem('petz-port.voice-feedback')==='false'")
        poll("s=>document.querySelector(s)!==null", OVERLAY)
        weather = extension.get_by_label('Fast Weather', exact=True)
        # Adoptable pigs and bunnies is the box of File > Local Files' Breeds: Pigz and Bunnyz now, not a General Options control.
        assert weather.count() == 0 and extension.get_by_label('Adoptable pigs and bunnies (on reload)', exact=True).count() == 0
        # The port's pet rules are Behavior Options' now (the Catz Goals list and Extra Options), not General Options controls.
        for moved in (PUT_AWAY, OFFLINE, 'Cats Hunt And Eat Mice', 'Petz Grow Up While Game Is Closed'):
            assert extension.get_by_label(moved, exact=True).count() == 0, moved
        assert extension.locator('[data-options-group="pets"]').count() == 0
        neglect_state(page, [True, True])
        control(page, 2).click()
        dialog.wait_for(state='detached', timeout=60000)
        open_general(page)
        extension = page.locator(EXTENSION)
        poll("s=>document.querySelector(s+' select')!==null", EXTENSION)
        assert extension.get_by_label('Presentation FPS', exact=True).input_value() == '40'
        assert not extension.get_by_label('Show FPS / TPS Overlay', exact=True).is_checked()
        assert extension.get_by_label(FEEDBACK, exact=True).is_checked()
        assert extension.get_by_label('Fast Weather', exact=True).count() == 0
        # Escape and the titlebar X keep a change (the window has no OK button); only the Cancel button puts it back.
        for dismissal, keep in [('escape', False), ('caption', True)]:
            box = extension.get_by_label(FEEDBACK, exact=True)
            if keep: box.check()
            else: box.uncheck()
            poll("v=>localStorage.getItem('petz-port.voice-feedback')===v", 'true' if keep else 'false')
            if dismissal == 'escape': page.keyboard.press('Escape')
            else: dialog.get_by_label('Close window', exact=True).click()
            dialog.wait_for(state='detached', timeout=60000)
            assert page.evaluate("()=>localStorage.getItem('petz-port.voice-feedback')") == ('true' if keep else 'false'), dismissal
            open_general(page)
            extension = page.locator(EXTENSION)
            poll("s=>document.querySelector(s+' select')!==null", EXTENSION)
            assert extension.get_by_label(FEEDBACK, exact=True).is_checked() == keep, dismissal
        extension.get_by_label('Presentation FPS', exact=True).select_option('60')
        extension.get_by_label('Show FPS / TPS Overlay', exact=True).check()
        extension.get_by_label(FEEDBACK, exact=True).uncheck()
        close_general(page)
        dialog.wait_for(state='detached', timeout=60000)
        assert page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')") == '60'
        # The two neglect switches in Behavior Options (Extra Options, below the tabs): a tick applies at once, and the
        # title bar X keeps the change and Cancel restores the opening choices.
        panel = open_behavior(page)
        assert panel.get_by_label(PUT_AWAY, exact=True).is_checked() and panel.get_by_label(OFFLINE, exact=True).is_checked()
        assert panel.get_by_role('button', name='OK', exact=True).count() == 1 and panel.get_by_role('button', name='Cancel', exact=True).count() == 1
        panel.get_by_label(PUT_AWAY, exact=True).uncheck()
        panel.get_by_label(OFFLINE, exact=True).uncheck()
        neglect_state(page, [False, False])
        panel.get_by_label(PUT_AWAY, exact=True).check()
        neglect_state(page, [True, False])
        panel.get_by_label(OFFLINE, exact=True).check()
        neglect_state(page, [True, True])
        panel.get_by_role('button', name='Close window', exact=True).click(); panel.wait_for(state='detached')
        neglect_state(page, [True, True])
        panel = open_behavior(page)
        assert panel.get_by_label(PUT_AWAY, exact=True).is_checked() and panel.get_by_label(OFFLINE, exact=True).is_checked()
        panel.get_by_label(OFFLINE, exact=True).uncheck()
        neglect_state(page, [True, False])
        panel.get_by_role('button', name='Cancel', exact=True).click(); panel.wait_for(state='detached')
        neglect_state(page, [True, True])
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
        close_observed(page, poll, lambda value: out.setdefault('closed', []).append(value))
        page.close()

        # A reload keeps all three browser settings.
        page, errors, poll, tick = start(context, origin, runtime)
        poll("s=>document.querySelector(s)!==null", OVERLAY)
        open_general(page); extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        assert extension.get_by_label('Presentation FPS', exact=True).input_value() == '60'
        overlay_box = extension.get_by_label('Show FPS / TPS Overlay', exact=True); assert overlay_box.is_checked()
        feedback = extension.get_by_label(FEEDBACK, exact=True); assert not feedback.is_checked()
        neglect_state(page, [True, True])
        assert page.evaluate("()=>['petz-port.neglect-put-away','petz-port.neglect-offline'].map(k=>localStorage.getItem(k))") == ['true','true']
        out['reloaded'] = {'fps': '60', 'overlay': True, 'voiceFeedback': False, 'neglectPutAway': True, 'neglectOffline': True}
        overlay_box.uncheck(); poll("s=>document.querySelector(s)===null", OVERLAY)
        feedback.check(); poll("()=>localStorage.getItem('petz-port.voice-feedback')==='true'")
        extension.get_by_label('Presentation FPS', exact=True).select_option(out['fpsBefore'])
        close_general(page); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        # Behavior Options shows the kept neglect choices; one is cleared there and kept with the titlebar X.
        panel = open_behavior(page)
        assert panel.get_by_label(PUT_AWAY, exact=True).is_checked() and panel.get_by_label(OFFLINE, exact=True).is_checked()
        panel.get_by_label(PUT_AWAY, exact=True).uncheck()
        neglect_state(page, [False, True])
        panel.locator('.nd-close').click(); panel.wait_for(state='detached')
        assert page.evaluate("()=>localStorage.getItem('petz-port.fps-overlay')") == 'false' and page.locator(OVERLAY).count() == 0
        assert page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')") == out['fpsBefore']
        assert page.evaluate("()=>['petz-port.neglect-put-away','petz-port.neglect-offline'].map(k=>localStorage.getItem(k))") == ['false','true']
        neglect_state(page, [False, True])
        assert not errors, errors
        close_observed(page, poll, lambda value: out.setdefault('closed', []).append(value))
        page.close()

        hidden_page, errors, poll, tick = start(context, hidden_origin, runtime)
        out['gotoHidden'] = goto_rows(hidden_page, poll, tick)
        default = out['gotoDefault']; i = default.index('11020')
        assert out['gotoHidden'] == default[:i - 1] + default[i + 2:], out   # the rows and the separator before them
        assert not errors, errors
        close_observed(hidden_page, poll, lambda value: out.setdefault('closed', []).append(value))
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
