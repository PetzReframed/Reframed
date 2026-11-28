"""A finger held still on a pet lifts it, on a phone, with real touches: the touch long press (port addition).

Phone profile (390 by 844, touch, coarse pointer). PETZ_SKIP_PREGAME starts in the Adoption Center: the check adopts
its own Scottie through Pick A Pet and Adopt Now (the original dialogs), drags the Case by its handle to the right, away
from the Door at the left edge where pets come in, and lets the dog out of the Case. Touches are real
(CDP Input.dispatchTouchEvent). Where the game runs, the check records the button messages the touch adapter posts to
the game (WM_xBUTTONDOWN/UP, browser-application-client-input.js) and reads the dog's state.
Required, in order:
- a quick tap on the dog's scruff is a left click (WM_LBUTTONDOWN, WM_LBUTTONUP) and does not lift it;
- a finger held still on the scruff: the left press reaches the game at once and the dog is not lifted at first;
  after half a second the right button is pressed there and the left one let go (WM_RBUTTONDOWN, WM_LBUTTONUP), the
  dog is lifted (held State 9, the hand its holder), follows the finger, and is dropped when the finger lifts
  (WM_RBUTTONUP);
- the Tennis Ball taken out of the Case with a touch and held still over the dog's scruff for a second stays in the
  hand and no right press is posted;
- Lift / right-click, then a touch on the scruff: a right press from the start lifts the dog; Lift is released after.
--out DIR (fresh) keeps evidence.json, run.log and screenshots. The page runs in its default worker runtime;
--runtime main pins the main-thread runtime. Chromium emulation only; no physical device."""
import argparse, json, subprocess, sys, threading, time, traceback
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker, wait_native
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, BUTTON
from tests.petz.check_browser_native_cleanup import POINT
from tests.petz.check_browser_native_salon_towel import park_case
from tests.petz.browser_touch_device import TOUCH_DEVICE_ARGS
from tests.petz.built_pets import names

BREED = 'Scottie'  # the dog adopted here takes the name of the role 'adopted' (tests/petz/test-pets.js)
ACTOR = "const {world,manager,windows}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)===id&&!(a.execution.field39a8&0x200));"
PET = "(R,C,G,id)=>{" + ACTOR + """if(!a)return null;const s=a.execution,sh=world.getShlGlobals(),hand=world.global66a088.fieldc;
 return{state:a.stateMachine.field4,held:s.field3c38===world.global66a338,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:s.field3b64===world.global66a820,
  hand:hand===null?null:hand===a?'dog':(hand.execution?.field0?.module?.container??'other'),left:sh.flag2da,right:sh.flag2d0,tick:sh.field368};}"""
# A page point over the dog's scruff: the topmost projected ball is model ball 2 there (native picker 457d00), away
# from the Case (a touch there is the Case's: a name tag, Go To; the long press is never taken there either).
SCRUFF = "async(R,C,G,id)=>{const {createNativePettingContact}=await import('/petz/native-petting-contact.js');" + ACTOR + """if(!a)return null;
 const client=windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect(),s=a.execution,contact=createNativePettingContact(a,world),ball=contact.getModelBall(2),hits=[],c=world.global66ab54.execution;
 const onCase=(x,y)=>x>=c.field140-20&&x<c.field148+20&&y>=c.field144-20&&y<c.field14c+20;
 for(let y=Math.max(40,s.field144);y<Math.min(client.clientHeight-10,s.field14c);y+=2)for(let x=Math.max(10,s.field140);x<Math.min(client.clientWidth-10,s.field148);x+=2)if(!onCase(x,y)&&contact.pickCartesianBall(s.field3080,{x:s.field140,y:s.field144},{x,y})===ball)hits.push([x,y]);
 if(!hits.length)return null;const [x,y]=hits[hits.length>>1];return{x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight,native:[x,y]};}"""
# The button messages the touch adapter posts, recorded where the game runs (test instrumentation, nothing is changed).
RECORD = """(R,C,G)=>{const m=R.owners.messages.hostServices;G.touchLog=[];if(!G.touchLogPost){const post=G.touchLogPost=m.postMessageA;
 m.postMessageA=function(hwnd,id,wp,lp){if(id>=0x201&&id<=0x206)G.touchLog.push([id,wp,lp&65535,lp>>>16,R.owners.world.getShlGlobals().field368]);return post.apply(this,arguments);};}return true;}"""
TAKE = "(R,C,G)=>{const l=G.touchLog??[];G.touchLog=[];return l;}"
CASE = "R=>{const {world,heap}=R.owners,s=world.global66ab54.execution,text=b=>String.fromCharCode(...b.slice(0,b.indexOf(0)));return{size:s.field3c60,rows:Array.from({length:s.field3dcc},(_,i)=>text(heap.bytes(s.field3dc8,i*0x430+0x202,260))),first:Math.imul(s.field3dfc,s.field3de4),visible:s.field3e10,rect:[s.field140,s.field144,s.field148,s.field14c]};}"
CELL = "(R,C,G,i)=>{const {world,heap}=R.owners,s=world.global66ab54.execution,b=heap.bytes(s.field3e0c,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];}"
LIFT = "()=>{const b=[...document.querySelectorAll('[data-mobile-controls] button')].find(e=>e.textContent==='Lift / right-click');if(!b)return null;const r=b.getBoundingClientRect();return{pressed:b.getAttribute('aria-pressed'),x:r.left+r.width/2,y:r.top+r.height/2,visible:r.width>0&&r.height>0};}"
# The floor by the Door at the room's left edge, where a pet comes in (from about x -200 to 30 as it walks in) and
# where the Case stands at first: a dog that stays by the Door is behind the Case, and every point there is the Case's.
DOOR = [-200, 380, 200, 718]
DOWN, UP, RDOWN, RUP, MOVE = 0x201, 0x202, 0x204, 0x205, 0x200


def run(browser, origin, runtime, out, record):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=1)
    errors = []
    try:
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        cdp = context.new_cdp_session(page)

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                if state['phase'] == 'awaiting-audio': page.get_by_role('button', name='Start game', exact=True).click()
                elif page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        touch = lambda kind, points: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'id': 1, 'x': x, 'y': y} for x, y in points]})
        shots = []
        def shot(name):
            path = out / f'{len(shots):02d}-{name}.png'; page.screenshot(path=str(path)); shots.append(path.name)
        result = {'runtime': runtime, 'screenshots': shots}

        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main') == runtime
        assert native(page, AREA) == 'Adoption Center'
        bar = page.evaluate(LIFT); assert bar and bar['visible'] and bar['pressed'] == 'false', ('the touch bar shows Lift, released', bar)
        # Pick A Pet on a free slot: the breed from the original breed menu; then Adopt Now and the naming dialogs.
        free = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
        assert free >= 0
        def press(index):
            point = native(page, BUTTON, ['global66aacc', 0x3c60 + index * 16])
            page.mouse.move(point['x'], point['y']); page.mouse.down(); ticks(2); page.mouse.up()
        press(free)
        poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        menu = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent])")
        page.locator(f'[data-native-popup="true"] [data-command-id="{next(c for c, label in menu if label == BREED)}"]').click()
        wait_native(page, "(R,C,G,i)=>R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]!==null", free); ticks(40)
        press(2)  # Adopt Now
        until = time.monotonic() + 180
        while native(page, AREA) != 'Family Room':
            assert time.monotonic() < until, 'Adopt Now did not reach the Family Room'
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            dialog = page.locator('[role=dialog][data-native-dialog-id]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                heading = page.locator('[role=dialog] [data-native-control-id="1108"]').last.text_content() if identity == '163' else ''
                if identity == '163' and heading.endswith(' ' + BREED):
                    field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
                    field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(names()['adopted'])
                    page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                    page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                    page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
                elif identity == '163':
                    page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
            page.wait_for_timeout(100)
        ticks(20)
        dog = native(page, "R=>{const c=R.owners.world.global66ab54.execution,p=c.field3d98.fieldc??c.field3da8.fieldc;return p?p.execution.field3694&65535:null;}")
        assert dog, 'the adopted dog is in a Case slot'
        # The Case is first parked on the right, away from the Door, with a real drag of its handle, so the dog comes
        # into the open.
        def move(x, y, steps=8):
            p = native(page, POINT, [x, y]); page.mouse.move(p['x'], p['y'], steps=steps); ticks(2)
        park_case(page, move, ticks, lambda: {'rect': DOOR}, record)
        # The Case eases toward where it was let go; its buttons are pressed once it is at rest.
        for _ in range(60):
            before = native(page, CASE)['rect']; ticks(3)
            if native(page, CASE)['rect'] == before: break
        admit_native_case_pet_out(page, poll, dog); ticks(40)
        result['dog'] = dog; record('out', **result)
        native(page, RECORD)
        def scruff(label):
            """A scruff point the dog keeps for a moment (it may be walking): two reads three updates apart."""
            for _ in range(60):
                first = native(page, SCRUFF, dog); ticks(3); second = native(page, SCRUFF, dog)
                if first and second and abs(first['x'] - second['x']) < 3 and abs(first['y'] - second['y']) < 3: return second
                ticks(10)
            raise AssertionError(f'{label}: no steady scruff point')
        # 1. A quick tap on the scruff: a left click, no lift.
        point = scruff('tap'); native(page, TAKE); shot('before-tap')
        touch('touchStart', [(point['x'], point['y'])]); page.wait_for_timeout(120); touch('touchEnd', []); ticks(12)
        tapped = native(page, TAKE); state = native(page, PET, dog)
        result['tap'] = {'point': point, 'messages': tapped, 'after': state}
        assert [m[0] for m in tapped] == [DOWN, UP] and not state['held'], ('a tap is a left click and lifts nothing', result['tap'])
        record('tap', **result); ticks(20)
        # 2. A finger held still on the scruff: the left press at once, then after half a second the right button there.
        attempts = []
        for attempt in range(12):
            point = scruff(f'hold{attempt}'); native(page, TAKE)
            touch('touchStart', [(point['x'], point['y'])]); started = time.monotonic(); page.wait_for_timeout(250)
            early = native(page, PET, dog)
            until = time.monotonic() + 3; state = early
            while time.monotonic() < until and not state['held']:
                page.wait_for_timeout(40); state = native(page, PET, dog)
            elapsed = time.monotonic() - started
            attempts.append({'point': point, 'early': early, 'state': state, 'elapsed': round(elapsed, 3)})
            if state['held']: break
            touch('touchEnd', []); ticks(5); attempts[-1]['messages'] = native(page, TAKE); ticks(30)
        result['hold'] = {'attempts': attempts}
        assert state['held'] and state['state'] == 9, ('a finger held still on the scruff lifts the dog', attempts)
        early = attempts[-1]['early']; ids = [m[0] for m in native(page, TAKE)]
        assert early['left'] and not early['held'] and not early['right'], ('the left press reached the game at once and lifted nothing', early)
        assert ids[:3] == [DOWN, RDOWN, UP] and RUP not in ids, ('left press, then right press and left release', ids)
        shot('held'); held_rect = state['rect']
        for i in range(1, 11): touch('touchMove', [(point['x'] + 6 * i, point['y'] - 3 * i)]); page.wait_for_timeout(60)
        ticks(4); carried = native(page, PET, dog); shot('carried')
        assert carried['held'] and carried['rect'] != held_rect, ('the held dog follows the finger', held_rect, carried)
        touch('touchEnd', []); ticks(6); dropped = native(page, PET, dog); ids = [m[0] for m in native(page, TAKE)]
        assert not dropped['held'] and ids and ids[-1] == RUP and DOWN not in ids, ('the finger lifting is the right release and drops the dog', dropped, ids)
        shot('dropped'); result['hold'].update({'carried': carried, 'dropped': dropped, 'after': ids}); record('lifted', **result); ticks(60)
        # 3. The Tennis Ball, taken out of the Case with a touch, held still over the scruff for a second: it stays in the hand.
        rows = native(page, CASE)
        if rows['size'] != 1:  # Case button 5 opens the inventory: a quick tap, a left click
            b = native(page, BUTTON, ['global66ab54', 0x3cc4]); touch('touchStart', [(b['x'], b['y'])]); page.wait_for_timeout(100); touch('touchEnd', []); ticks(10); rows = native(page, CASE)
        assert rows['size'] == 1, ('a tap on the Case inventory button opens it', rows)
        index = rows['rows'].index('\\Resource\\Toyz\\Tennis Ball.toy') - rows['first']
        assert 0 <= index < rows['visible'], rows
        cell = native(page, POINT, native(page, CELL, index)); native(page, TAKE)
        touch('touchStart', [(cell['x'], cell['y'])]); ticks(4)
        assert native(page, PET, dog)['hand'] == 'Toyz/Tennis Ball.toy', 'the touch takes the Tennis Ball out of the Case'
        target = native(page, SCRUFF, dog) or point
        for i in range(1, 13): touch('touchMove', [(cell['x'] + (target['x'] - cell['x']) * i / 12, cell['y'] + (target['y'] - cell['y']) * i / 12)]); page.wait_for_timeout(50)
        native(page, TAKE); page.wait_for_timeout(1000); offered = native(page, PET, dog); ids = [m[0] for m in native(page, TAKE)]; shot('toy-held-still')
        result['toy'] = {'cell': cell, 'target': target, 'offered': offered, 'messages': ids}
        assert offered['hand'] == 'Toyz/Tennis Ball.toy' and not offered['held'] and RDOWN not in ids and UP not in ids, ('a toy held still in front of the dog stays in the hand', result['toy'])
        case = rows['rect']; tx, ty = target['native']; spots = [(tx + 120, ty), (tx - 120, ty), (tx + 220, ty), (case[2] + 60, ty), (700, ty)]
        spot = next((x, y) for x, y in spots if 60 <= x < 960 and not (case[0] - 20 <= x < case[2] + 20 and case[1] - 20 <= y < case[3] + 20))
        floor = native(page, POINT, list(spot))
        for i in range(1, 7): touch('touchMove', [(target['x'] + (floor['x'] - target['x']) * i / 6, target['y'] + (floor['y'] - target['y']) * i / 6)]); page.wait_for_timeout(50)
        touch('touchEnd', []); ticks(8); put = native(page, PET, dog)
        assert put['hand'] is None, ('the ball is let go', put); result['toy']['put'] = put; record('toy', **result); ticks(40)
        # 4. Lift / right-click, then a touch on the scruff: the right button from the start; Lift is released after.
        for attempt in range(8):
            point = scruff(f'lift{attempt}'); lift = page.evaluate(LIFT)
            touch('touchStart', [(lift['x'], lift['y'])]); touch('touchEnd', []); poll("()=>document.querySelector('[data-mobile-controls] button[aria-pressed=true]')!==null", timeout=10)
            native(page, TAKE); touch('touchStart', [(point['x'], point['y'])]); ticks(4); state = native(page, PET, dog)
            if state['held']: break
            touch('touchEnd', []); ticks(30)
        assert state['held'] and state['state'] == 9, ('Lift then a touch on the scruff lifts the dog', state)
        shot('lift-held'); touch('touchEnd', []); ticks(6); after = native(page, PET, dog); ids = [m[0] for m in native(page, TAKE)]
        result['lift'] = {'held': state, 'after': after, 'messages': ids, 'button': page.evaluate(LIFT)}
        assert ids[0] == RDOWN and ids[-1] == RUP and DOWN not in ids and not after['held'], ('Lift: a right press from the start', result['lift'])
        assert result['lift']['button']['pressed'] == 'false', ('Lift is released after one gesture', result['lift'])
        state = page.evaluate(SNAPSHOT); assert not state['error'] and not errors, (state, errors)
        result['status'] = 'passed'; record('passed', **result)
        return result
    except BaseException:
        try: page.screenshot(path=str(out / 'failure.png'))
        except BaseException: pass
        raise
    finally:
        context.close()


def child(a):
    out = a.out; evidence = {'status': 'running', 'runtime': a.runtime}
    def record(stage, **kw):
        evidence.update(kw); evidence['stage'] = stage; (out / 'evidence.json').write_text(json.dumps(evidence, indent=1, default=str)); print(stage, flush=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=TOUCH_DEVICE_ARGS)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', a.runtime, out, record)
            except BaseException as error:
                record('failed', status='failed', error=repr(error), traceback=traceback.format_exc()); raise
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n\n')[0]); p.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    p.add_argument('--out', type=Path, required=True); p.add_argument('--child', action='store_true'); a = p.parse_args(); a.out = a.out.resolve()
    if a.child: return child(a)
    assert not a.out.exists(), 'Fresh output required'; a.out.mkdir(parents=True); start = time.monotonic(); timed = False
    with (a.out / 'run.log').open('w', encoding='utf8') as log:
        proc = subprocess.Popen([sys.executable, '-X', 'utf8', '-u', str(Path(__file__).resolve()), '--child', '--runtime', a.runtime, '--out', str(a.out)], cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
        try: code = proc.wait(timeout=600)
        except subprocess.TimeoutExpired: timed = True; subprocess.run(['taskkill', '/PID', str(proc.pid), '/T', '/F'], capture_output=True); code = proc.wait(timeout=30)
    terminal = {'exitCode': code, 'watchdog': timed, 'elapsedSeconds': round(time.monotonic() - start, 1)}; (a.out / 'terminal.json').write_text(json.dumps(terminal, indent=2)); print(json.dumps(terminal))
    raise SystemExit(code or int(timed))


if __name__ == '__main__':
    main()
