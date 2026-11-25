"""Real-input check: every Case toy goes into an open Kitchen cabinet, and matching toys stack there.

Reproduces a game stop (worker, Kitchen): putting a toy into a cabinet stopped the game with
"Native Kitchen cabinet requires invokeUnknownNativeKitchenCabinetChildVirtual" (MoveAlpoInside
4dfc00 asking the dropped Surprise present's or Paint Can's own +1a8). On the production page,
Cheat Options > Unlock supported toys fills the Case; in the Kitchen the fridge (cabinet A, 3x3
cells) is opened by pressing its door. Each Case row's toy is taken out with the page mouse,
carried over a free cell and released: it must land in the cabinet (Host +14 4dfc00), or, when
its own class takes it, in a stored toy. It is then carried back to the Case. Then the Paint Can
and the Surprise stack: an empty can and an open present (lid lifted off) are put in, and the
brush and the lid dropped on the cabinet go into them (the can's Host +14 49e950, the present's
4a1050). No page, worker or runtime error may occur.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_kitchen_cabinet_toys --runtime worker
"""
import argparse, json, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, menu, unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA, BUTTON, SNAPSHOT, travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV, KNOB

# Cabinet A, its cells and stored toys (with each stored toy's own Host children).
CABINET = r"""R=>{const{world:w,heap:h}=R.owners,c=w.global66a820.fieldc6c,s=c.execution,host=s.field3430,rect=(a,o)=>{const b=h.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 const tok=x=>x?h.token(x):0,kids=a=>{const k=a.execution.field3430;return k.field114>0?h.pointerWords(k.field110).slice(0,k.field114).filter(Boolean).map(tok):[];};
 const stored=Array.from({length:s.field3c98},(_,i)=>h.readPointer(host.field110,i*4));
 return{state:s.field353c,shut:rect(c,0x3c60),toyz:rect(c,0x3c80),cells:Array.from({length:s.field3c98},(_,i)=>rect(s.field3ca8,i*16)),
  stored:stored.map(a=>a?{token:tok(a),container:a.execution.field0?.module?.container??null,children:kids(a),rect:rect(a,0x140)}:null)};}"""
# Every toy actor of one module (in the scene, in a cabinet or inside another toy).
TOYS = r"""async(R,C,G,container)=>{const{world:w,heap:h,manager:m}=R.owners,tok=x=>x?h.token(x):0,all=[];
 const visit=list=>{for(const a of list){if(!a||all.includes(a))continue;if(a.execution?.field0?.module?.container===container)all.push(a);const host=a.execution?.field3430;if(host?.field114>0)visit(h.pointerWords(host.field110).slice(0,host.field114));}};
 visit(m.actors.slice(0,m.actorCount));const area=w.global66a820,cab=area.fieldc6c.execution.field3430;
 return all.map(a=>{const s=a.execution;return{token:tok(a),root:s.field0?.rva??null,inArea:tok(s.field3b64)===tok(area),inCabinet:tok(s.field3b64)===tok(cab),inHost:tok(s.field3b64),hostToken:tok(s.field3430),
  held:tok(s.field3c38)===tok(w.global66a338),state:s.field3430.field10c,children:s.field3430.field114>0?h.pointerWords(s.field3430.field110).slice(0,s.field3430.field114).filter(Boolean).map(tok):[],rect:[s.field140,s.field144,s.field148,s.field14c]};});}"""
# The centre of the Case's put-away rectangle (+3de8), which Case +1a4 (4e20f0) answers 2 for.
# Outside this check: taking these out of the Case stops the game before any cabinet code runs (Case
# phases 4e19ff..4e1a8d reach casts, InitToy 4eb890 and the box's own Removed with no port yet).
CASE_TAKE_OUT_UNPORTED = {'Enchanted Box.toy', 'Haunted Box.toy'}
CASE_DROP = r"""R=>{const s=R.owners.world.global66ab54.execution;return[(s.field3de8+s.field3df0)>>1,(s.field3dec+s.field3df4)>>1];}"""


def run(browser, origin, runtime, only=None, start_after=None):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime, 'toys': {}}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        assert ('worker' if application_worker(page) else 'main') == runtime
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=600)

        def move(x, y, steps=8):
            t = native(page, VIEW)['transform']; page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps); wait(2)

        def drop(x, y): move(x, y); wait(8); page.mouse.up(); wait(15)  # held still first: a toy moving at 30 or more is thrown, not dropped into a target
        toys = lambda container: native(page, TOYS, container)

        def find(container, token):
            return next((r for r in toys(container) if r['token'] == token), None)

        def pickup(container, token, points=((.5, .5), (.4, .7), (.6, .7), (.3, .5), (.7, .5), (.5, .8), (.5, .3), (.5, .2), (.2, .2), (.8, .2))):
            row = find(container, token)  # a Surprise bubble can pop meanwhile
            if not row: return False
            l, t, r, b = row['rect']
            for fx, fy in points:
                move(l + (r - l) * fx, t + (b - t) * fy); page.mouse.down(); wait(3)
                row = find(container, token)
                if row and row['held']: return True
                page.mouse.up(); wait(3)
                if not row: return False
            return False

        def acquire(name):
            """Takes the Case row ending in name out with the mouse; returns the held toy's row (mouse still down)."""
            key = '\\' + name  # the whole file name: 'Feeder.toy' also ends 'Bird Feeder.toy'
            row = native(page, CASE_ROW, key)
            for _ in range(24):
                if row: break
                nav = native(page, NAV, key); assert nav['index'] >= 0, nav
                move(*centre(nav['knob'])); page.mouse.down(); wait(3)
                for _ in range(6):
                    nav = native(page, NAV, key); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                    desired = nav['start'] + (nav['end'] - nav['start']) * target / nav['max']; current = centre(nav['knob'])[0]
                    move(max(current - 30, min(current + 30, desired)), centre(nav['knob'])[1], 1); wait(5)
                    if native(page, CASE_ROW, key): break
                page.mouse.up(); wait(5); row = native(page, CASE_ROW, key)
            assert row, {'case': native(page, NAV, key), 'knob': native(page, KNOB)}
            move(row['x'], row['y']); page.mouse.down(); wait(3)
            return row

        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        unlock_supported_toys(panel)
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        if native(page, AREA) != 'Kitchen': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Kitchen'); wait(25)
        if native(page, CASE)['size'] != 1:  # Case button 5 opens the inventory
            point = native(page, BUTTON, ['global66ab54', 0x3cc4]); page.mouse.move(point['x'], point['y']); page.mouse.down(); wait(2); page.mouse.up(); wait(10)
        assert native(page, CASE)['size'] == 1
        def open_cabinet():
            # A press on a stored toy that lies over the open door's rect (+3c70) shuts the cabinet (RunClicks 4df870).
            cab = native(page, CABINET)
            if cab['state'] != 2:
                move(*centre(cab['shut'])); page.mouse.down(); wait(2); page.mouse.up(); wait(6)
            cab = native(page, CABINET); assert cab['state'] == 2, cab
            return cab
        cab = open_cabinet()
        rows = native(page, CASE)['rows']; names = [r.split('\\')[-1] for r in rows if r.lower().endswith('.toy')]
        result['case'] = len(names)
        print(json.dumps({'stage': 'cabinet-open', 'runtime': runtime, 'caseToys': len(names), 'stored': cab['stored']}), flush=True)
        if start_after: names = names[names.index(start_after) + 1:]
        for name in names:
            if only and name not in only: continue
            if name in CASE_TAKE_OUT_UNPORTED and not only:
                result['toys'][name] = {'outcome': 'skipped: Case take-out unported'}; print(json.dumps({'stage': 'skip', 'toy': name}), flush=True); continue
            container = 'Toyz/' + name
            before = {r['token'] for r in toys(container)}
            open_cabinet(); acquire(name)
            held = [r for r in toys(container) if r['held']]
            if len(held) != 1:
                page.mouse.up(); wait(5); result['toys'][name] = {'outcome': 'not taken out', 'rows': toys(container)}; continue
            token = held[0]['token']
            cab = native(page, CABINET); free = [i for i, s in enumerate(cab['stored']) if s is None]
            drop(*centre(cab['cells'][free[0]] if free else cab['toyz'])); wait(10)
            mine = find(container, token); cab = native(page, CABINET)
            where = 'cabinet' if mine and mine['inCabinet'] else 'stored toy' if mine and any(s and token in s['children'] for s in cab['stored']) else 'area' if mine and mine['inArea'] else 'gone'
            result['toys'][name] = {'outcome': where, 'free': len(free), 'new': [r['token'] for r in toys(container) if r['token'] not in before]}
            print(json.dumps({'stage': 'toy', 'runtime': runtime, 'toy': name, **result['toys'][name]}), flush=True)
            assert where == 'cabinet' or not free, {name: where, 'cabinet': cab}
            # Back to the Case (with whatever came out with it).
            if mine and (mine['inCabinet'] or mine['inArea']) and pickup(container, token):
                drop(*native(page, CASE_DROP)); wait(5)
            for r in toys(container):
                if r['inArea'] and r['token'] not in before and pickup(container, r['token']): drop(*native(page, CASE_DROP)); wait(5)
            assert not errors and not page.evaluate(SNAPSHOT)['error'], errors or page.evaluate(SNAPSHOT)['error']
        if not only:
            assert all(v['outcome'] == 'cabinet' for v in result['toys'].values() if v['outcome'] != 'not taken out' and not v['outcome'].startswith('skipped')), result['toys']
        # Stacking: an empty Paint Can and an open Surprise in the cabinet take their brush and lid.
        cab = native(page, CABINET); free = [i for i, s in enumerate(cab['stored']) if s is None]; assert len(free) >= 2, cab
        stacks = {}
        for name, inner_root, opened in (('Paint Can.toy', 0x356c, None), ('Surprise.toy', 0x4ce0, 3)):  # the brush and the lid
            container = 'Toyz/' + name; before = {r['token'] for r in toys(container)}
            open_cabinet(); acquire(name); drop(420, 600); wait(20)
            out = [r for r in toys(container) if r['token'] not in before]
            inner = next(r for r in out if r['root'] == inner_root); outer = next(r for r in out if inner['token'] in r['children'])
            assert pickup(container, inner['token']), out; drop(620, 620); wait(15)
            outer = find(container, outer['token']); assert inner['token'] not in outer['children'] and (opened is None or outer['state'] == opened), outer  # an open present keeps its contents
            cab = open_cabinet(); free = [i for i, s in enumerate(cab['stored']) if s is None]; assert pickup(container, outer['token'])
            drop(*centre(cab['cells'][free[0]])); wait(10)
            assert find(container, outer['token'])['inCabinet'], find(container, outer['token'])
            cab = open_cabinet(); assert pickup(container, inner['token']); drop(*centre(cab['cells'][free[-1]])); wait(10)
            outer, inner = find(container, outer['token']), find(container, inner['token'])
            assert inner['inHost'] == outer['hostToken'] and outer['inCabinet'], {'outer': outer, 'inner': inner, 'cabinet': native(page, CABINET)}
            stacks[name] = {'outer': outer, 'inner': inner}
            print(json.dumps({'stage': 'stacked', 'runtime': runtime, 'toy': name, 'outer': outer['token'], 'inner': inner['token'], 'state': outer['state']}), flush=True)
        result['stacks'] = stacks
        wait(40)
        assert not errors and not page.evaluate(SNAPSHOT)['error'], errors
        print(json.dumps({'stage': 'done', 'runtime': runtime, 'toys': len(result['toys']), 'outcomes': {k: v['outcome'] for k, v in result['toys'].items()}}), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--only', nargs='*', help='Case toy file names to try (default: every Case toy)')
    parser.add_argument('--start-after', help='resume after this Case toy file name')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, set(args.only) if args.only else None, args.start_after)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
