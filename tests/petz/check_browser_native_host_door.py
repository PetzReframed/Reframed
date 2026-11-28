"""Release a scene host pet beside the Door on the production page with real right-button input.

StateDropped's first outcome (508ff1..5090cc): a host pet (Pet +930 AmIHostChar,
+3e14) released within 75 of the Door's centre (+3e4 AreWeNearPetDoor) moves the
utility sprite (+4aec) to an off-edge point (+984 GetAnyOffEdgePoint 5817b0),
clears its goals, pauses (+3a0(5, 0x29a)), sets +4b8a and adds goal 34
(goToSprite) at priority 99 toward the utility sprite. PlanGoToSprite
(55bcc0, 55bf63) then removes the host once it is wholly off screen: the
scene's SetHostCharacterInfo (+f8), Pet +6c(1) and message 0x85d. The check
requires the drop outcome and reports whether that departure follows within 600
ticks.

A male cat built for the run is imported, admitted through the Case and
taken to Arabia with the Case's Go To. The check waits for Arabia's own
MakeHostCharacter to make a host (no roll is accepted for it), finds visible
scruff pixels with the native ball picker, and drives only the page mouse.
Native reads observe the outcome; no state, goal or input field is written.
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
from tests.petz.check_browser_native_scene_travel import leave

# The host is Arabia's Area +c6c smart pointer.
ACTOR = "const {world,manager}=R.owners,a=world.global66a820.fieldc6c?.fieldc??null;"
PAGE = "const client=R.owners.windows.clientElement(world.getShlGlobals().field540),box=client.getBoundingClientRect(),page=(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight});"
# The Case's Door (Sprite_Door root 5bad18 hosted by the Case, Host table 5ba594) is found by its tables,
# so no door-selection draw is spent; the Adoption Center's Door is hosted by Sprite_Adpt.
DOOR_CENTRE = "const door=manager.actors.slice(0,manager.actorCount).filter(x=>x?.execution?.field0?.address===0x5bad18&&x.execution.field3b64?.field0?.address===0x5ba594),d=door[0]?.execution,centre=d?{x:(d.field3c68+d.field3c70)>>1,y:(d.field3c6c+d.field3c74)>>1}:null;"
STATE = """async R=>{const {createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js');""" + ACTOR + DOOR_CENTRE + PAGE + """
 if(!a)return null;const s=a.execution,p=createNativePetRelativePoint(world).relativePoint(a,{},a),u=s.field4aec?.execution;
 return{id:s.field3694&65535,host:s.flag3e14&255,state:a.stateMachine.field4,held:s.field3c38===world.global66a338,holder:s.field3c38!==null,
  flag4b8a:s.flag4b8a&255,goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>({id:g.field4,priority:g.field38,utility:g.field8?.fieldc===s.field4aec})),
  utility:u?[u.field140,u.field144,u.field148,u.field14c]:null,rect:[s.field140,s.field144,s.field148,s.field14c],view:[client.clientWidth,client.clientHeight],
  doors:door.length,distance:centre?Math.round(Math.hypot(p.field0-centre.x,p.field4-centre.y)):null,pet:page(p.field0,p.field4),door:centre?page(centre.x,centre.y):null};}"""
SCRUFF = """async R=>{const {createNativePettingContact}=await import('/petz/native-petting-contact.js');""" + ACTOR + PAGE + """
 if(!a)return null;const s=a.execution,contact=createNativePettingContact(a,world),ball=contact.getModelBall(2);
 for(let y=Math.max(0,s.field144);y<Math.min(client.clientHeight,s.field14c);y+=2)for(let x=Math.max(0,s.field140);x<Math.min(client.clientWidth,s.field148);x+=2){
  if(contact.pickCartesianBall(s.field3080,{x:s.field140,y:s.field144},{x,y})===ball)return{...page(x,y),ball};}
 return{missing:true,ball};}"""
# Per pet update (phase 8) of the host: state, goals and whether it is still current;
# the host link and 0x85d posts are read afterwards.
OBSERVE = """(R,C,G)=>{""" + ACTOR + """
 const host=a,original=world.dispatchWorldSpriteUpdateTask;G.hostDoor={rows:[],host};
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const result=yield*original.call(this,actor,receiver,phase,...args);
  if(phase===8&&actor===host){const s=actor.execution,sh=world.getShlGlobals(),row={state:actor.stateMachine.field4,goal:s.field3d50.field14.find(g=>g.field4>0)?.field4??null,has34:s.field3d50.field14.some(g=>g.field4===34),view:[sh.field2ac?.left??sh.field2ac,sh.field2b4].join(','),rect:[s.field140,s.field144,s.field148,s.field14c].join(',')};
   const last=G.hostDoor.rows.at(-1);if(!last||last.state!==row.state||last.goal!==row.goal||last.view!==row.view)G.hostDoor.rows.push(row);else last.rect=row.rect;}
  return result;};return true;}"""
GONE = """(R,C,G)=>{const {world}=R.owners,h=G.hostDoor.host;let live=true;try{h.execution.field3694;}catch(e){live=false;}
 return{link:world.global66a820.fieldc6c?.fieldc===h,live,deleteFlag:live?h.execution.flag1c8&255:null,rows:G.hostDoor.rows};}"""


def run(browser, origin, runtime, wait_seconds):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
        page.on('worker', lambda worker: worker.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        notices = []

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    page.wait_for_timeout(1000)
                    raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notices.append(notice.first.inner_text())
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
        intro, until = [], time.monotonic() + 240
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
        out = {'runtime': 'worker' if application_worker(page) else 'main'}
        assert out['runtime'] == runtime, out
        go = leave(page, poll, tick, 'Arabia', None, False, [])
        out['arrived'] = {'area': go['area'], 'tick': go['tick']}
        print(json.dumps({'stage': 'arabia', **out['arrived']}), flush=True)
        # Arabia's RunUpdate asks MakeHostCharacter every twentieth tick past 50; its two 85 rolls decide.
        until = time.monotonic() + wait_seconds
        while (host := native(page, STATE)) is None:
            if time.monotonic() > until:
                raise AssertionError({'host': 'no host arrived', 'tick': tick()})
            poll('()=>true')
            page.wait_for_timeout(500)
        out['hostArrived'] = {'tick': tick(), 'id': host['id'], 'host': host['host']}
        print(json.dumps({'stage': 'host', **out['hostArrived']}), flush=True)
        assert host['host'] == 1, host
        # Let the host finish arriving and settle somewhere on screen.
        until = time.monotonic() + 120
        while True:
            ticks(10)
            host = native(page, STATE)
            assert host is not None, 'the host stays until it is carried'
            r = host['rect']
            if host['state'] not in (9, 10, 13, 15, 16) and r[0] >= 0 and r[2] <= host['view'][0] and r[1] >= 0:
                break
            if time.monotonic() > until:
                raise AssertionError({'settle': host})

        def grab():
            for attempt in range(120):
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
                    print(json.dumps({'stage': 'grab', 'attempt': attempt, 'point': point}), flush=True)
                ticks(3)
            raise AssertionError({'grab': native(page, STATE)})

        point = grab()
        out['grabbed'] = native(page, STATE)
        for _ in range(200):
            state = native(page, STATE)
            assert state['state'] == 9 and state['held'], state
            if state['distance'] is not None and state['distance'] < 20:
                break
            point = {'x': point['x'] + max(-12, min(12, state['door']['x'] - state['pet']['x'])),
                     'y': point['y'] + max(-12, min(12, state['door']['y'] - state['pet']['y']))}
            page.mouse.move(point['x'], point['y'])
            ticks(1)
        ticks(4)
        out['atDoor'] = native(page, STATE)
        assert out['atDoor']['doors'] == 1 and out['atDoor']['distance'] < 75, out['atDoor']
        native(page, OBSERVE)
        page.mouse.up(button='right')
        ticks(2)
        out['released'] = native(page, STATE)
        print(json.dumps({'stage': 'released', 'released': out['released']}), flush=True)
        assert out['released']['flag4b8a'] == 1, out['released']
        assert any(g['id'] == 34 and g['priority'] == 99 and g['utility'] for g in out['released']['goals']), out['released']
        u, view = out['released']['utility'], out['released']['view']
        assert u[0] <= 0 or u[1] <= 0 or u[2] >= view[0] or u[3] >= view[1], out['released']
        # Follow the host for up to 600 ticks: PlanGoToSprite removes a host with +4b8a once it is wholly
        # off screen. The departure is reported, not required (see the docs' verification limits).
        start = tick()
        while True:
            ticks(5)
            gone = native(page, GONE)
            if not gone['link'] or not gone['live'] or gone['deleteFlag'] or tick() > start + 600:
                break
        gone['rows'] = gone['rows'][:12]
        out['departed'] = not gone['link'] or not gone['live'] or bool(gone['deleteFlag'])
        out['after'] = gone
        print(json.dumps({'stage': 'after', 'departed': out['departed'], 'rows': gone['rows']}), flush=True)
        out['notices'] = notices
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
    parser.add_argument('--wait', type=int, default=600, help='seconds to wait for a host to arrive')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'host-door', help='folder for the cat built for the run')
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
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.wait)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
