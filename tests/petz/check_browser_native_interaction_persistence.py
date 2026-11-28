"""Saved effects of the player interactions on the production page, through save and reload.

The test male cat built for the run is imported into fresh browser storage, started through the
original Intro and admitted through the Case, as in the carrying, calling, spraying
and hand-feeding checks. Real page input then carries him, calls him, pets him with
the hand, brushes him with the Family Room brush, sprays him with the Water Spray
Bottle and feeds him a treat by hand.

The saved PetzInfo fields are read before and after each of his updates
(tests/petz/browser-interaction-persistence-fixture.js): the relationship table
(+5bb7c), the VeterinaryHistory samples (+5bb78), the interaction times +30/+44
and +40, the meal time +38, and the nine biorhythms. Each interaction must make its original
change (see verify): carrying none of its own (only a cursor-wiggle Event 4
records play), calling, petting, brushing, spraying and the treat offer record
play, petting and brushing strengthen and spraying weakens associations, and
the cat must eat the treat within 2,400 updates: the meal raises fullness and
stamps +38 in one update (PetJustAteSomething 4fe890). A TREA sample comes only
from PlanEatCapturedSprite (558c10) phase 4, when the treat is on the mouth ball as
the plan starts; a treat eaten through StatePickUpSprite (4fcc20) records none.
Every recorded change of a saved field
must continue from the previous value; fullness is followed to the durable file,
which Save pets writes right after the meal. Then the game is paused, Save pets runs
the game's own save, and the durable file is read back through fresh native
owners: it must equal the live pet exactly. The page is reloaded without
reimport and the cat comes back; his relationship table, history and times as
loaded (read before his first update) must hold every recorded change. The
game's directory watcher (UpdateAdoptedPets 41c510 -> SaveAdoptedPets 4da0f0)
may save the reloaded pet again; that file must hold the loaded state or the
state after one of his recorded updates since.

One native field is set, as in the hand-feeding check: the fullness biorhythm
is lowered to 5 once the treat is in the hand. No goal, state, input field or
random result is forced. Default worker; --runtime main runs the same flow.
"""
from tests.petz.native_manual_save import save_petz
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
from tests.petz.check_browser_native_goto import built_cat, PET, AREA, SNAPSHOT, travel, BUTTON
from tests.petz.check_browser_native_carrying import ACTOR, PAGE, SCRUFF, DOOR
from tests.petz.check_browser_native_calling import POINT, FLOOR
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_native_hand_feeding import STATE as FEED_STATE, HUNGRY, BOX

FIX = '/tests/petz/browser-interaction-persistence-fixture.js'
CAT_FILE = FILENAME = None  # the cat built for the run (tests/petz/built_pets.py) and its file name; main() sets them
PETTING = (0x34, 0x35, 0x36, 0x37)
CURSOR = 'relations.100/20000'
FULLNESS = 'biorhythms.1'

STATE = """async R=>{const {createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js'),{createNativePetStateLocomotion}=await import('/petz/native-pet-state-locomotion.js'),{createNativePetSocialAwareness}=await import('/petz/native-pet-social-awareness.js');""" + ACTOR + PAGE + """
 if(!a)return null;const s=a.execution,p=createNativePetRelativePoint(world).relativePoint(a,{},a),d=createNativePetStateLocomotion(world).invoke(a,s.field0,0x908),c=world.global66ab54.execution,r=createNativePetSocialAwareness(world).invoke(a,s.field0,0x328,{},a);
 return{state:a.stateMachine.field4,inArea:s.field3b64===world.global66a820,listening:(d===null||d===0||d.flag17===0)&&!!s.field3d50.flag20,held:s.field3c38===world.global66a338,holder:s.field3c38!==null,
  position:{x:p.field0,y:p.field4},rect:[s.field140,s.field144,s.field148,s.field14c],projected:[r.field0,r.field4,r.field8,r.fieldc],caseRect:[c.field140,c.field144,c.field148,c.field14c],caseSize:c.field3c60,
  hand:world.global66a088.fieldc===null?null:(world.global66a088.fieldc.execution.field3694),width:client.clientWidth,height:client.clientHeight};}"""
BRUSH = """async R=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js'),{createNativeGoalTargetTypes}=await import('/petz/native-goal-target-types.js');const {world,heap}=R.owners,area=world.global66a820;
 const toys=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).filter(Boolean),brush=toys.find(x=>nativeFamilyRoomToyKind(x.execution.field0)==='brush');if(!brush)return null;const b=brush.execution;
 return{id:createNativeGoalTargetTypes(world).invoke(brush,b.field0,0x188),rect:[b.field140,b.field144,b.field148,b.field14c],held:world.global66a088.fieldc===brush};}"""
SPRAY = """async R=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const {world,manager}=R.owners,rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const bottles=manager.actors.slice(0,manager.actorCount).filter(b=>b&&nativeFamilyRoomToyKind(b.execution.field0)==='spra'&&b.execution.field0.module.container==='Toyz/Water Spray Bottle.toy');
 const bottle=bottles.find(b=>b.execution.field3c38===world.global66a338)??bottles.find(b=>b.execution.field3c38===null&&b.execution.field3b64===world.global66a820);
 return bottle?{rect:rect(bottle.execution),held:bottle.execution.field3c38===world.global66a338}:null;}"""
JOURNAL = '(R,C,G)=>({updates:G.interactionJournal.updates(),journal:G.interactionJournal.journal})'


def nat(page, source, arg=None):
    return native(page, source, arg, fixtures=FIX)


def label(page, name):
    nat(page, '(R,C,G,name)=>{G.interactionJournal.label=name;}', name)


def run(browser, origin, runtime):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
        page.on('worker', lambda worker: worker.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None))
        page.on('response', lambda response: print(json.dumps({'http': response.status, 'url': response.url}), flush=True) if response.status >= 400 else None)
        page.on('requestfailed', lambda request: print(json.dumps({'requestFailed': request.url, 'failure': request.failure}), flush=True))

        def poll(expression, arg=None, timeout=300):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    page.wait_for_timeout(1000)
                    raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notice.first.get_by_role('button').first.click()
                    continue
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda count: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + count)
        pet = lambda: nat(page, STATE)

        def move(x, y, steps=1):
            p = native(page, POINT, [x, y])
            page.mouse.move(p['x'], p['y'], steps=steps)

        def start(import_pet, playing=None):
            page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            if import_pet:
                page.locator('input[type=file]').set_input_files(CAT_FILE)
                page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
            page.get_by_role('button', name='Run', exact=True).click()
            intro, until = [], time.monotonic() + 300
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    raise RuntimeError(state['error'] or '\n'.join(errors))
                if state['phase'] == 'playing' and state['tick'] >= 20:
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
            if playing:
                playing()
            if native(page, AREA) != 'Family Room':
                travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            admissions, until = 0, time.monotonic() + 300
            while True:
                poll('()=>true')
                pets = native(page, PET)
                if len(pets) == 1 and pets[0]['inCurrentArea']:
                    return
                if time.monotonic() > until:
                    raise AssertionError({'admission': pets})
                if not pets and admissions < 3:
                    admit_native_case_pet(page, poll)
                    admissions += 1
                page.wait_for_timeout(200)

        def free(extra=(), timeout=300):
            # Wait, never force, for a goal that listens to the player.
            deadline = time.monotonic() + timeout
            while True:
                state = pet()
                if state and state['inArea'] and state['listening'] and state['state'] not in (9, 10, 13, 15, 16, *PETTING, *extra) and not state['holder']:
                    return state
                if time.monotonic() > deadline:
                    raise AssertionError({'waitingForListeningGoal': state})
                ticks(3)

        def entries(name):
            return [e for e in nat(page, JOURNAL)['journal'] if e['label'] == name and not e.get('outside')]

        def changed(entry, field):
            return next((c for c in entry['changes'] if c['field'] == field), None)

        out = {'runtime': runtime}
        start(True)
        ticks(40)
        free()
        nat(page, '(R,C,G)=>C.installInteractionJournal(R,G)')
        out['initial'] = nat(page, '(R,C)=>C.livePersistent(R).state')
        out['startTick'] = tick()
        print(json.dumps({'stage': 'ready', 'startTick': out['startTick'], 'relations': out['initial']['relations'], 'times': out['initial']['times']}), flush=True)

        # The default Case has no treat box: Cheat Options adds the supported toys to it.
        feed = lambda: native(page, FEED_STATE)
        menu(page, '^Cheat Options')
        panel = page.locator('[data-browser-options="cheat"]')
        panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy)
        unlock_supported_toys(panel)
        poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''
        panel.get_by_role('button', name='Close window', exact=True).click()
        def case_row(name):
            # The Case's toy row, scrolling it with its knob as the vacuum check does.
            row = native(page, CASE_ROW, name)
            for _ in range(6):
                if row:
                    break
                nav = native(page, NAV, name)
                assert nav['index'] >= 0, nav
                move(*centre(nav['knob']))
                page.mouse.down()
                ticks(3)
                for _ in range(20):
                    nav = native(page, NAV, name)
                    target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                    desired = nav['start'] + (nav['end'] - nav['start']) * target / nav['max']
                    current = centre(nav['knob'])[0]
                    move(max(current - 30, min(current + 30, desired)), centre(nav['knob'])[1])
                    ticks(5)
                    if native(page, CASE_ROW, name):
                        break
                page.mouse.up()
                ticks(5)
                row = native(page, CASE_ROW, name)
            assert row, {'case': native(page, NAV, name)}
            return row

        # 1. Carrying: right press on the scruff, carry, release away from the Door.
        # The label covers the presses and the carry only: between presses the cat goes
        # about his own goals, which can add a row for a toy he notices.
        free()
        for attempt in range(80):
            point = native(page, SCRUFF)
            if point and not point.get('missing'):
                page.mouse.move(point['x'], point['y'])
                label(page, 'carry')
                page.mouse.down(button='right')
                ticks(2)
                state = pet()
                if state['state'] == 9 and state['held']:
                    break
                page.mouse.up(button='right')
                label(page, 'idle')
            ticks(3)
        else:
            raise AssertionError({'grab': pet()})
        target = {'x': min(900, point['x'] + 250), 'y': max(160, point['y'] - 200)}
        for step in range(1, 21):
            page.mouse.move(point['x'] + (target['x'] - point['x']) * step / 20, point['y'] + (target['y'] - point['y']) * step / 20)
            ticks(1)
        assert pet()['state'] == 9 and not native(page, DOOR)['near'], pet()
        page.mouse.up(button='right')
        for _ in range(300):
            ticks(1)
            if pet()['state'] not in (9, 10):
                break
        label(page, 'idle')
        page.mouse.move(5, 5)
        ticks(5)
        out['carry'] = {'entries': entries('carry'), 'after': pet()}
        assert out['carry']['after']['state'] not in (9, 10, 13), out['carry']
        print(json.dumps({'stage': 'carried', **out['carry']}), flush=True)

        # 2. Calling: a left double-click on the floor away from the cat.
        out['call'] = None
        for attempt in range(6):
            label(page, 'idle')
            state = free()
            position, bounds, case = state['position'], state['rect'], state['caseRect']
            y = min(state['height'] - 25, max(25, bounds[3] - 10))
            spots = []
            for delta in (250, -250, 320, -320):
                x = position['x'] + delta
                if not 40 < x < state['width'] - 40:
                    continue
                py = max(y, native(page, FLOOR, [x, y]) + 10)
                if py < state['height'] - 10 and not (case[0] - 15 <= x <= case[2] + 15 and case[1] - 15 <= py <= case[3] + 15):
                    spots.append({'x': x, 'y': py})
            if not spots:
                continue
            spot = spots[attempt % len(spots)]
            point = native(page, POINT, [spot['x'], spot['y']])
            page.mouse.move(point['x'], point['y'])
            ticks(2)
            label(page, 'call')
            page.mouse.dblclick(point['x'], point['y'], delay=100)
            ticks(20)
            label(page, 'idle')
            calls = [e for e in entries('call') if any(v['id'] == 0x2f and v['second'] == 'cursor' for v in e['events'])]
            if calls:
                out['call'] = {'spot': spot, 'entries': entries('call')}
                break
        assert out['call'], nat(page, JOURNAL)
        print(json.dumps({'stage': 'called', **out['call']}), flush=True)
        page.mouse.move(5, 5)

        # 3. Petting with the hand: held-button strokes across the cat's middle.
        # Each start of petting rewards (HandleRewarded 57a750, +3 here); stop after the
        # first reward so that the cursor row stays below its clamp of 100 for brushing.
        def stroke(name, limit=160):
            page.mouse.down()
            entered = None
            for n in range(limit):
                state = pet()
                r = state['projected']
                move((r[0] + r[2]) / 2 + (6 if n % 2 else -6), (r[1] + r[3]) / 2)
                ticks(1)
                if entered is None and pet()['state'] in PETTING:
                    entered = n
                if entered is not None and (n - entered >= 60 or any(changed(e, CURSOR) for e in entries(name))):
                    break
            page.mouse.up()
            page.mouse.move(5, 5)
            for _ in range(400):
                ticks(1)
                if pet()['state'] not in PETTING:
                    break
            label(page, 'idle')
            return entered

        for attempt in range(4):
            state = free()
            r = state['projected']
            move((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)
            ticks(3)
            label(page, 'pet')
            entered = stroke('pet')
            if entered is not None and any(changed(e, CURSOR) for e in entries('pet')):
                break
        out['pet'] = {'entered': entered, 'entries': entries('pet')}
        print(json.dumps({'stage': 'petted', **out['pet']}), flush=True)

        # 4. Brushing: take the Family Room brush with a press and stroke with it held.
        # A press picks the brush up and a release drops it: take it and stroke in one hold.
        for attempt in range(4):
            brush = nat(page, BRUSH)
            assert brush, 'Family Room brush'
            free()
            move(*centre(brush['rect']))
            ticks(2)
            label(page, 'brush')
            page.mouse.down()
            ticks(3)
            if not nat(page, BRUSH)['held']:
                page.mouse.up()
                label(page, 'idle')
                ticks(10)
                continue
            entered = None
            for n in range(200):
                state = pet()
                r = state['projected']
                move((r[0] + r[2]) / 2 + (6 if n % 2 else -6), (r[1] + r[3]) / 2, steps=2)
                ticks(1)
                if entered is None and pet()['state'] in PETTING:
                    entered = n
                if entered is not None and (n - entered >= 60 or any(changed(e, f"relations.{brush['id']}/20000") for e in entries('brush'))):
                    break
            page.mouse.up()
            page.mouse.move(5, 5)
            for _ in range(400):
                ticks(1)
                if pet()['state'] not in PETTING:
                    break
            label(page, 'idle')
            if entered is not None and any(changed(e, f"relations.{brush['id']}/20000") for e in entries('brush')):
                break
        out['brush'] = {'id': brush['id'], 'entered': entered, 'entries': entries('brush')}
        print(json.dumps({'stage': 'brushed', **out['brush']}), flush=True)

        # 5. Spraying: the Water Spray Bottle from the Case, released beside the cat.
        state = pet()
        if state['caseSize'] != 1:
            button = native(page, BUTTON, ['global66ab54', 0x3cc4])
            page.mouse.move(button['x'], button['y'])
            page.mouse.down()
            ticks(2)
            page.mouse.up()
            ticks(10)
        row = case_row('Water Spray Bottle.toy')
        hit = None
        for attempt in range(5):
            free()
            # Retake the released bottle from the floor; when the cat holds it or it went
            # back into the Case, take a fresh one from the Case row, as the Node spray rig does.
            bottle = nat(page, SPRAY) if attempt else None
            if bottle:
                spot = {'x': (bottle['rect'][0] + bottle['rect'][2]) / 2, 'y': (bottle['rect'][1] + bottle['rect'][3]) / 2}
            else:
                row = case_row('Water Spray Bottle.toy')
                spot = {'x': row['x'], 'y': row['y']}
            move(spot['x'], spot['y'])
            ticks(2)
            page.mouse.down()
            ticks(3)
            if not (nat(page, SPRAY) or {}).get('held'):
                # The press missed the bottle; release and try again.
                page.mouse.up()
                ticks(10)
                continue
            for _ in range(40):
                state, bottle = pet(), nat(page, SPRAY)
                if not (bottle and bottle['held']):
                    break
                r, b = state['rect'], bottle['rect']
                want = {'x': min(state['width'] - 35, max(r[2] + 40, state['caseRect'][2] + 45)), 'y': (r[1] + r[3]) / 2}
                spot = {'x': max(10, min(state['width'] - 10, spot['x'] + max(-40, min(40, want['x'] - (b[0] + b[2]) / 2)))),
                        'y': max(10, min(state['height'] - 10, spot['y'] + max(-40, min(40, want['y'] - (b[1] + b[3]) / 2))))}
                move(spot['x'], spot['y'])
                ticks(1)
            if not (nat(page, SPRAY) or {}).get('held'):
                # The cat took the bottle from the hand; try again with a free one.
                page.mouse.up()
                ticks(10)
                continue
            ticks(4)
            label(page, 'spray')
            page.mouse.up()
            for _ in range(40):
                ticks(3)
                hit = next((e for e in entries('spray') if any(v['id'] == 14 and v['second'] == 'cursor' for v in e['events'])), None)
                if hit:
                    break
            page.mouse.move(5, 5)
            ticks(10)
            label(page, 'idle')
            if hit:
                break
        out['spray'] = {'hit': hit, 'entries': entries('spray')}
        assert hit, out['spray']
        print(json.dumps({'stage': 'sprayed', **out['spray']}), flush=True)

        # 6. Hand-feeding: a treat from a Beef Treat Box, held before the cat, released beside him.
        # It comes last so that Save pets follows the meal: fullness is a biorhythm that falls
        # with the wall clock, so after the other interactions the rise was gone by the save.
        name = BOX.split('/')[-1]
        row = case_row(name)
        # Drop the box on the floor as far from the cat as the room allows, clear of the
        # Case; a cat beside it can pounce on it and take it, so a fresh one is taken then.
        for attempt in range(3):
            s0 = feed()
            r, c = s0['pet']['rect'], s0['caseRect']
            low, high = c[2] + 80, s0['width'] - 120
            drop = [low if (r[0] + r[2]) / 2 > (low + high) / 2 else high, min(s0['height'] - 60, 540)]
            for _ in range(4):
                move(row['x'], row['y'])
                ticks(2)
                page.mouse.down()
                ticks(3)
                if (feed()['held'] or {}).get('kind') == 'tbox':
                    break
                page.mouse.up()
                ticks(5)
                row = native(page, CASE_ROW, name) or row
            assert (feed()['held'] or {}).get('kind') == 'tbox', feed()
            move(*drop, steps=8)
            ticks(2)
            page.mouse.up()
            ticks(15)
            if feed()['box'] and feed()['inside']:
                break
            row = case_row(name)
        assert feed()['box'] and feed()['inside'], feed()
        # The offer records play only while his goal listens to the player (Pet +908
        # descriptor +17 clear at 500429); when his goal changed before the offer, offer again.
        for offer in range(3):
            free()
            taken, deadline = None, time.monotonic() + 180
            while taken is None and time.monotonic() < deadline:
                for fx, fy in [(.5, .5), (.5, .3), (.5, .7), (.3, .5), (.7, .5)]:
                    inside = feed()['inside']
                    if not inside:
                        break
                    l, t, r, b = inside[0]['rect']
                    move(l + (r - l) * fx, t + (b - t) * fy)
                    ticks(2)
                    label(page, 'feed')
                    page.mouse.down()
                    ticks(3)
                    taken = feed()
                    if taken['held'] and taken['held']['kind'] == 'treat':
                        break
                    page.mouse.up()
                    label(page, 'idle')
                    ticks(3)
                    taken = None
                if taken is None:
                    ticks(20)
            assert taken, feed()
            out['hunger'] = native(page, HUNGRY)
            point = list(taken['cursor'])
            # Hold it before his head for 120 of his updates, as the hand-feeding check does
            # (the page runs in real time, so the loop is bounded by his updates).
            offered, until = nat(page, JOURNAL)['updates'], time.monotonic() + 300
            while nat(page, JOURNAL)['updates'] < offered + 120 and time.monotonic() < until:
                s = feed()
                if not s['held'] or s['held']['token'] != taken['held']['token']:
                    break
                want = s['pet']['head']
                point = [point[0] + max(-16, min(16, want['x'] - point[0])), point[1] + max(-16, min(16, want['y'] - point[1]))]
                point = [max(5, min(s['width'] - 5, point[0])), max(5, min(s['height'] - 5, point[1]))]
                for c in (s['caseRect'], s['box']):
                    if c[0] - 25 <= point[0] <= c[2] + 25 and c[1] - 25 <= point[1] <= c[3] + 25:
                        point[0] = c[2] + 25 if c is s['caseRect'] or want['x'] > (c[0] + c[2]) // 2 else c[0] - 25
                move(*point)
                ticks(1)
            # Release it where it was held, as the hand-feeding check does.
            page.mouse.up()
            if any(any(v['id'] in (2, 3) and v['second'] == 'cursor' for v in e['events']) and changed(e, 'times.played') for e in entries('feed')):
                break
            ticks(20)
        # As in the hand-feeding check, allow 2,400 of his updates for eating. A meal is the
        # PetzInfo +38 stamp of PetJustAteSomething (4fe890); a TREA sample is recorded only
        # by PlanEatCapturedSprite (558c10) phase 4, not when StatePickUpSprite (4fcc20) eats it.
        released, eaten, deadline = nat(page, JOURNAL)['updates'], None, time.monotonic() + 1200
        while eaten is None and time.monotonic() < deadline and nat(page, JOURNAL)['updates'] < released + 2400:
            ticks(10)
            eaten = next((e for e in entries('feed') if changed(e, 'times.fed')), None)
        page.mouse.move(5, 5)
        label(page, 'idle')
        out['feed'] = {'entries': entries('feed'), 'eaten': eaten}
        print(json.dumps({'stage': 'fed', **out['feed']}), flush=True)

        # Pause, save through Save pets, and read the durable file back.
        page.evaluate('async()=>{await entryModule.applicationSession.runtime.debugOptions.pause();}')
        paused_tick = tick()
        page.wait_for_timeout(500)
        assert tick() == paused_tick, 'paused'
        before_save = nat(page, '(R,C)=>C.livePersistent(R)')
        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>!e.hidden&&e.textContent==='Saved 1 pet in this browser.')")
        live = nat(page, '(R,C)=>C.livePersistent(R)')
        saved = nat(page, '(R,C,G,name)=>C.savedPersistent(R,name)', FILENAME)
        journal = nat(page, JOURNAL)
        out['journalUpdates'] = journal['updates']
        out['journal'] = journal['journal']
        out['saved'] = {'id': saved['id'], 'bytes': saved['bytes'], 'state': saved['state']}
        out['saveChangedLive'] = [k for k in live['bytes'] if live['bytes'][k] != before_save['bytes'][k]]
        assert hashlib.sha256(__import__('base64').b64decode(saved['encoded'])).hexdigest() == saved['id']
        assert saved['state'] == live['state'], {'saved': saved['state'], 'live': live['state']}
        assert saved['persistentBytes'] == live['bytes'], [k for k in live['bytes'] if saved['persistentBytes'][k] != live['bytes'][k]]
        page.evaluate('()=>entryModule.applicationSession.stop()')
        print(json.dumps({'stage': 'saved', **out['saved'], 'saveChangedLive': out['saveChangedLive']}), flush=True)

        # Reload without reimport and admit the cat again.
        # The journal is installed as soon as the game plays, before the cat comes back,
        # so the state before his first update is the one loaded from the file; his later
        # updates may change it on their own (a goal completion can reward, +8a8).
        start(False, lambda: nat(page, '(R,C,G)=>C.installInteractionJournal(R,G)'))
        page.evaluate('async()=>{await entryModule.applicationSession.runtime.debugOptions.pause();}')
        reloaded = nat(page, '(R,C,G)=>G.interactionJournal.first')
        assert reloaded, 'reloaded cat updated'
        out['reloadedJournal'] = nat(page, JOURNAL)
        out['reloadedLive'] = nat(page, '(R,C)=>C.livePersistent(R).state')
        again = nat(page, '(R,C,G,name)=>C.savedPersistent(R,name)', FILENAME)
        out['reloaded'] = reloaded
        out['durableAfterReload'] = {'same': again['encoded'] == saved['encoded'], 'id': again['id'], 'bytes': again['bytes'],
                                     'sections': [k for k in saved['persistentBytes'] if again['persistentBytes'][k] != saved['persistentBytes'][k]],
                                     'state': {k: again['state'][k] for k in again['state'] if again['state'][k] != saved['state'][k]}}
        print(json.dumps({'stage': 'reloaded', 'loaded': reloaded, 'live': out['reloadedLive'], 'reloadJournal': out['reloadedJournal'], 'durable': out['durableAfterReload']}), flush=True)
        for key in ('relations', 'history', 'times'):
            assert reloaded[key] == saved['state'][key], {key: {'saved': saved['state'][key], 'reloaded': reloaded[key]}}
        # A watcher save writes the live pet: the file must hold the loaded state or the
        # state after one of his recorded updates since.
        states, current = [], {'relations': dict(reloaded['relations']), 'history': dict(reloaded['history'])}
        states.append(json.dumps(current, sort_keys=True))
        for entry in out['reloadedJournal']['journal']:
            for c in entry['changes']:
                kind, key = c['field'].split('.', 1)
                if kind in current:
                    if c['after'] is None:
                        current[kind].pop(key, None)
                    else:
                        current[kind][key] = c['after']
            states.append(json.dumps(current, sort_keys=True))
        durable = json.dumps({'relations': again['state']['relations'], 'history': again['state']['history']}, sort_keys=True)
        assert durable in states, {'durable': again['state'], 'reloadJournal': out['reloadedJournal']}
        page.evaluate('()=>entryModule.applicationSession.stop()')

        Path('local').mkdir(exist_ok=True)
        Path(f'local/interaction-persistence-{runtime}.json').write_text(json.dumps(out), encoding='utf-8')
        out['assertions'] = verify(out)
        assert not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        out['originalUnchanged'] = True
        return out
    finally:
        context.close()


def verify(out):
    """Each interaction's original change, and every recorded change surviving to the reloaded pet."""
    final = out['reloaded']
    result = {}

    def lookup(state, field):
        kind, key = field.split('.', 1)
        return state[kind].get(key) if kind in ('relations', 'history') else state[kind][int(key)] if kind == 'biorhythms' else state[kind][key]

    # Every recorded change of a saved field continues from the previous value,
    # and the last one is the value in the reloaded pet. Fullness is followed to the
    # durable file only: it is a biorhythm, and loading moves biorhythms with the clock.
    values = {}
    for entry in out['journal']:
        entry['playBefore'] = values.get('history.PLAY', lookup(out['initial'], 'history.PLAY'))
        entry['playedBefore'] = values.get('times.played', lookup(out['initial'], 'times.played'))
        entry['discBefore'] = values.get('history.DISC', lookup(out['initial'], 'history.DISC'))
        for c in entry['changes']:
            if c['field'].startswith('biorhythms.') and c['field'] != FULLNESS:
                continue
            previous = values.get(c['field'], lookup(out['initial'], c['field']))
            assert c['before'] == previous, {'discontinuous': c, 'previous': previous, 'entry': entry}
            values[c['field']] = c['after']
    for field, value in values.items():
        state = out['saved']['state'] if field == FULLNESS else final
        assert lookup(state, field) == value, {'field': field, 'recorded': value, 'reloaded': lookup(state, field)}
    result['followedFields'] = sorted(values)

    def find(entries, predicate, label):
        entry = next((e for e in entries if predicate(e)), None)
        assert entry, {label: entries}
        return next(e for e in out['journal'] if e['update'] == entry['update'] and not e.get('outside'))

    def change(entry, field):
        return next((c for c in entry['changes'] if c['field'] == field), None)

    def played(entry, label):
        # GotPlayedWith 520630: +30 and +44 take time(); VeterinaryHistory::Record 4ee5a0
        # adds a PLAY sample only when the last one is more than 60 seconds old.
        # Within one second of an earlier record the times keep their value, so the
        # played time is checked against the game clock read around the update.
        first, last_clock = entry['clock']
        now = change(entry, 'times.played')
        played_at = now['after'] if now else entry['playedBefore']
        assert first <= played_at <= last_clock, {label: entry, 'playedAt': played_at}
        assert bool(now) == bool(change(entry, 'times.playedDay')), {label: entry}
        play, before = change(entry, 'history.PLAY'), entry['playBefore']
        last = before['times'][-1] if before and before['times'] else None
        if last is None or played_at - last > 60:
            assert play and first <= play['after']['times'][-1] <= last_clock, {label: entry, 'playBefore': before}
        else:
            assert play is None, {label: entry, 'playBefore': before}
        return {'played': played_at, 'playSample': play['after']['values'][-1] if play else None}

    # Carrying: the grab, StateHeld and StateDropped write no saved field. Only an update
    # that handles the cursor-wiggle Event 4 (HandleCursorWiggling 4baa00..4bad62:
    # held pet, cursor) records play, through the generic cursor-source call 500841..50085d.
    result['carry'] = []
    for e in out['carry']['entries']:
        e = next(j for j in out['journal'] if j['update'] == e['update'] and not j.get('outside'))
        saved = [c for c in e['changes'] if not c['field'].startswith('biorhythms.')]
        if not saved:
            continue
        assert any(v['id'] == 4 and v['second'] == 'cursor' for v in e['events']), e
        assert all(c['field'].startswith('times.played') or c['field'] == 'history.PLAY' for c in saved), e
        result['carry'].append({'wiggle': True, **played(e, 'carry')})
    # Calling: Event 0x2f (Empty, cursor) records play.
    call = find(out['call']['entries'], lambda e: any(v['id'] == 0x2f and v['second'] == 'cursor' for v in e['events']), 'call')
    result['call'] = played(call, 'call')
    # Petting: HandleRewarded 57a750 strengthens the (Empty, cursor) token and records play.
    # The petting reward comes from HandlePetting in StatePetting (0x34..0x37); a goal
    # completion can also reward the cursor (5% of plan completions call +8a8).
    pet = find(out['pet']['entries'], lambda e: change(e, CURSOR) and e['state'] in PETTING, 'pet')
    c = change(pet, CURSOR)
    assert (c['after'] or 0) > (c['before'] or 0), pet
    result['pet'] = {'cursor': [c['before'], c['after']], **played(pet, 'pet')}
    # Brushing: the held brush is the token's first target instead of Empty.
    key = f"relations.{out['brush']['id']}/20000"
    brush = find(out['brush']['entries'], lambda e: change(e, key) and e['state'] in PETTING, 'brush')
    b, c = change(brush, key), change(brush, CURSOR)
    assert (b['after'] or 0) > (b['before'] or 0) and c and (c['after'] or 0) > (c['before'] or 0), brush
    result['brush'] = {'brush': [b['before'], b['after']], 'cursor': [c['before'], c['after']], **played(brush, 'brush')}
    # Spraying: HandleDisciplined 57aa70 weakens the (bottle, cursor) token and records DISC,
    # which 4ee5a0 adds only when the last DISC sample is more than 60 seconds old (the cat
    # can spray himself with a bottle he took first); the event's cursor source also records play.
    hit = next(e for e in out['journal'] if e['update'] == out['spray']['hit']['update'] and not e.get('outside'))
    bottle = next(v['first'] for v in hit['events'] if v['id'] == 14 and v['second'] == 'cursor')
    c, b = change(hit, CURSOR), change(hit, f'relations.{bottle}/20000')
    assert c and b and (c['after'] or 0) < (c['before'] or 0) and (b['after'] or 0) < (b['before'] or 0), hit
    disc, before = change(hit, 'history.DISC'), hit['discBefore']
    last = before['times'][-1] if before and before['times'] else None
    if last is None or hit['clock'][0] - last > 60:
        assert disc and hit['clock'][0] <= disc['after']['times'][-1] <= hit['clock'][1], {'spray': hit, 'discBefore': before}
    elif hit['clock'][1] - last <= 60:
        assert disc is None, {'spray': hit, 'discBefore': before}
    result['spray'] = {'bottle': bottle, 'cursor': [c['before'], c['after']], 'bottleRow': [b['before'], b['after']], 'disc': disc['after'] if disc else None, **played(hit, 'spray')}
    # Hand-feeding: the held treat's events record play; eating stamps the meal time and raises fullness.
    offer = find(out['feed']['entries'], lambda e: any(v['id'] in (2, 3) and v['second'] == 'cursor' for v in e['events']) and change(e, 'times.played'), 'feed offer')
    result['feedOffer'] = played(offer, 'feed')
    # Eating is the cat's own eat goal (23), not part of the offer. IngestSprite (4fe750)
    # calls PetJustAteSomething (4fe890), which raises fullness and stamps PetzInfo +38
    # with time() in the same update; both are followed above (+38 to the reloaded pet).
    # A TREA sample (4ee5a0) comes only from PlanEatCapturedSprite (558c10) phase 4, taken
    # when the captured treat is on ball +e8(3) (+3310) as the plan starts. Otherwise its
    # phase 0 picks the treat up with the ingest flag (+4b88) and StatePickUpSprite (4fcc20)
    # eats it with no history; after a pounce the treat is on another ball.
    eaten = out['feed']['eaten']
    assert eaten, out['feed']
    full, fed, trea = change(eaten, FULLNESS), change(eaten, 'times.fed'), change(eaten, 'history.TREA')
    assert full and full['after'] > full['before'], eaten
    assert fed and eaten['clock'][0] <= fed['after'] <= eaten['clock'][1], eaten
    # Save pets follows the meal, so the durable file still holds the rise.
    assert lookup(out['saved']['state'], FULLNESS) > full['before'], {'saved': out['saved']['state'], 'eaten': eaten}
    result['feedEaten'] = {'fullness': [full['before'], full['after']], 'saved': lookup(out['saved']['state'], FULLNESS),
                           'reloaded': lookup(final, FULLNESS), 'fed': fed['after'], 'trea': trea['after'] if trea else None}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'interaction-persistence', help='folder for the cat built for the run')
    args = parser.parse_args()
    global CAT_FILE, FILENAME
    CAT_FILE = built_cat(args.out); FILENAME = Path(CAT_FILE).name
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
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
