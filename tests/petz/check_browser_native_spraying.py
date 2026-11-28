"""Spray a cat built for the run with the Case's Water Spray Bottle using real page mouse input.

Native reads observe bottle/mist construction, Event14(bottle,cursor), Goal92 at
priority100, Plan88 and State64. Fresh browser storage, original Intro and Case
admission; no biology, RNG, input fields or goals are forced. This check does
not claim persistence. Default worker; --runtime main exercises the same flow.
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
from tests.petz.check_browser_native_goto import built_cat, PET, AREA, SNAPSHOT, travel
# The file of the cat built for the run; main() builds it under --out.
CAT_FILE = None

from tests.petz.check_browser_native_carrying import ACTOR, PAGE

from tests.petz.check_browser_native_calling import POINT
from tests.petz.check_browser_native_garden import CASE_ROW
from tests.petz.check_browser_native_goto import BUTTON

STATE = """async(R,C,G)=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');""" + ACTOR + PAGE + """
 const actors=manager.actors.slice(0,manager.actorCount),bottle=actors.find(b=>b&&nativeFamilyRoomToyKind(b.execution.field0)==='spra'&&b.execution.field0.module.container==='Toyz/Water Spray Bottle.toy'),c=world.global66ab54.execution,rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const b=bottle?.execution,m=b?.field3c68?.execution;
 return{pet:a?{rect:rect(a.execution),state:a.stateMachine.field4,inArea:a.execution.field3b64===world.global66a820}:null,caseRect:rect(c),caseSize:c.field3c60,width:client.clientWidth,height:client.clientHeight,
  bottle:b?{rect:rect(b),held:b.field3c38===world.global66a338,inArea:b.field3b64===world.global66a820,adjective18:b.field3b0c,mistLinked:!!m&&m.field3c68===bottle,mistOffsets:m?[m.field3c70,m.field3c74]:null,mistInArea:m?.field3b64===world.global66a820}:null};}"""
OBSERVE = """async(R,C,G)=>{const {nativePetEventRow}=await import('/petz/native-pet-event-insertion.js');""" + ACTOR + """
 G.Error.stackTraceLimit=Infinity;G.sprayBottle=null;G.sprayObservation={events:[],goals:[],plans:[],states:[],updates:0,hit:false};
 const original=world.dispatchWorldSpriteUpdateTask;
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){
  const observe=phase===8&&isCat(actor)&&G.sprayObservation;
  if(observe){const q=actor.execution.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if((row.field4===14||row.field4===13)&&row.field8.fieldc===G.sprayBottle){const e={id:row.field4,bottle:true,cursor:row.field18.fieldc===world.global66a338};observe.events.push(e);if(e.id===14&&e.cursor)observe.hit=true;}}}
  const result=yield* original.call(this,actor,receiver,phase,...args);
  if(observe&&observe.hit&&manager.actors.slice(0,manager.actorCount).includes(actor)){
   observe.updates++;const s=actor.execution;for(const goal of s.field3d50.field14){if(goal.field4===92&&goal.field38>=100&&!observe.goals.includes(goal.field4))observe.goals.push(goal.field4);if(goal.field4===92&&goal.field40?.field4===88&&!observe.plans.includes(88))observe.plans.push(88);}
   if(!observe.states.includes(actor.stateMachine.field4))observe.states.push(actor.stateMachine.field4);
  }
  return result;
 };return true;}"""
CAPTURE = """async(R,C,G)=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const {world,manager}=R.owners;
 G.sprayBottle=manager.actors.slice(0,manager.actorCount).find(b=>b&&nativeFamilyRoomToyKind(b.execution.field0)==='spra'&&b.execution.field0.module.container==='Toyz/Water Spray Bottle.toy'&&b.execution.field3c38===world.global66a338);return!!G.sprayBottle;}"""


def run(browser, origin, runtime):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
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
        page.locator('input[type=file]').set_input_files(CAT_FILE)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
        page.get_by_role('button', name='Run', exact=True).click()
        intro = []
        until = time.monotonic() + 240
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
        native(page, OBSERVE)
        out = {'runtime': 'worker' if application_worker(page) else 'main', 'startTick': tick()}

        assert out['runtime'] == runtime, out
        print(json.dumps({'stage': 'ready', **out}), flush=True)
        state = native(page, STATE)
        if state['caseSize'] != 1:
            button = native(page, BUTTON, ['global66ab54', 0x3cc4])
            page.mouse.move(button['x'], button['y'])
            page.mouse.down()
            ticks(2)
            page.mouse.up()
            ticks(10)
        row = native(page, CASE_ROW, 'Water Spray Bottle.toy')
        assert row, {'waterSprayCaseRow': row, 'state': native(page, STATE)}
        point = {'x': row['x'], 'y': row['y']}

        def move(point):
            page_point = native(page, POINT, [point['x'], point['y']])
            page.mouse.move(page_point['x'], page_point['y'])

        move(point)
        page.mouse.down()
        ticks(3)
        assert native(page, CAPTURE), native(page, STATE)
        out['taken'] = native(page, STATE)['bottle']
        assert out['taken']['held'] and out['taken']['adjective18'] == 100, out
        assert out['taken']['mistLinked'] and out['taken']['mistOffsets'] == [-53, -23], out
        print(json.dumps({'stage': 'taken', 'bottle': out['taken']}), flush=True)
        out['attempts'] = []
        for attempt in range(5):
            if attempt:
                state = native(page, STATE)
                assert state['bottle'], state
                r = state['bottle']['rect']
                point = {'x': (r[0] + r[2]) / 2, 'y': (r[1] + r[3]) / 2}
                move(point)
                page.mouse.down()
                ticks(3)
                assert native(page, STATE)['bottle']['held'], native(page, STATE)
            # Steer the bottle's own center, not the cursor, beside the moving pet.
            for _ in range(40):
                state = native(page, STATE)
                assert state['pet'] and state['bottle'] and state['bottle']['held'], state
                r, b = state['pet']['rect'], state['bottle']['rect']
                target = {'x': min(state['width'] - 35, max(r[2] + 40, state['caseRect'][2] + 45)), 'y': (r[1] + r[3]) / 2}
                point = {'x': max(10, min(state['width'] - 10, point['x'] + max(-40, min(40, target['x'] - (b[0] + b[2]) / 2)))),
                         'y': max(10, min(state['height'] - 10, point['y'] + max(-40, min(40, target['y'] - (b[1] + b[3]) / 2))))}
                move(point)
                ticks(1)
            ticks(4)
            before = native(page, STATE)
            page.mouse.up()
            ticks(2)
            print(json.dumps({'stage': 'sprayed', 'attempt': attempt + 1, 'before': before}), flush=True)
            for _ in range(40):
                ticks(3)
                observed = native(page, '(R,C,G)=>G.sprayObservation')
                if observed['hit'] and 92 in observed['goals'] and 88 in observed['plans'] and 64 in observed['states']:
                    break
            state = native(page, STATE)
            out['attempts'].append({'bottle': state['bottle'], 'observation': observed})
            if observed['hit'] and 92 in observed['goals'] and 88 in observed['plans'] and 64 in observed['states']:
                break
        out['observation'] = native(page, '(R,C,G)=>G.sprayObservation')
        assert out['observation']['hit'], out
        assert 92 in out['observation']['goals'] and 88 in out['observation']['plans'] and 64 in out['observation']['states'], out
        assert not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        out['originalUnchanged'] = True
        out['endTick'] = tick()
        return out
    finally:
        context.close()


def main():
    global CAT_FILE
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'spraying', help='folder for the cat built for the run')
    args = parser.parse_args()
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
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
