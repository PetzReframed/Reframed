"""Real-click treat press on the Olive Treat Dish, Popcorn and Cotton Candy Treat Boxes.

Disclosed setup: Cheat Options "Unlock supported toys", then public Case Search for each box, a
real press on its Case cell, a drag to the floor and a release. No pets.
For each box a real left press in the middle of the visible treats must take a treat (the
cursor holds a Sprite_Trea), and a press on the lower body must pick up the box itself.
--measure only places the boxes, records rectangles and saves crops.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, menu, unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA, BUTTON, SNAPSHOT, travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH

ROOT = Path(__file__).resolve().parents[2]
BOXES = ['Olive Treat Dish', 'Popcorn Treat Box', 'Cotton Candy Treat Box']
# Rows below the box's top edge: the middle of the visible treats (olives fill rows 1..33 of the
# 44-row dish; popcorn and cotton candy rows 3..25 of the 71-row boxes) and the lower body.
PILE = {'Olive Treat Dish': 17, 'Popcorn Treat Box': 14, 'Cotton Candy Treat Box': 14}
BODY = {'Olive Treat Dish': 39, 'Popcorn Treat Box': 57, 'Cotton Candy Treat Box': 57}
# Floor spots in client pixels, clear of the Case: four per row.
SPOTS = [(480 + 130 * (i % 4), 470 + 150 * (i // 4)) for i in range(12)]
STATE = r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{world:w,heap:h,manager:m}=R.owners,all=m.actors.slice(0,m.actorCount).filter(Boolean),kind=x=>nativeFamilyRoomToyKind(x.execution.field0),rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const boxes=all.filter(x=>kind(x)==='tbox'&&x.execution.field3b64===w.global66a820).map(x=>{const s=x.execution,host=s.field3430,inside=Array.from({length:host.field114},(_,i)=>h.readPointer(host.field110,i*4)).filter(Boolean);
  return{module:s.field0.module.container.slice(5,-4),token:h.token(x),rect:rect(s),inner:[s.field3c68,s.field3c6c,s.field3c70,s.field3c74],treats:inside.map(t=>({token:h.token(t),rect:rect(t.execution),grab:[t.execution.field3bb0,t.execution.field3bb4,t.execution.field3bb8,t.execution.field3bbc]}))};});
 const held=w.global66a088.fieldc;
 return{tick:w.getShlGlobals().field368,boxes,held:held?{token:h.token(held),kind:kind(held),module:held.execution.field0.module?.container}:null};}"""


def run(browser, origin, runtime, out, measure, names):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, service_workers='block')
    result = {'runtime': runtime, 'boxes': {}}; page = None
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        assert ('worker' if application_worker(page) else 'main') == runtime
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)
        state = lambda: native(page, STATE)

        def page_point(x, y):
            t = native(page, VIEW)['transform']
            return t['left'] + x * t['sx'], t['top'] + y * t['sy']

        def move(x, y, steps=8):
            page.mouse.move(*page_point(x, y), steps=steps); wait(2)

        current = native(page, AREA); result['startArea'] = current
        if current != 'Family Room':
            adoption = current == 'Adoption Center'
            travel(page, poll, tick, 'global66aacc' if adoption else 'global66ab54', 0x3c90 if adoption else 0x3ca4, 'Family Room'); wait(25)
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy); unlock_supported_toys(panel); poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        if native(page, CASE)['size'] != 1:
            p = native(page, BUTTON, ['global66ab54', 0x3cc4]); page.mouse.move(p['x'], p['y']); page.mouse.down(); wait(2); page.mouse.up(); wait(10)
        assert native(page, CASE)['size'] == 1

        for name, spot in zip(names, SPOTS):
            if not page.locator('[data-case-search-field=true] input').is_visible():
                page.locator('[data-case-search-button=true]').click()
            page.locator('[data-case-search-field=true] input').fill(name); wait(5)
            case = native(page, CASE_SEARCH)
            cells = [i for i, k in enumerate(case['shown']) if k >= 0 and case['paths'][k].replace('\\', '/').lower().endswith('/' + name.lower() + '.toy')]
            assert len(cells) == 1, (name, case['shown'])
            move(*case['cells'][cells[0]]); page.mouse.down(); wait(3)
            held = state()['held']; assert held and held['kind'] == 'tbox', (name, held)
            move(*spot); wait(4); page.mouse.up(); wait(20)
        page.locator('[data-case-search-field=true] input').fill(''); wait(5)

        placed = state(); result['placed'] = placed
        boxes = {b['module']: b for b in placed['boxes']}
        assert sorted(boxes) == sorted(names) and all(len(b['treats']) == 1 for b in boxes.values()), placed
        shot = out / f'{runtime}-placed.png'; page.screenshot(path=str(shot))
        for name in names:
            l, t, r, b = boxes[name]['rect']
            (x0, y0), (x1, y1) = page_point(l - 4, t - 4), page_point(r + 4, b + 4)
            page.screenshot(path=str(out / f'{runtime}-{name.replace(" ", "-").lower()}.png'), clip={'x': x0, 'y': y0, 'width': x1 - x0, 'height': y1 - y0})
        if measure:
            return result

        for name in names:
            box = next(b for b in state()['boxes'] if b['module'] == name)
            l, t, r, b = box['rect']; cx = (l + r) // 2
            row = result['boxes'][name] = {'rect': box['rect'], 'grab': box['treats'][0]['grab']}
            # The middle of the visible treats takes a treat.
            row['pile'] = [cx, t + PILE[name]]
            move(*row['pile']); page.mouse.down(); wait(3)
            held = state()['held']; row['pileHeld'] = held
            move(cx, 120); wait(3); page.mouse.up(); wait(10)
            # The lower body picks up the box itself; release it where it was.
            box = next(b for b in state()['boxes'] if b['module'] == name)
            l, t, r, b = box['rect']; cx = (l + r) // 2
            row['body'] = [cx, t + BODY[name]]
            move(*row['body']); page.mouse.down(); wait(3)
            row['bodyHeld'] = state()['held']
            page.mouse.up(); wait(10)
        page.screenshot(path=str(out / f'{runtime}-after.png'))
        assert not errors, errors
        return result
    except Exception:
        if page is not None:
            page.screenshot(path=str(out / f'{runtime}-failed.png'))
        raise
    finally:
        (out / f'{runtime}-evidence.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--port', type=int, default=0)
    parser.add_argument('--out', required=True)
    parser.add_argument('--measure', action='store_true')
    parser.add_argument('--boxes', default=','.join(BOXES), help='comma-separated module names (with --measure)')
    args = parser.parse_args()
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', args.port), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.measure, args.boxes.split(','))
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(result), flush=True)
    if not args.measure:
        for name, row in result['boxes'].items():
            assert row['pileHeld'] and row['pileHeld']['kind'] == 'treat', (name, row)
            assert row['bodyHeld'] and row['bodyHeld']['kind'] == 'tbox', (name, row)
        print('PASS', args.runtime, flush=True)


if __name__ == '__main__':
    main()
