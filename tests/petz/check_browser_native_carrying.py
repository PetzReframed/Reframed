"""Carry a cat built for the run by its scruff on the production page using real right-button input.

The built file is read only. Native reads locate visible scruff pixels and observe
State 9, release through StateDropped and resumed activity, and the Door's State 13. No native
state/goal/input fields are forced. Default worker and --runtime main use the same flow.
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
from tests.petz.check_browser_native_goto import built_cat, CAT_NAME, PET, AREA, SNAPSHOT, travel

# The check's cat. A built pet's ID is whatever its adoption gave it, so the built test male cat is found by its name
# (Pet +3696; CAT_NAME, the name tests/petz/test-pets.js gives the role); ID 3004 is the cat of the checks not yet
# moved to built pets. The predicate's parameter is called `a`: the dog checks rewrite the text `===3004` into an
# expression over a.execution.
ACTOR = "const isCat=a=>{try{const s=a.execution,t=s.field3696;return (s.field3694&65535)===3004||String.fromCharCode(...t.slice(0,t.indexOf(0)))===" + CAT_NAME + ";}catch{return false;}};const {world,manager}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(isCat);"
# The file of the cat built for the run; main() builds it under --out.
CAT_FILE = None
PAGE = "const client=R.owners.windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect(),page=(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight});"
STATE = "R=>{" + ACTOR + "if(!a)return null;const s=a.execution;return{state:a.stateMachine.field4,liveState:s.field3d04,flags:s.field39a8,inArea:s.field3b64===world.global66a820,action:s.field4b30,held:s.field3c38===world.global66a338,holder:s.field3c38!==null,rect:[s.field140,s.field144,s.field148,s.field14c]};}"
# Use the actual topmost-ball picker (457d00), exactly as the native fixture does.
SCRUFF = """async R=>{const {createNativePettingContact}=await import('/petz/native-petting-contact.js');""" + ACTOR + PAGE + """
 if(!a)return null;const s=a.execution,contact=createNativePettingContact(a,world),ball=contact.getModelBall(2);
 for(let y=Math.max(0,s.field144);y<Math.min(client.clientHeight,s.field14c);y+=2)for(let x=Math.max(0,s.field140);x<Math.min(client.clientWidth,s.field148);x+=2){
  if(contact.pickCartesianBall(s.field3080,{x:s.field140,y:s.field144},{x,y})===ball)return{...page(x,y),ball};}
 const frame=world.getPettingCartesianPose(a,s.field3080,0x31b8);return{missing:true,ball,frame:[frame.field0,frame.field2],scruff:frame.field544.points[ball],dim:[client.clientWidth,client.clientHeight]};}"""
DOOR = """async R=>{const {createNativePetState9}=await import('/petz/native-pet-state9.js'),{createNativeDoorSelection}=await import('/petz/native-door-selection.js'),{createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js');""" + ACTOR + PAGE + """
 const d=createNativeDoorSelection(world).select().execution,p=createNativePetRelativePoint(world).relativePoint(a,{},a);
 return{near:!!createNativePetState9(world).nearDoor(a),pet:page(p.field0,p.field4),door:page((d.field3c68+d.field3c70)>>1,(d.field3c6c+d.field3c74)>>1)};}"""
OBSERVE = """(R,C,G)=>{""" + ACTOR + """
 G.Error.stackTraceLimit=Infinity;
 const original=world.dispatchWorldSpriteUpdateTask;G.carryObservation=[];
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const result=yield*original.call(this,actor,receiver,phase,...args);
  if(phase===8&&manager.actors.slice(0,manager.actorCount).includes(actor)&&isCat(actor)){const s=actor.execution,row={state:actor.stateMachine.field4,action:s.field4b30,held:s.field3c38===world.global66a338};
   const last=G.carryObservation.at(-1);if(!last||JSON.stringify(last)!==JSON.stringify(row))G.carryObservation.push(row);}
  return result;};return true;}"""


def run(browser, origin, runtime):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
        page.on('worker', lambda worker: worker.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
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

        def grab():
            for attempt in range(80):
                if native(page, STATE) is None:
                    admit_native_case_pet(page, poll)
                    ticks(20)
                point = native(page, SCRUFF)
                if point and not point.get('missing'):
                    page.mouse.move(point['x'], point['y'])
                    page.mouse.down(button='right')
                    ticks(2)
                    state = native(page, STATE)
                    if state and state['state'] == 9 and state['held']:
                        return point
                    page.mouse.up(button='right')
                if attempt % 10 == 0:
                    print(json.dumps({'stage': 'grab', 'attempt': attempt, 'point': point, 'pet': native(page, STATE)}), flush=True)
                ticks(3)
            raise AssertionError({'grab': native(page, STATE)})

        assert out['runtime'] == runtime, out
        print(json.dumps({'stage': 'ready', **out}), flush=True)
        point = grab()
        out['scruff'] = point
        print(json.dumps({'stage': 'held', 'scruff': point}), flush=True)
        # Move into the room and above the floor. Real mouse input crosses page -> worker.
        out['grabbed'] = native(page, STATE)
        target = {'x': min(900, point['x'] + 300), 'y': max(140, point['y'] - 300)}
        for step in range(1, 26):
            page.mouse.move(point['x'] + (target['x'] - point['x']) * step / 25,
                            point['y'] + (target['y'] - point['y']) * step / 25)
            ticks(1)
            state = native(page, STATE)
            assert state['state'] == 9 and state['held'], state
        out['carried'] = native(page, STATE)
        assert abs(out['carried']['rect'][0] - out['grabbed']['rect'][0]) + abs(out['carried']['rect'][1] - out['grabbed']['rect'][1]) > 100, out
        assert not native(page, DOOR)['near']
        ticks(4)
        native(page, '(R,C,G)=>{G.carryObservation=[];}')
        page.mouse.up(button='right')
        for _ in range(200):
            ticks(1)
            state = native(page, STATE)
            if state['state'] not in (9, 10):
                break
        out['fall'] = native(page, '(R,C,G)=>G.carryObservation')
        print(json.dumps({'stage': 'released', 'carried': out['carried'], 'fall': out['fall']}), flush=True)
        assert any(s['state'] == 10 and not s['held'] for s in out['fall']), out
        assert state['state'] not in (9, 10, 13) and not state['holder'], state
        out['released'] = state
        print(json.dumps({'stage': 'continued', 'fall': out['fall']}), flush=True)
        point = grab()
        for _ in range(150):
            door = native(page, DOOR)
            if door['near'] and abs(door['door']['x'] - door['pet']['x']) + abs(door['door']['y'] - door['pet']['y']) < 20:
                break
            point = {'x': point['x'] + max(-12, min(12, door['door']['x'] - door['pet']['x'])),
                     'y': point['y'] + max(-12, min(12, door['door']['y'] - door['pet']['y']))}
            page.mouse.move(point['x'], point['y'])
            ticks(1)
            state = native(page, STATE)
            assert state['state'] == 9 and state['held'], state
        ticks(6)
        out['atDoor'] = native(page, DOOR)
        assert out['atDoor']['near'], out
        native(page, '(R,C,G)=>{G.carryObservation=[];}')
        page.mouse.up(button='right')
        ticks(10)
        out['doorDrop'] = native(page, '(R,C,G)=>G.carryObservation')
        assert any(s['state'] == 13 and not s['held'] for s in out['doorDrop']), out
        out['endTick'] = tick()
        assert not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        out['originalUnchanged'] = True
        return out
    finally:
        context.close()


def main():
    global CAT_FILE
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'carrying', help='folder for the cat built for the run')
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









