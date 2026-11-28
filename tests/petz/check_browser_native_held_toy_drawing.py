"""A pet carrying toys in its mouth, and the Enchanted and Haunted Boxes through the Case, on the production page.

Reproduces a game stop: a pet carrying the Haunted Box stopped the game in the Ballz loop (459140).
Fresh browser storage, a male cat built for the run imported, the original Intro and Case
admission, Cheat Options "Unlock supported toys". In the Family Room real page input takes the
Enchanted Box and the Haunted Box out of the Case, drops each in the room, then drags it back over its
row and releases it (it must leave the room). Then each toy (both boxes, the Tennis Ball, the Bone; in
the Haunted Mansion the Haunted Box the scene placed and the Rubber Star Ball) is taken out of the Case
and released in front of the cat's head. The check waits --natural updates for the cat to take it in
his mouth (Pet +330c) by himself; if he does not, it runs the pickup state's own attach calls
(native-pet-state-pickup.js: the pet's +394 with his mouth ball +3cb0, then the toy's +274), the only
synthetic step, reported per toy. The cat must carry the toy for --carry updates while the world draws,
with no page, worker or runtime error. Default worker; --runtime main runs the same flow on the main thread.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_held_toy_drawing --runtime worker
"""
import argparse, hashlib, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_goto import built_cat, CAT_NAME, PET, AREA, SNAPSHOT, BUTTON, travel
# The file of the cat built for the run; main() builds it under --out.
CAT_FILE = None
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV

ROOT = Path(__file__).parents[2]
# The Haunted Mansion places its own Haunted Box (Area +2e0 'Haunted Box'); the others come out of the Case.
# The Enchanted and Haunted Boxes cannot come out of the port's Case yet (Case inventory cast and +2d8).
SCENES = {'Family Room': ['Enchanted Box', 'Haunted Box', 'Tennis Ball', 'Bone'], 'Haunted Mansion': ['Haunted Box', 'Rubber Star Ball']}
# Each box is first taken out of the Case, dropped in the room, then dragged back over its row and released.
ROUND_TRIP = ['Enchanted Box', 'Haunted Box']
SCENE_TOYS = {('Haunted Mansion', 'Haunted Box')}
# The cat is found by the name of the built test male cat (Pet +3696; CAT_NAME, from tests/petz/test-pets.js).
CAT = "const isCat=a=>{try{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)))===" + CAT_NAME + ";}catch{return false;}};const {world:w,heap:h,manager:m,windows}=R.owners,cat=m.actors.slice(0,m.actorCount).find(isCat);"
VIEW = "const sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),t={left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight};"
# The cat, the live toys of one module, and the client transform.
STATE = """(R,C,G,name)=>{""" + CAT + VIEW + """
 const rect=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];},nil=x=>x===null||x===0;
 const toys=m.actors.slice(0,m.actorCount).filter(a=>a&&a.execution?.field0?.module?.container==='Toyz/'+name+'.toy').map(a=>({token:h.token(a),rect:rect(a),held:a.execution.field3c38===w.global66a338,inArea:a.execution.field3b64===w.global66a820}));
 const s=cat?.execution,cs=w.global66ab54.execution;return{tick:sh.field368,transform:t,toys,case:[cs.field140,cs.field144,cs.field148,cs.field14c],cat:cat?{token:h.token(cat),rect:rect(cat),state:s.field3d04,mouth:nil(s.field330c)?0:h.token(s.field330c),ball:s.field3310,inArea:s.field3b58.fieldc===w.global66a820}:null};}"""
# Passive per-update watch of the cat's mouth (phase 8 completions only; no state is changed).
OBSERVE = """(R,C,G)=>{""" + CAT + """
 const original=w.dispatchWorldSpriteUpdateTask;if(G.heldDrawingObservation)return true;const o=G.heldDrawingObservation={updates:0,carried:{}};
 w.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const result=yield*original.call(this,actor,receiver,phase,...args);
  if(phase===8&&isCat(actor)){o.updates++;const c=actor.execution.field330c;if(c&&c.execution){const k=c.execution.field0?.module?.container??'EXE';const row=o.carried[k]??={updates:0,rects:[]};row.updates++;if(row.rects.length<4)row.rects.push([c.execution.field140,c.execution.field144,c.execution.field148,c.execution.field14c]);}}
  return result;};return true;}"""
READ = "(R,C,G)=>G.heldDrawingObservation"
# native-pet-state-pickup.js 4fb9xx: Pet +394(target, mouth ball +3cb0, 0, -1, 0, 1, 0), then the toy's +274(pet).
ATTACH = """async(R,C,G,token)=>{const {createNativePetPickupAttachment}=await import('/petz/native-pet-pickup-attachment.js'),{createNativeToyUpdateVirtuals}=await import('/petz/native-toy-update-virtuals.js');""" + CAT + """
 const toy=m.actors.slice(0,m.actorCount).find(a=>a&&h.token(a)===token),s=cat.execution;
 createNativePetPickupAttachment(w).invoke(cat,s.field0,0x394,toy,s.field3cb0,0,-1,0,1,0);const mouth=s.field330c===toy;if(mouth)createNativeToyUpdateVirtuals(w)(toy,toy.execution.field0,0x274,cat);
 const t=toy.execution;return{mouth,ball:s.field3310,mouthBall:s.field3cb0,catState:s.field3d04,toyHeld:!!t.field3c38,toyHolder:t.field3c38?h.token(t.field3c38):0,toyInArea:t.field3b64===w.global66a820};}"""


def run(browser, origin, runtime, natural, carry):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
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
        state = lambda name='': native(page, STATE, name)

        def move(x, y, steps=8):
            t = state()['transform']; page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps); ticks(2)

        page.locator('input[type=file]').set_input_files(CAT_FILE)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=60000)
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
        native(page, OBSERVE)
        result = {'runtime': runtime, 'scenes': {}}

        def cat_here():
            admissions, until = 0, time.monotonic() + 600
            while True:
                pets = native(page, PET)
                if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16): return
                if time.monotonic() > until: raise AssertionError({'admission': pets})
                if not pets and admissions < 3: admit_native_case_pet(page, poll); admissions += 1
                ticks(5)

        def acquire(name):
            if native(page, CASE)['size'] != 1:  # Case button 5 opens the inventory
                point = native(page, BUTTON, ['global66ab54', 0x3cc4]); page.mouse.move(point['x'], point['y']); page.mouse.down(); ticks(2); page.mouse.up(); ticks(10)
            assert native(page, CASE)['size'] == 1
            row = native(page, CASE_ROW, name + '.toy')
            for _ in range(6):
                if row: break
                nav = native(page, NAV, name + '.toy'); assert nav['index'] >= 0, nav; move(*centre(nav['knob'])); page.mouse.down(); ticks(3)
                for _ in range(5):
                    nav = native(page, NAV, name + '.toy'); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                    desired = nav['start'] + (nav['end'] - nav['start']) * target / nav['max']; current = centre(nav['knob'])[0]
                    move(max(current - 30, min(current + 30, desired)), centre(nav['knob'])[1], 1); ticks(5)
                    if native(page, CASE_ROW, name + '.toy'): break
                page.mouse.up(); ticks(5); row = native(page, CASE_ROW, name + '.toy')
            assert row, {'case': native(page, NAV, name + '.toy')}
            move(row['x'], row['y']); page.mouse.down(); ticks(3)
            held = [t for t in state(name)['toys'] if t['held']]; assert len(held) == 1, state(name); return held[0]['token']


        for scene, toys in SCENES.items():
            current = native(page, AREA)
            if current != scene:
                travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4, scene); ticks(25)
            cat_here(); rows = result['scenes'][scene] = {}
            for name in (ROUND_TRIP if scene == 'Family Room' else []):
                token = acquire(name); view = state(name); cl, ct, cr, cb = view['case']
                move(cr + 160, ct + 40); ticks(4); page.mouse.up(); ticks(20)  # out of the Case, dropped clear of it
                box = [x for x in state(name)['toys'] if x['token'] == token]; assert box and box[0]['inArea'] and not box[0]['held'], state(name)
                row = native(page, CASE_ROW, name + '.toy'); assert row, {'row': name}
                l, t, r, b = box[0]['rect']; x, y = (l + r) // 2, t + (b - t) * 2 // 3; move(x, y); page.mouse.down(); ticks(3)
                for step in range(1, 9): move(x + (row['x'] - x) * step // 8, y + (row['y'] - y) * step // 8, 2)
                held = [x for x in state(name)['toys'] if x['token'] == token and x['held']]
                page.mouse.up(); ticks(20); back = not any(x['token'] == token for x in state(name)['toys'])
                result.setdefault('roundTrip', {})[name] = {'token': token, 'dragged': bool(held), 'backInCase': back}
                print(json.dumps({'stage': 'case-round-trip', 'runtime': runtime, 'toy': name, **result['roundTrip'][name]}), flush=True)
                assert held and back, result['roundTrip'][name]
            for name in toys:
                for shift in (0, 200, 400):  # a release over the open Case puts the toy back in it
                    if (scene, name) in SCENE_TOYS:  # the scene's own toy stays where the scene placed it
                        token = [x for x in state(name)['toys'] if x['inArea']][0]['token']; break
                    token = acquire(name); view = state(name); l, t, r, b = view['cat']['rect']
                    x, y = (l + r) // 2 + shift, max(40, t + (b - t) // 3); cl, ct, cr, cb = view['case']
                    if cl - 40 <= x < cr + 40 and ct - 40 <= y < cb + 40: x = cr + 120  # keep the release clear of the Case
                    move(x, y); ticks(4); page.mouse.up(); ticks(6)
                    if any(x['token'] == token for x in state(name)['toys']): break
                assert any(x['token'] == token for x in state(name)['toys']), state(name)
                row = rows[name] = {'token': token, 'natural': False}
                for _ in range(max(1, natural // 10)):
                    if state(name)['cat']['mouth'] == token: row['natural'] = True; break
                    ticks(10)
                if not row['natural']:
                    for attempt in range(20):  # +394 refuses a toy still falling or bouncing (its +270 state 1 or 2)
                        row['attach'] = native(page, ATTACH, token); row['attempts'] = attempt + 1
                        if row['attach']['mouth']: break
                        ticks(10)
                    assert row['attach']['mouth'], {**row, 'state': state(name)}
                before = (native(page, READ)['carried'].get('Toyz/' + name + '.toy') or {}).get('updates', 0)
                ticks(carry); observed = native(page, READ)['carried'].get('Toyz/' + name + '.toy') or {}
                row['carriedUpdates'] = observed.get('updates', 0) - before; row['rects'] = observed.get('rects', [])
                row['cat'] = state(name)['cat']
                print(json.dumps({'stage': 'carried', 'runtime': runtime, 'scene': scene, 'toy': name, **row}), flush=True)
                assert row['carriedUpdates'] > 0, row
            shot = ROOT / f'local/held-toy-drawing/{scene.replace(" ", "-").lower()}-{runtime}.png'; page.screenshot(path=str(shot)); result['scenes'][scene]['screenshot'] = str(shot)
        snap = page.evaluate(SNAPSHOT)
        assert not snap['error'] and not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        print(json.dumps({'stage': 'held-toy-drawing-accepted', 'result': result}), flush=True)
        return result
    finally:
        context.close()


def main():
    global CAT_FILE
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--natural', type=int, default=60, help='updates to wait for the cat to take the toy himself')
    parser.add_argument('--carry', type=int, default=40, help='updates the cat must carry each toy')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'held-toy-drawing', help='folder for the cat built for the run')
    args = parser.parse_args()
    CAT_FILE = built_cat(args.out)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.natural, args.carry)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
