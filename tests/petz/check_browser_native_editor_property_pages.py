"""Use the Editor's pages 7, 8, 11 and 16 with real input, in either browser runtime.

Uses the ordinary skip-pregame configuration and no native state, biology, randomness or procedure
overrides. Goto > Contact Sound opens page 7 (dialog 259): its page setup (10011910) fills the sound
list 0x4dd (100112f0) and a press on a row adds it to the contact sounds (+c94, 1000f910). Goto >
Bounciness opens page 8 (dialog 260): the trackbar 0x4de shows +c90 with its number (0x4e1) and label
(0x4e2), and moving it (WM_HSCROLL, 10016aea) stores the new value. Goto > All Properties Below Horizon
opens page 11 (dialog 263) with the same sounds, both combos, the bounciness and the Rollable and
Growable boxes. Goto > Background Sounds opens page 16 (dialog 268): the first group is checked, a row
joins it, Group 2 (10012f60) shows that group's empty selection and period, moving the vertical trackbar
(WM_VSCROLL, 10016bcf) changes the second group's period and label, and Group 1 shows its row again.
A double-click on a row of the subclassed list is WM_LBUTTONDOWN, WM_LBUTTONUP, WM_LBUTTONDBLCLK, WM_LBUTTONUP:
10017170 toggles the row on the press only, keeps the row under WM_LBUTTONDBLCLK (port bug fix) and passes the
rest to the ListBox, whose LBN_DBLCLK plays that row as Preview Sound does (port bug fix: dialog 259 says
"Double-Click a sound to play!"), so a double-click toggles the row once and plays it once. Page 8's trackbar (TBS_AUTOTICKS) draws a tick
every 20 under its thumb; pages 11 and 16 (TBS_NOTICKS) draw none.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_editor_property_pages --runtime worker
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
from tests.petz.check_browser_native_editor_sounds import SOUNDS, PLAYED

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local/editor-media3'
# The Editor's page fields: +c94 contact sounds, +c84/+c88 combos, +c90 bounciness, +c8c/+c8d, +f04 the group,
# +d44 the four groups' sounds and +d74 their periods.
STATE = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},text=p=>{const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const names=o=>{const n=i32(a,o+4),d=heap.readPointer(a,o);return Array.from({length:n},(_,k)=>text(heap.readPointer(d,k*4)));};
 return{page:i32(a,0xdd4),contact:names(0xc94),c84:i32(a,0xc84),c88:i32(a,0xc88),c90:i32(a,0xc90),roll:heap.bytes(a)[0xc8c],grow:heap.bytes(a)[0xc8d],group:i32(a,0xf04),groups:[0,1,2,3].map(g=>names(0xd44+g*12)),periods:[0,1,2,3].map(g=>i32(a,0xd74+g*4)),stack:heap.stackDiagnostics()};}"""
# The mouse messages 10017170 passes on (CallWindowProcA), recorded from the first call.
SPY = r"""R=>{const w=R.owners.world;if(!w.nativeCallWindowSpy){const f=w.callWindowProcA,log=[];w.nativeCallWindowSpy=log;w.callWindowProcA=function(p,h,m,...a){if(m>=0x200&&m<=0x20f)log.push(m);return f.call(this,p,h,m,...a);};}return w.nativeCallWindowSpy.splice(0);}"""
# A trackbar's range input box and tick layers (position and size of each), in its own pixels.
TICS = """e=>{const t=e.querySelector('.nd-tics'),i=e.querySelector('input[type=range]'),cs=t&&getComputedStyle(t);return{width:e.offsetWidth,height:e.offsetHeight,input:[i.offsetLeft,i.offsetTop,i.offsetWidth,i.offsetHeight],tics:cs?cs.backgroundPosition.split(', '):null,sizes:cs?cs.backgroundSize.split(', '):null};}"""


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

        control = lambda d, n: d.locator(f'[data-native-control-id="{n}"]')
        rows = lambda d: d.locator('[data-native-control-id="1245"] [role=option]')
        selected = lambda d: [r.inner_text() for r in rows(d).all() if r.get_attribute('aria-selected') == 'true']
        row = lambda d, name: d.locator('[data-native-control-id="1245"] [role=option]', has_text=name).first

        start(page, poll, runtime, origin)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Editor'); d = dialog(252)
        # Page 7: the playscene editor's .wav files, then a press on Bird1.wav adds it to +c94.
        menu(d, 'Goto', 'Contact Sound'); d = dialog(259); wait(3)
        out['contactRows'] = rows(d).count(); out['contactStart'] = state()
        assert out['contactRows'] > 2 and out['contactStart']['page'] == 7 and selected(d) == [], out
        row(d, 'Bird1.wav').click(); wait(3)
        out['contact'] = {'state': state(), 'selected': selected(d)}
        assert out['contact']['state']['contact'] == ['Bird1.wav'] and out['contact']['selected'] == ['Bird1.wav'], out
        native(page, SPY); native(page, SOUNDS)
        for want in (['Bird1.wav', 'Wind1.wav'], ['Bird1.wav']):
            before = len(native(page, PLAYED)); row(d, 'Wind1.wav').dblclick(); wait(6)
            double = {'state': state()['contact'], 'selected': selected(d), 'passed': native(page, SPY), 'played': [(p['name'] or '').split('\\')[-1].lower() for p in native(page, PLAYED)[before:]]}
            out.setdefault('double', []).append(double)
            assert sorted(double['state']) == want and double['selected'] == double['state'] and double['passed'] == [0x202, 0x203, 0x202] and double['played'] == ['wind1.wav'], out
        page.screenshot(path=str(OUT / f'browser-editor-contact-{runtime}.png'))
        # Page 8: the trackbar shows +c90; moving it stores the value, its number and its label.
        menu(d, 'Goto', 'Bounciness'); d = dialog(260); wait(3)
        track = control(d, 1246).locator('input[type=range]')
        out['bounceTics'] = t = control(d, 1246).evaluate(TICS)
        assert t['input'] == [8, 2, t['width'] - 16, 21] and t['sizes'] == ['1px 4px'] * 2 + ['1px 3px'] * 4, out
        assert [x.split(' ') for x in t['tics']] == [[f"{13 + (t['width'] - 27) * v // 100}px", '25px'] for v in (0, 100, 20, 40, 60, 80)], out
        out['bounceStart'] = {'value': track.input_value(), 'number': control(d, 1249).inner_text(), 'label': control(d, 1250).inner_text(), 'state': state()}
        assert out['bounceStart']['value'] == str(out['bounceStart']['state']['c90']) == out['bounceStart']['number'], out
        track.focus(); [page.keyboard.press('ArrowRight') for _ in range(30)]; wait(3)
        out['bounce'] = {'value': track.input_value(), 'number': control(d, 1249).inner_text(), 'label': control(d, 1250).inner_text(), 'state': state()}
        assert out['bounce']['state']['c90'] == int(out['bounce']['value']) == int(out['bounce']['number']) > out['bounceStart']['state']['c90'], out
        assert out['bounce']['label'] != out['bounceStart']['label'], out
        page.screenshot(path=str(OUT / f'browser-editor-bounciness-{runtime}.png'))
        # Page 11: the same sound list and value, both combos, and the two boxes.
        menu(d, 'Goto', 'All Properties Below Horizon'); d = dialog(263); wait(3)
        out['summary'] = {'selected': selected(d), 'foot': control(d, 1242).locator('option').count(), 'hole': control(d, 1253).locator('option').count(),
                          'value': control(d, 1246).locator('input[type=range]').input_value(), 'number': control(d, 1249).inner_text(), 'label': control(d, 1250).inner_text(),
                          'roll': control(d, 1234).get_attribute('aria-checked'), 'grow': control(d, 1254).get_attribute('aria-checked'), 'state': state()}
        s = out['summary']
        out['summaryTics'] = t = control(d, 1246).evaluate(TICS)
        assert t['tics'] is None and t['input'] == [8, 2, t['width'] - 16, 21], out
        assert s['selected'] == ['Bird1.wav'] and (s['foot'], s['hole']) == (5, 4) and s['value'] == s['number'] == out['bounce']['value'] and s['label'] == out['bounce']['label'], out
        assert s['roll'] == ('true' if s['state']['roll'] == 1 else 'false') and s['grow'] == ('true' if s['state']['grow'] == 1 else 'false'), out
        page.screenshot(path=str(OUT / f'browser-editor-summary-{runtime}.png'))
        # Page 16: the first group, a row in it, the second group and its period, then the first group again.
        menu(d, 'Goto', 'Background Sounds'); d = dialog(268); wait(3)
        radios = lambda: [control(d, n).get_attribute('aria-checked') for n in range(0x4f8, 0x4fc)]
        period = control(d, 0x4f1).locator('input[type=range]')
        out['backgroundStart'] = {'radios': radios(), 'value': period.input_value(), 'label': control(d, 1246).inner_text(), 'state': state()}
        b = out['backgroundStart']
        out['periodTics'] = t = control(d, 0x4f1).evaluate(TICS)
        assert t['tics'] is None and t['input'] == [2, 8, 21, t['height'] - 16], out
        assert b['radios'] == ['true', 'false', 'false', 'false'] and b['value'] == str(b['state']['periods'][0]) and b['state']['group'] == 0, out
        row(d, 'Wind1.wav').click(); wait(3)
        assert state()['groups'][0] == ['Wind1.wav'], state()
        control(d, 0x4f9).click(); wait(3)
        out['second'] = {'radios': radios(), 'selected': selected(d), 'value': period.input_value(), 'label': control(d, 1246).inner_text(), 'state': state()}
        s2 = out['second']
        assert s2['state']['group'] == 1 and s2['radios'] == ['false', 'true', 'false', 'false'] and s2['selected'] == [] and s2['value'] == str(s2['state']['periods'][1]), out
        assert s2['state']['groups'][0] == ['Wind1.wav'], out
        box = period.bounding_box()
        assert box['height'] > box['width'], ('TBS_VERT', box)
        period.focus(); [page.keyboard.press('ArrowDown') for _ in range(25)]; wait(3)
        out['moved'] = {'value': period.input_value(), 'label': control(d, 1246).inner_text(), 'state': state()}
        m = out['moved']
        assert m['state']['periods'][1] == int(m['value']) != s2['state']['periods'][1] and m['state']['periods'][0] == b['state']['periods'][0], out
        assert m['label'] != s2['label'], out
        page.screenshot(path=str(OUT / f'browser-editor-background-{runtime}.png'))
        control(d, 0x4f8).click(); wait(3)
        out['first'] = {'radios': radios(), 'selected': selected(d), 'value': period.input_value(), 'label': control(d, 1246).inner_text(), 'state': state()}
        f = out['first']
        assert f['state']['group'] == 0 and f['selected'] == ['Wind1.wav'] and f['value'] == b['value'] and f['label'] == b['label'], out
        assert f['state']['stack'] == {'frames': 0, 'bytes': 0} and not errors, (out, errors)
        print(json.dumps({'stage': 'editor-property-pages-accepted', 'result': out}), flush=True)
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
