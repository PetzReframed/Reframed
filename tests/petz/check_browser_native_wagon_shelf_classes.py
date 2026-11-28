"""The Circus Wagon shelves ask a Paint Can and its brush their own class slots, with real page input.

The Wagon shelves (Circus.env MoveAlpoInside 100018f0, FixRects 10001e30) call a stored toy's +2cc
and +1a8 and a stacking toy's Host +14 through its vtables, like the Kitchen cabinet. Before the fix
the port sent every toy's +2cc to ToySprite 4ebbe0 (AwayA) and answered +1a8 false.

Empty roster, isolated storage, Cheat Options "Unlock supported toys", the Case's Go To to the
Circus. Real input then: the Paint Can comes out of the Case onto the floor (its RealFillOnce puts
its brush in it); the brush is pulled out of the can and dropped on the floor; the empty can is put
on a Wagon shelf and must show AwayB (Sprite_PCan +2cc 49eee0: AwayB while it holds no brush) plus
the shelf row depth (row - rows + 5); then the brush is released over an empty shelf cell away
from the can and must go into the stored can (the can's +1a8 GetMoreRoom 49e300 is true while
empty and its Host +14 49e950 takes the brush), not into the cell. Default worker; --runtime main.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_wagon_shelf_classes --runtime worker
"""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, BUTTON, travel
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV

STATE = """async R=>{const {isNativeCircusWagonTable}=await import('/petz/native-circus-wagon-shelves.js'),{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js'),{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');
 const {world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),nil=x=>x===null||x===0,tok=x=>nil(x)?0:h.token(x);
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),rect=s=>[s.field140,s.field144,s.field148,s.field14c],wagon=all.find(a=>isNativeCircusWagonTable(a.execution?.field0));
 const ws=wagon?.execution,cells=ws?Array.from({length:ws.field3c78},(_,i)=>{const d=new DataView(h.bytes(ws.field3c84,i*16,16).buffer,h.bytes(ws.field3c84,i*16,16).byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));}):[];
 const slots=ws?Array.from({length:ws.field3c78},(_,i)=>tok(h.readPointer(ws.field3430.field110,i*4))):[];
 const paint=all.filter(a=>['paintcan','paintbrush'].includes(nativeFamilyRoomToyKind(a.execution?.field0))).map(a=>{const s=a.execution,film=s.field3c60,f=createNativeFilmstripFrames(w);
  return{kind:nativeFamilyRoomToyKind(s.field0),token:tok(a),rect:rect(s),grab:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],host:tok(s.field3b64),ownHost:tok(s.field3430),inArea:s.field3b64===w.global66a820,held:s.field3c38===w.global66a338,frame:nil(film)?null:film.field112,awayA:nil(film)?null:f.find(film,'AwayA'),awayB:nil(film)?null:f.find(film,'AwayB')};});
 return{tick:sh.field368,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},case:(()=>{const c=w.global66ab54.execution;return[c.field140,c.field144,c.field148,c.field14c];})(),
  wagon:ws?{token:tok(wagon),rect:rect(ws),host:tok(ws.field3430),columns:ws.field3c70,rows:ws.field3c74,cells,slots}:null,paint};}"""


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('worker', lambda wk: wk.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=600):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    page.wait_for_timeout(1000); raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count(): notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)
        state = lambda: native(page, STATE)
        one = lambda kind: [p for p in state()['paint'] if p['kind'] == kind]

        def move(x, y, steps=8):
            t = state()['transform']; page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps); ticks(2)

        def drag(start, end):
            move(*start); page.mouse.down(); ticks(3)
            for step in range(1, 9): move(start[0] + (end[0] - start[0]) * step // 8, start[1] + (end[1] - start[1]) * step // 8, 2)
            held = [p for p in state()['paint'] if p['held']]; page.mouse.up(); ticks(20); return held

        page.get_by_role('button', name='Run', exact=True).click()
        seen, until = [], time.monotonic() + 600
        while time.monotonic() < until:
            snap = page.evaluate(SNAPSHOT)
            if snap['error'] or errors: raise RuntimeError(snap['error'] or '\n'.join(errors))
            if snap['phase'] == 'playing' and snap['tick'] >= 20: break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in seen:
                    seen.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(): button.click(); break
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main') == runtime
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy); unlock_supported_toys(panel); poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        current = native(page, AREA)
        travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4, 'Circus'); ticks(25)
        view = state(); wagon = view['wagon']; assert wagon, view
        result = {'runtime': runtime, 'wagon': {k: wagon[k] for k in ('rect', 'columns', 'rows', 'slots')}}

        # The Paint Can out of the Case (Case button 5 opens the inventory), released on the floor.
        if native(page, CASE)['size'] != 1:
            point = native(page, BUTTON, ['global66ab54', 0x3cc4]); page.mouse.move(point['x'], point['y']); page.mouse.down(); ticks(2); page.mouse.up(); ticks(10)
        row = native(page, CASE_ROW, 'Paint Can.toy')
        for _ in range(6):
            if row: break
            nav = native(page, NAV, 'Paint Can.toy'); assert nav['index'] >= 0, nav; move(*centre(nav['knob'])); page.mouse.down(); ticks(3)
            for _ in range(5):
                nav = native(page, NAV, 'Paint Can.toy'); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                desired = nav['start'] + (nav['end'] - nav['start']) * target / nav['max']; current = centre(nav['knob'])[0]
                move(max(current - 30, min(current + 30, desired)), centre(nav['knob'])[1], 1); ticks(5)
                if native(page, CASE_ROW, 'Paint Can.toy'): break
            page.mouse.up(); ticks(5); row = native(page, CASE_ROW, 'Paint Can.toy')
        assert row, {'case': native(page, NAV, 'Paint Can.toy')}
        wl, wt, wr, wb = wagon['rect']; floor = ((wl - 260) if wl > 300 else (wr + 160), wb + 60)
        move(row['x'], row['y']); page.mouse.down(); ticks(3); move(*floor); ticks(4); page.mouse.up(); ticks(30)
        can, brush = one('paintcan'), one('paintbrush'); assert len(can) == 1 and len(brush) == 1 and can[0]['inArea'] and brush[0]['host'] == can[0]['ownHost'], state()
        result['canOnFloor'] = can[0]; result['brushInCan'] = brush[0]

        # The brush pulled out of the can, dropped on the floor beside it.
        bl, bt, br, bb = brush[0]['rect']; held = drag(((bl + br) // 2, (bt + bb) // 2), ((bl + br) // 2 - 120, (bt + bb) // 2 + 20))
        brush = one('paintbrush')[0]; result['brushOut'] = {'held': [p['kind'] for p in held], 'brush': brush}
        print(json.dumps({'stage': 'brush-out', 'runtime': runtime, **result['brushOut']}), flush=True)
        assert [p['kind'] for p in held] == ['paintbrush'] and brush['inArea'], result['brushOut']

        # The empty can onto the Wagon's first empty cell: AwayB plus the row depth.
        free = [i for i, t in enumerate(state()['wagon']['slots']) if not t]; cell = wagon['cells'][free[0]]
        can = one('paintcan')[0]; cl, ct, cr, cb = can['rect']; held = drag(((cl + cr) // 2, ct + (cb - ct) * 2 // 3), centre(cell))
        view = state(); can = one('paintcan')[0]; stored = view['wagon']['slots'].index(can['token']) if can['token'] in view['wagon']['slots'] else -1
        depth = (stored // wagon['columns'] if stored >= 0 else 0) - wagon['rows'] + 5
        result['canOnShelf'] = {'held': [p['kind'] for p in held], 'cell': stored, 'frame': can['frame'], 'awayA': can['awayA'], 'awayB': can['awayB'], 'depth': depth}
        print(json.dumps({'stage': 'can-on-shelf', 'runtime': runtime, **result['canOnShelf']}), flush=True)
        assert stored >= 0 and can['host'] == view['wagon']['host'], result['canOnShelf']
        assert can['awayA'] != can['awayB'] and can['frame'] == can['awayB'] + depth, result['canOnShelf']

        # The brush over an empty cell away from the can goes into the can.
        free = [i for i, t in enumerate(view['wagon']['slots']) if not t]
        far = max(free, key=lambda i: abs(centre(wagon['cells'][i])[0] - centre(wagon['cells'][stored])[0]) + abs(centre(wagon['cells'][i])[1] - centre(wagon['cells'][stored])[1]))
        brush = one('paintbrush')[0]; bl, bt, br, bb = brush['rect']; held = drag(((bl + br) // 2, (bt + bb) // 2), centre(wagon['cells'][far]))
        view = state(); brush = one('paintbrush')[0]; can = one('paintcan')[0]
        result['brushOnShelf'] = {'held': [p['kind'] for p in held], 'cell': far, 'brushHost': brush['host'], 'canHost': can['ownHost'], 'slots': view['wagon']['slots'], 'canFrame': can['frame'], 'canAwayA': can['awayA']}
        print(json.dumps({'stage': 'brush-on-shelf', 'runtime': runtime, **result['brushOnShelf']}), flush=True)
        assert brush['host'] == can['ownHost'] and brush['token'] not in view['wagon']['slots'], result['brushOnShelf']
        snap = page.evaluate(SNAPSHOT)
        assert not snap['error'] and not errors, errors
        print(json.dumps({'stage': 'wagon-shelf-classes-accepted', 'result': result}), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
