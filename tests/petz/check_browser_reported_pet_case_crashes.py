"""Reported pet and Case game stops, replayed with real input on the production page.

Player reports (2026-10-31, worker runtime, Family Room):
- pressing the Hermit Crab's Case row (the Cheat Options "Unlock
  supported toys" button listed it) reached the Case geometry's away placement
  of a toy with no away strip. The Case now refuses the crab and Unlock no
  longer lists it, so the row an older save holds is appended natively first;
- stroking a cat lying in a Wicker Basket reached HandlePetting's
  cast of the pet's Host.

The imported original cat is read only. Real input only: page import, Case
presses, drags and releases, a right-button scruff carry and left-button
strokes. Native reads locate the scruff pixels and observe states; apart from
the older save's crab row, no actor, flag, timer or RNG result is set. Default worker; --runtime main runs the same
input on the main thread.
"""
import argparse
import hashlib
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_goto import built_cat, IS_CAT, PET, AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_carrying import SCRUFF
from tests.petz.check_browser_native_case_shells_crab import OLD_ROW

ROOT = Path(__file__).parents[2]
CAT_FILE = None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
STATE = r"""R=>{const{world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),tok=x=>x?h.token(x):0;
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),cat=all.find(a=>""" + IS_CAT + r"""(a));
 const toy=a=>{const s=a.execution;return{token:tok(a),host:tok(s.field3430),module:s.field0.module?.container,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:tok(s.field3b64)===tok(w.global66a820),held:s.field3c38===w.global66a338};};
 return{tick:sh.field368,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  toys:all.filter(a=>['Toyz/Hermit Crab.toy','Toyz/Wicker Basket.toy'].includes(a.execution.field0?.module?.container)).map(toy),
  cat:cat?{state:cat.stateMachine.field4,rect:[cat.execution.field140,cat.execution.field144,cat.execution.field148,cat.execution.field14c],host:tok(cat.execution.field3b64),held:cat.execution.field3c38===w.global66a338,deferred:cat.execution.flag4a7c}:null};}"""
# The cat's own +318 point and its +328 rectangle of the basket (as StateDropped tests them).
FIT = r"""async(R,C,G,token)=>{const{createNativePetState10}=await import('/petz/native-pet-state10.js'),{createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js');
 const{world:w,heap:h,manager:m}=R.owners,all=m.actors.slice(0,m.actorCount).filter(Boolean),cat=all.find(a=>""" + IS_CAT + r"""(a)),basket=all.find(a=>h.token(a)===token);
 const p=createNativePetRelativePoint(w).relativePoint(cat,{},cat),r=createNativePetState10(w).invoke(cat,cat.execution.field0,0x328,{},basket);
 return{p:[p.field0,p.field4],r:[r.field0,r.field4,r.field8,r.fieldc]};}"""


def run(browser, origin, runtime):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime}
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
        page.on('worker', lambda worker: worker.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                snapshot = page.evaluate(SNAPSHOT)
                if snapshot['error'] or errors:
                    page.wait_for_timeout(1000)
                    raise RuntimeError('\n'.join(([snapshot['error']] if snapshot['error'] else []) + errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notice.first.get_by_role('button').first.click()
                    continue
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda count: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + count)
        state = lambda: native(page, STATE)
        progress = lambda label, **data: print(json.dumps({'stage': label, 'runtime': runtime, **data}), flush=True)

        def point(x, y):
            t = state()['transform']
            return t['left'] + x * t['sx'], t['top'] + y * t['sy']

        def move(x, y, steps=8):
            page.mouse.move(*point(x, y), steps=steps)
            wait(2)

        def case_row(filename):
            row = native(page, CASE_ROW, filename)
            for _ in range(6):
                if row:
                    return row
                nav = native(page, NAV, filename)
                assert nav['index'] >= 0, nav
                move(*centre(nav['knob']))
                page.mouse.down()
                wait(3)
                for _ in range(6):
                    nav = native(page, NAV, filename)
                    target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                    desired = nav['start'] + (nav['end'] - nav['start']) * target / nav['max']
                    current = centre(nav['knob'])[0]
                    move(max(current - 30, min(current + 30, desired)), centre(nav['knob'])[1], 1)
                    wait(5)
                    if native(page, CASE_ROW, filename):
                        break
                page.mouse.up()
                wait(5)
                row = native(page, CASE_ROW, filename)
            if row:
                return row
            raise AssertionError({'case': native(page, NAV, filename)})

        def from_case(filename, x, y):
            row = case_row(filename)
            move(row['x'], row['y'])
            page.mouse.down()
            wait(3)
            held = [t for t in state()['toys'] if t['module'] == 'Toyz/' + filename and t['held']]
            assert len(held) == 1, state()
            move(x, y, 12)
            page.mouse.up()
            wait(12)
            placed = [t for t in state()['toys'] if t['token'] == held[0]['token']]
            assert placed and placed[0]['inArea'] and not placed[0]['held'], state()
            return placed[0]

        page.locator('input[type=file]').set_input_files(CAT_FILE)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
        page.get_by_role('button', name='Run', exact=True).click()
        intro, until = [], time.monotonic() + 240
        while time.monotonic() < until:
            snapshot = page.evaluate(SNAPSHOT)
            if snapshot['error'] or errors:
                raise RuntimeError(snapshot['error'] or '\n'.join(errors))
            if snapshot['phase'] == 'playing' and snapshot['tick'] >= 20:
                break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in intro:
                    intro.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled():
                            button.click()
                            break
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main') == runtime
        if native(page, AREA) != 'Family Room':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        admissions, until = 0, time.monotonic() + 300
        while True:
            poll('()=>true')
            pets = native(page, PET)
            if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16):
                break
            if time.monotonic() > until:
                raise AssertionError({'admission': pets})
            if not pets and admissions < 3:
                admit_native_case_pet(page, poll)
                admissions += 1
            page.wait_for_timeout(200)
        menu(page, '^Cheat Options')
        panel = page.locator('[data-browser-options="cheat"]')
        panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy)
        unlock_supported_toys(panel)
        poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''
        panel.get_by_role('button', name='Close window', exact=True).click()

        # An older save's Hermit Crab row puts a crab on the cursor; it is dropped on the floor.
        assert native(page, OLD_ROW)
        result['crab'] = from_case('Hermit Crab.toy', 640, 520)
        progress('crab-out-of-case', crab=result['crab'])

        # A Wicker Basket on the floor, the cat carried into it, then stroked.
        basket = from_case('Wicker Basket.toy', 450, 420)
        result['basket'] = basket
        fit = lambda: native(page, FIT, basket['token'])
        inside = lambda f: f['r'][0] <= f['p'][0] < f['r'][2] and f['r'][1] - 50 <= f['p'][1] < f['r'][3] - 50
        held = None
        for attempt in range(80):
            scruff = native(page, SCRUFF)
            if scruff and not scruff.get('missing'):
                page.mouse.move(scruff['x'], scruff['y'])
                page.mouse.down(button='right')
                wait(2)
                cat = state()['cat']
                if cat['state'] == 9 and cat['held']:
                    held = scruff
                    break
                page.mouse.up(button='right')
            wait(3)
        assert held, state()['cat']
        at = {'x': held['x'], 'y': held['y']}
        t = state()['transform']
        for _ in range(150):
            f = fit()
            if inside(f):
                break
            want = ((f['r'][0] + f['r'][2]) // 2, (f['r'][1] + f['r'][3]) // 2 - 50)
            at = {'x': at['x'] + max(-12, min(12, want[0] - f['p'][0])) * t['sx'],
                  'y': at['y'] + max(-12, min(12, want[1] - f['p'][1])) * t['sy']}
            page.mouse.move(at['x'], at['y'])
            wait(1)
            assert state()['cat']['held'], state()['cat']
        # Release in the update that finds the cat over the basket; a held cat still sways.
        assert inside(f), f
        page.mouse.up(button='right')
        for _ in range(300):
            wait(1)
            if state()['cat']['state'] == 40:
                break
        cat = state()['cat']
        assert cat['state'] == 40 and cat['host'] == basket['host'], cat
        progress('cat-in-basket', cat=cat)
        states, deferred = set(), False
        for n in range(30):
            l, top, r, bottom = state()['cat']['rect']
            page.mouse.move(*point((l + r) // 2 + (6 if n % 2 else -6), (top + bottom) // 2))
            if n == 0:
                page.mouse.down()
            wait(1)
            cat = state()['cat']
            states.add(cat['state'])
            deferred = deferred or cat['deferred'] == 1
            if cat['state'] != 40:
                break
        page.mouse.up()
        wait(10)
        result['stroke'] = {'states': sorted(states), 'deferred': deferred}
        progress('cat-stroked-in-basket', **result['stroke'])
        assert deferred, result
        assert 0x34 not in states, result
        assert not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        print(json.dumps({'stage': 'reported-pet-case-crashes-accepted', 'result': result}), flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage': 'reported-pet-case-crashes-failure', 'runtime': runtime, 'snapshot': page.evaluate(SNAPSHOT), 'state': native(page, STATE)}), flush=True)
                page.screenshot(path=str(ROOT / f'local/reported-pet-case-crashes/{runtime}-failure.png'))
            except Exception as error:
                print('Diagnostic failure: ' + str(error), flush=True)
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'reported-pet-case-crashes', help='folder for the cat built for the run')
    args = parser.parse_args()
    global CAT_FILE
    CAT_FILE = built_cat(args.out)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
