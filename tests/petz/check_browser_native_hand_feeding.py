"""Feed a cat built for the run a treat by hand on the production page with real input.

Uses isolated browser storage, original Intro and Case admission, as the
calling and carrying checks do. The default Case has no treat box,
so the page's Cheat Options "Unlock supported toys" button adds the supported
toys to it. Real page input: the left press that takes a
Beef Treat Box out of the Family Room Case and drops it on the floor, the left
press that takes the treat out of the box, the held drag that brings it in
front of the cat's head, holding it there, and the release. One native field
is set synthetically: once the treat is in the hand, the cat's fullness trait
(PetzInfo trait 1) is lowered to 5, as the Node observation does, so that he
wants food. No goal, state, input field or RNG result is forced; the check
waits for a goal that listens to the player (Pet +908 descriptor +17 clear)
before the press, and keeps the hand clear of the Case and the treat box, which
would take the treat back on release.

Passive per-update reads assert that the treat follows the mouse while held,
that goal 23 (eat) has the held treat as its target, that the cat takes it in
his mouth (Pet +330c) and that his fullness then rises, with no
page, worker or runtime errors. Default worker; --runtime main runs the same
input on the main thread. The original PET stays unchanged."""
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
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_options import menu,unlock_supported_toys

OFFER_UPDATES = 120
EAT_UPDATES = 2400
BOX = 'Toyz/Beef Treat Box.toy'

# The cat, the treat box on the floor and the treats still inside it.
STATE = """async R=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js'),{createNativePetStateLocomotion}=await import('/petz/native-pet-state-locomotion.js');""" + ACTOR + PAGE + """
 const heap=R.owners.heap,all=manager.actors.slice(0,manager.actorCount).filter(Boolean),kind=x=>nativeFamilyRoomToyKind(x.execution.field0),rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const tbox=all.find(x=>kind(x)==='tbox'&&x.execution.field0.module?.container==='""" + BOX + """'&&x.execution.field3b64===world.global66a820);
 const host=tbox?.execution.field3430,inside=host?Array.from({length:host.field114},(_,i)=>heap.readPointer(host.field110,i*4)).filter(x=>x&&kind(x)==='treat'):[];
 let pet=null;if(a){const s=a.execution,d=createNativePetStateLocomotion(world).invoke(a,s.field0,0x908),facing=createNativePetStateLocomotion(world).invoke(a,s.field0,0x374,a)>0;
  pet={state:a.stateMachine.field4,inArea:s.field3b64===world.global66a820,listening:(d===null||d===0||d.flag17===0)&&!!s.field3d50.flag20,rect:rect(s),head:{x:facing?s.field148+30:s.field140-30,y:s.field144+20}};}
 const held=world.global66a088.fieldc;
 return{tick:world.getShlGlobals().field368,pet,box:tbox?rect(tbox.execution):null,tokens:{box:tbox?heap.token(tbox):0,case:heap.token(world.global66ab54),pet:a?heap.token(a):0},inside:inside.map(x=>({token:heap.token(x),rect:rect(x.execution)})),
  held:held?{token:heap.token(held),kind:kind(held),rect:rect(held.execution)}:null,cursor:[world.getShlGlobals().field2f8,world.getShlGlobals().field2fc],caseRect:rect(world.global66ab54.execution),width:client.clientWidth,height:client.clientHeight};}"""
POINT = "(R,C,G,[x,y])=>{" + ACTOR + PAGE + "return page(x,y);}"
# Synthetic setup: lower the fullness trait so the cat wants food.
HUNGRY = """async R=>{const {nativePetzInfoTraits}=await import('/petz/native-petz-info-storage.js');""" + ACTOR + """const t=nativePetzInfoTraits(a.execution.field4b64.field9b0.field0);const before=t[1].field4;t[1].field4=5;return{before,after:t[1].field4};}"""
# Per-update passive reads of the cat once the cursor holds the treat.
OBSERVE = """async(R,C,G)=>{const {nativePetzInfoTraits}=await import('/petz/native-petz-info-storage.js');""" + ACTOR + """
 G.Error.stackTraceLimit=Infinity;
 const s=a.execution,traits=nativePetzInfoTraits(s.field4b64.field9b0.field0),treat=world.global66a088.fieldc;
 const o=G.feedObservation={phase:'offer',fullness:[traits[1].field4,traits[1].field4],interaction:false,beforeInteraction:s.field4b64.field30,goals:[],states:[],eatTarget:null,mouth:null,ateAt:null,offerUpdates:0,eatUpdates:0,heldUpdates:0,treatLive:true,treatRects:[],log:[],lastKey:null,treatToken:R.owners.heap.token(treat),area:R.owners.heap.token(world.global66a820)};
 const original=world.dispatchWorldSpriteUpdateTask;
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const result=yield* original.call(this,actor,receiver,phase,...args);
  if(phase===8&&actor===a&&manager.actors.slice(0,manager.actorCount).includes(actor)){
   if(o.phase==='offer')o.offerUpdates++;else o.eatUpdates++;
   for(const g of s.field3d50.field14)if(g.field4>0){if(!o.goals.includes(g.field4))o.goals.push(g.field4);
    if(g.field4===23&&o.eatTarget===null&&(g.field8?.fieldc===treat||g.field18?.fieldc===treat))o.eatTarget={phase:o.phase,update:o.phase==='offer'?o.offerUpdates:o.eatUpdates,first:g.field8?.fieldc===treat,secondCursor:g.field18?.fieldc===world.global66a338};}
   if(!o.states.includes(actor.stateMachine.field4))o.states.push(actor.stateMachine.field4);
   if(world.global66a088.fieldc===treat){o.heldUpdates++;const t=treat.execution;o.treatRects.push([t.field140,t.field144,t.field148,t.field14c]);if(o.treatRects.length>4)o.treatRects.shift();}
   if(o.mouth===null&&s.field330c===treat)o.mouth={phase:o.phase,update:o.phase==='offer'?o.offerUpdates:o.eatUpdates};
   o.treatLive=manager.actors.slice(0,manager.actorCount).includes(treat);
   const row={phase:o.phase,update:o.phase==='offer'?o.offerUpdates:o.eatUpdates,state:actor.stateMachine.field4,goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field8?.fieldc?R.owners.heap.token(g.field8.fieldc):0]),mouth:s.field330c?R.owners.heap.token(s.field330c):0,fullness:traits[1].field4,treatLive:o.treatLive,treatHost:o.treatLive?R.owners.heap.token(treat.execution.field3b64):0,treatRect:o.treatLive?[treat.execution.field140,treat.execution.field144,treat.execution.field148,treat.execution.field14c]:null};
   const key=JSON.stringify({...row,phase:0,update:0,treatRect:0});if(key!==o.lastKey&&o.log.length<300){o.log.push(row);o.lastKey=key;}
   const prior=o.fullness[1];o.fullness[1]=traits[1].field4;o.interaction=s.field4b64.field30!==o.beforeInteraction;
   if(o.ateAt===null&&traits[1].field4>prior)o.ateAt={phase:o.phase,update:o.phase==='offer'?o.offerUpdates:o.eatUpdates,fullness:[prior,traits[1].field4]};
  }
  return result;};return true;}"""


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
        state = lambda: native(page, STATE)
        observation = lambda: native(page, '(R,C,G)=>G.feedObservation')

        def move(x, y, steps=1):
            p = native(page, POINT, [x, y]); page.mouse.move(p['x'], p['y'], steps=steps)

        # Saved cat, original Intro, Family Room, Case admission (as in check_browser_native_calling).
        page.locator('input[type=file]').set_input_files(CAT_FILE)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
        page.get_by_role('button', name='Run', exact=True).click()
        intro, until = [], time.monotonic() + 240
        while time.monotonic() < until:
            snap = page.evaluate(SNAPSHOT)
            if snap['error'] or errors:
                raise RuntimeError(snap['error'] or '\n'.join(errors))
            if snap['phase'] == 'playing' and snap['tick'] >= 20:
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
        out = {'runtime': 'worker' if application_worker(page) else 'main', 'startTick': tick()}
        assert out['runtime'] == runtime, out
        print(json.dumps({'stage': 'ready', **out}), flush=True)

        # The default Case has no treat box: Cheat Options adds the supported toys to it.
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy); unlock_supported_toys(panel); poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        # The Beef Treat Box from the Case (scrolling the Case's toy row as the vacuum check does).
        name = BOX.split('/')[-1]
        row = native(page, CASE_ROW, name)
        for _ in range(6):
            if row:
                break
            nav = native(page, NAV, name); assert nav['index'] >= 0, nav
            move(*centre(nav['knob'])); page.mouse.down(); ticks(3)
            for _ in range(20):
                nav = native(page, NAV, name); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                desired = nav['start'] + (nav['end'] - nav['start']) * target / nav['max']; current = centre(nav['knob'])[0]
                move(max(current - 30, min(current + 30, desired)), centre(nav['knob'])[1]); ticks(5)
                if native(page, CASE_ROW, name):
                    break
            page.mouse.up(); ticks(5); row = native(page, CASE_ROW, name)
        assert row, {'case': native(page, NAV, name)}
        s0 = state()
        drop = [min(s0['width'] - 120, max(s0['pet']['rect'][2] + 160, 520)), min(s0['height'] - 60, 540)]
        for _ in range(4):
            move(row['x'], row['y']); ticks(2); page.mouse.down(); ticks(3)
            if (state()['held'] or {}).get('kind') == 'tbox':
                break
            page.mouse.up(); ticks(5); row = native(page, CASE_ROW, name) or row
        assert (state()['held'] or {}).get('kind') == 'tbox', {'row': row, 'state': state()}
        move(*drop, steps=8); ticks(2); page.mouse.up(); ticks(15)
        placed = state()
        assert placed['box'] and placed['inside'] and placed['held'] is None, placed
        out['box'] = {'drop': drop, 'rect': placed['box'], 'treats': len(placed['inside'])}
        print(json.dumps({'stage': 'box', **out['box']}), flush=True)

        # Wait for a native goal that listens to the player; never force a goal.
        deadline = time.monotonic() + 240
        while not ((s := state())['pet'] and s['pet']['inArea'] and s['pet']['listening'] and s['pet']['state'] not in (9, 10, 13, 15, 16)):
            if time.monotonic() > deadline:
                raise AssertionError({'waitingForListeningGoal': s})
            ticks(3)

        # Press the treat sticking out of the box. A cat standing over the box
        # takes the press instead, so wait for him to step away and try again.
        taken, deadline = None, time.monotonic() + 120
        while taken is None and time.monotonic() < deadline:
            for fx, fy in [(.5, .5), (.5, .3), (.5, .7), (.3, .5), (.7, .5)]:
                if not (inside := state()['inside']):
                    break
                l, t, r, b = inside[0]['rect']
                move(l + (r - l) * fx, t + (b - t) * fy); ticks(2); page.mouse.down(); ticks(3)
                taken = state()
                if taken['held'] and taken['held']['kind'] == 'treat':
                    break
                page.mouse.up(); ticks(3); taken = None
            if taken is None:
                ticks(20)
        assert taken, state()
        # Make him hungry only now, so that he cannot empty the box first.
        out['hunger'] = native(page, HUNGRY)
        native(page, OBSERVE)
        out['taken'] = taken['held']
        print(json.dumps({'stage': 'taken', 'treat': taken['held'], 'cursor': taken['cursor']}), flush=True)

        # Bring it in front of the cat's head with the button held and hold it there.
        point = list(taken['cursor'])
        until = time.monotonic() + 180
        while (o := observation())['offerUpdates'] < OFFER_UPDATES and time.monotonic() < until:
            s = state()
            if not s['held'] or s['held']['token'] != taken['held']['token']:
                break
            want = s['pet']['head']
            point = [point[0] + max(-16, min(16, want['x'] - point[0])), point[1] + max(-16, min(16, want['y'] - point[1]))]
            point = [max(5, min(s['width'] - 5, point[0])), max(5, min(s['height'] - 5, point[1]))]
            # A toy released over the Case or the treat box goes back into it, so keep the hand beside them.
            for c in (s['caseRect'], s['box']):
                if c[0] - 25 <= point[0] <= c[2] + 25 and c[1] - 25 <= point[1] <= c[3] + 25:
                    point[0] = c[2] + 25 if c is s['caseRect'] or want['x'] > (c[0] + c[2]) // 2 else c[0] - 25
            move(*point); ticks(1)
        offered = observation(); offered_state = state()
        out['offered'] = {k: offered[k] for k in ('offerUpdates', 'heldUpdates', 'goals', 'states', 'eatTarget', 'mouth', 'interaction', 'treatRects')}
        out['offered']['treatHeld'] = bool(offered_state['held'] and offered_state['held']['token'] == taken['held']['token'])
        print(json.dumps({'stage': 'offered', **out['offered']}), flush=True)

        # Release beside the cat and wait for him to eat it.
        native(page, "(R,C,G)=>{G.feedObservation.phase='eat';}")
        page.mouse.up()
        until = time.monotonic() + 300
        while (o := observation())['ateAt'] is None and o['treatLive'] and o['eatUpdates'] < EAT_UPDATES and time.monotonic() < until:
            ticks(10)
        out['result'] = {k: o[k] for k in ('fullness', 'ateAt', 'mouth', 'eatTarget', 'interaction', 'goals', 'states', 'offerUpdates', 'eatUpdates', 'treatLive')}
        print(json.dumps({'stage': 'eaten', **out['result']}), flush=True)
        print(json.dumps({'stage': 'log', 'treat': o['treatToken'], 'area': o['area'], 'tokens': placed['tokens'], 'log': o['log']}), flush=True)

        # The treat followed the mouse while held: it moved from the box to the cat.
        first, last = taken['held']['rect'], offered['treatRects'][-1]
        out['followed'] = {'from': first, 'to': last, 'cursor': point}
        assert offered['heldUpdates'] > 10 and abs(centre(last)[0] - centre(first)[0]) + abs(centre(last)[1] - centre(first)[1]) > 40, out
        assert last[0] - 60 <= point[0] <= last[2] + 60 and last[1] - 60 <= point[1] <= last[3] + 60, out
        assert o['eatTarget'] and o['eatTarget']['phase'] == 'offer', out
        assert o['interaction'], out
        assert o['mouth'], out
        assert o['ateAt'], out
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
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'hand-feeding', help='folder for the cat built for the run')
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
