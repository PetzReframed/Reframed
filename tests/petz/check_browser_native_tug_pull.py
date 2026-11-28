"""A tug-of-war with the player's hand on the production page, with real mouse input: the pulled pointer.

PETZ_SKIP_PREGAME starts in the Adoption Center. The check adopts its own Scottie through Pick A Pet and Adopt Now
(the original dialogs), drags the Case by its handle to the right, away from the Door at the left edge where pets come
in, lets the dog out of the Case, opens the Case inventory, takes the Tennis Ball out with a real press once the dog
has walked in, and releases it beside the dog. Synthetic: the dog's mouth pickup of the ball (+394 with its mouth
ball, as State 4 pickup does at 4fba..) is called where the game runs, because waiting for the dog to pick the ball up
is long.
The check then presses on the ball with the real mouse and holds it still. HandleUserTugging (51e910) enters State
59 against the hand, and each update TuggeeDraw (57d030) moves the pointer onto the ball (XCursor::SetCursorPosition
45f250: ClipCursor(NULL), SetCursorPos). A page cannot move the real pointer, so the game's view of it is pulled
(browser-application-input-platform.js) and the hand is drawn there (native-cursor-frame.js, browser-cursor-pull.js).
Required: no stop; the game's GetCursorPos on the ball while the real pointer stays still; the drawn hand at that
point and no cursor over the client; the drawn hand moving with the mouse before the game hears of the move; after
the release and a few mouse moves, the hand back under the real pointer with the CSS cursor restored.
--out DIR keeps a screenshot sequence: before the press, during the pull, after the release and after the moves.
A small ring that is not part of the game marks the real pointer in them. The page runs in its default worker
runtime; --runtime main pins the main-thread runtime."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker, wait_native
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, BUTTON
from tests.petz.check_browser_native_salon_towel import park_case, CASE
from tests.petz.built_pets import names

BREED = 'Scottie'  # the dog adopted here takes the name of the role 'adopted' (tests/petz/test-pets.js)
# The floor by the Door at the room's left edge, where a pet comes in (from about x -200 to 30 as it walks in) and
# where the Case stands at first.
DOOR = [-200, 380, 200, 718]
ACTORS = "const {world,manager}=R.owners,actors=manager.actors.slice(0,manager.actorCount).filter(Boolean),dog=actors.find(a=>(a.execution.field3694&65535)===id&&!(a.execution.field39a8&0x200)),ball=actors.find(a=>a.execution.field0?.module?.container==='Toyz/Tennis Ball.toy');"
# Page point of a native client point.
POINT = """(R,C,G,[x,y])=>{const {world,windows}=R.owners,client=windows.clientElement(world.getShlGlobals().field540),r=client.getBoundingClientRect();
 return{x:r.left+x*r.width/client.clientWidth,y:r.top+y*r.height/client.clientHeight};}"""
# What the game sees: the dog, the ball, the hand, the game's view of the pointer and its Shell input fields.
STATE = """(R,C,G,id)=>{""" + ACTORS + """const sh=world.getShlGlobals(),view={},centre=a=>a?[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1]:null;
 return{state:dog?dog.stateMachine.field4:null,dog:dog?[dog.execution.field140,dog.execution.field144,dog.execution.field148,dog.execution.field14c]:null,held:!!dog&&!!ball&&dog.execution.field32fc===ball,hand:!!ball&&world.global66a088.fieldc===ball,
  ball:centre(ball),view:world.getCursorPos(view)?[view.x,view.y]:null,input:[sh.field2f8,sh.field2fc],warps:G.tugWarps??0,frame:world.global663238.field120,tick:sh.field368};}"""
COUNT_WARPS = """(R,C,G)=>{const w=R.owners.world,set=w.setCursorPos;if(G.tugWarps===undefined){G.tugWarps=0;w.setCursorPos=(...a)=>{G.tugWarps++;return set.apply(w,a);};}return true;}"""
PICKUP = """async(R,C,G,id)=>{const {createNativePetPickupAttachment}=await import('/petz/native-pet-pickup-attachment.js');""" + ACTORS + """
 if(!dog||!ball)return{dog:!!dog,ball:!!ball};const s=dog.execution;createNativePetPickupAttachment(world).invoke(dog,s.field0,0x394,ball,s.field3cb0,0,-1,0,1,0);return{held:s.field32fc===ball};}"""
# The page side: the drawn hand, the main client's cursor, and a ring at the real pointer (only for the screenshots).
DRAWN = """(real)=>{const i=document.querySelector('img[data-cursor-pull]'),c=document.querySelector('[data-native-window-class] > [role=menubar] + div'),r=i?.getBoundingClientRect(),w=i?.parentElement,b=w?.getBoundingClientRect();
 return{drawn:!!i&&!i.hidden,left:r?r.left:null,top:r?r.top:null,dx:i?Number(i.dataset.dx):null,dy:i?Number(i.dataset.dy):null,cursor:c?getComputedStyle(c).cursor:null,
  real:real&&b?[Math.trunc((real[0]-b.left)*w.clientWidth/b.width),Math.trunc((real[1]-b.top)*w.clientHeight/b.height)]:null};}"""
RING = """([x,y])=>{let m=document.getElementById('tug-check-pointer');if(!m){m=document.createElement('div');m.id='tug-check-pointer';Object.assign(m.style,{position:'fixed',width:'10px',height:'10px',margin:'-6px 0 0 -6px',border:'2px solid #e00',borderRadius:'50%',pointerEvents:'none',zIndex:'2147483647'});document.body.append(m);}m.style.left=x+'px';m.style.top=y+'px';}"""


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        shots = []
        def shot(name, centre=None, again=False):
            if not out: return
            if again and shots and shots[-1].endswith(f'-{name}.png'): shots.pop()  # a retaken shot replaces the last one
            path = out / f'{len(shots):02d}-{name}.png'
            clip = None
            if centre:
                x, y = max(0, centre[0] - 220), max(0, centre[1] - 170)
                clip = {'x': x, 'y': y, 'width': min(440, 1200 - x), 'height': min(340, 900 - y)}
            page.screenshot(path=str(path), clip=clip); shots.append(path.name)

        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert native(page, AREA) == 'Adoption Center'
        result = {'runtime': 'worker' if application_worker(page) else 'main'}
        # Pick A Pet on a free slot: the breed from the original breed menu.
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
        dog_id = native(page, "R=>{const c=R.owners.world.global66ab54.execution,p=c.field3d98.fieldc??c.field3da8.fieldc;return p?p.execution.field3694&65535:null;}")
        assert dog_id, 'the adopted dog is in a Case slot'
        # The Case is first parked on the right, away from the Door, with a real drag of its handle: a dog that comes in
        # by the Door is not behind it.
        def move(x, y, steps=8):
            p = native(page, POINT, [x, y]); page.mouse.move(p['x'], p['y'], steps=steps); ticks(2)
        park_case(page, move, ticks, lambda: {'rect': DOOR}, lambda stage, **values: result.update(values))
        # The Case eases toward where it was let go; its buttons are pressed once it is at rest.
        for _ in range(60):
            before = native(page, CASE)['rect']; ticks(3)
            if native(page, CASE)['rect'] == before: break
        admit_native_case_pet_out(page, poll, dog_id)
        # The Case inventory (Case button 5 opens it), then the Tennis Ball's row with a real press.
        case = "R=>{const {world,heap}=R.owners,s=world.global66ab54.execution,text=b=>String.fromCharCode(...b.slice(0,b.indexOf(0)));return{size:s.field3c60,rows:Array.from({length:s.field3dcc},(_,i)=>text(heap.bytes(s.field3dc8,i*0x430+0x202,260))),first:Math.imul(s.field3dfc,s.field3de4),visible:s.field3e10};}"
        rows = native(page, case)
        if rows['size'] != 1:
            point = native(page, BUTTON, ['global66ab54', 0x3cc4])
            page.mouse.move(point['x'], point['y']); page.mouse.down(); ticks(2); page.mouse.up(); ticks(10); rows = native(page, case)
        index = rows['rows'].index('\\Resource\\Toyz\\Tennis Ball.toy') - rows['first']
        assert 0 <= index < rows['visible'], rows
        cell = native(page, "(R,C,G,i)=>{const {world,heap}=R.owners,s=world.global66ab54.execution,b=heap.bytes(s.field3e0c,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];}", index)
        # Beside the dog, off the open Case (a toy released over it goes back in) and inside the room. The dog comes in
        # by the Door at the left edge, partly or wholly outside the view: the spot is chosen once it has walked in.
        room = native(page, "R=>{const {world,windows}=R.owners,c=world.global66ab54.execution,client=windows.clientElement(world.getShlGlobals().field540);return{case:[c.field140,c.field144,c.field148,c.field14c],width:client.clientWidth,height:client.clientHeight};}")
        c = room['case']
        for _ in range(120):
            dog = native(page, STATE, dog_id)['dog']; middle = (dog[1] + dog[3]) // 2
            spots = [(dog[2] + 40, middle), (dog[0] - 40, middle), ((dog[0] + dog[2]) // 2, dog[1] - 40), ((dog[0] + dog[2]) // 2, dog[3] + 30)]
            spot = next(((x, y) for x, y in spots if 40 <= x < room['width'] - 40 and 40 <= y < room['height'] - 40 and not (c[0] - 20 <= x < c[2] + 20 and c[1] - 20 <= y < c[3] + 20)), None)
            if spot: break
            ticks(5)
        assert spot, (dog, room)
        point = native(page, POINT, cell)
        page.mouse.move(point['x'], point['y']); page.mouse.down(); ticks(3)
        state = native(page, STATE, dog_id)
        assert state['hand'], ('the press takes the Tennis Ball out of the Case', state)
        drop = native(page, POINT, list(spot))
        page.mouse.move(drop['x'], drop['y'], steps=10); ticks(3); page.mouse.up(); ticks(5)
        state = native(page, STATE, dog_id); result['room'] = {**room, 'dog': dog, 'drop': spot}
        assert state['ball'] and not state['hand'], ('the ball lies in the room', state, result['room'])
        native(page, COUNT_WARPS)
        # Press on the ball in the dog's mouth and hold it still.
        c = room['case']; under = lambda p: c[0] - 20 <= p[0] < c[2] + 20 and c[1] - 20 <= p[1] < c[3] + 20
        outside = lambda p: not (20 <= p[0] < room['width'] - 20 and 20 <= p[1] < room['height'] - 20)
        for attempt in range(30):
            picked = native(page, PICKUP, dog_id); ticks(1)
            state = native(page, STATE, dog_id)
            # The ball is pressed where the player can see it: not behind the Case, not outside the view.
            if not state['held'] or under(state['ball']) or outside(state['ball']):
                ticks(10); continue
            real = native(page, POINT, state['ball']); page.mouse.move(real['x'], real['y']); page.evaluate(RING, [real['x'], real['y']])
            shot('before-press', (real['x'], real['y']), again=True)
            page.mouse.down(); ticks(2)
            state = native(page, STATE, dog_id)
            if state['state'] == 59: break
            page.mouse.up(); ticks(3)
            if state['hand']: page.mouse.move(drop['x'], drop['y'], steps=4); ticks(2)
        assert state['state'] == 59, ('the press starts a tug-of-war against the hand', picked, state)
        pulls = []
        for i in range(10):
            ticks(1); state = native(page, STATE, dog_id); drawn = page.evaluate(DRAWN, [real['x'], real['y']]); again = native(page, STATE, dog_id)
            if state['state'] != 59: break
            state['steady'] = again['view'] == state['view'] and again['frame'] == state['frame']
            ball_page = native(page, POINT, state['ball'])
            pulls.append({'state': state, 'drawn': drawn, 'ballPage': ball_page})
            if i in (1, 4, 7): shot(f'pull-{i}', (real['x'], real['y']))
        assert pulls and pulls[0]['state']['warps'] > 0, pulls
        pulled = [p for p in pulls if p['drawn']['drawn']]
        assert pulled, ('the hand is drawn while the pointer is pulled', pulls)
        # The game's view is off the real pointer, and the drawn hand's corner is that view less the hotspot of the
        # cursor frame the game applied (the hand's frames change during a tug; /api/ui/cursor has their hotspots).
        hotspots = page.evaluate("async()=>{const m=await (await fetch('/api/ui/cursor')).json();return Object.fromEntries(m.frames.map(f=>[f.frame,[f.hotspotX,f.hotspotY]]));}")
        checked = []
        for p in pulled:
            assert p['drawn']['cursor'] == 'none', p
            view, at = p['state']['view'], p['drawn']['real']
            assert view != at, p
            if p['state']['steady']:
                corner = [view[0] - at[0] - p['drawn']['dx'], view[1] - at[1] - p['drawn']['dy']]
                assert corner == hotspots[str(p['state']['frame'])], (corner, p)
                checked.append(p['state']['frame'])
        assert checked, pulled
        # The drawn hand moves with the mouse before the game hears of the move (no added latency).
        before = page.evaluate(DRAWN, None); page.mouse.move(real['x'] + 6, real['y'] + 4); after = page.evaluate(DRAWN, None)
        follow = {'before': before, 'after': after}
        if before['drawn'] and after['drawn'] and (before['dx'], before['dy']) == (after['dx'], after['dy']):
            assert abs(after['left'] - before['left'] - 6) <= 1 and abs(after['top'] - before['top'] - 4) <= 1, follow
        page.mouse.move(real['x'], real['y'])
        # Let go: the tug ends, the hand stays where it was put, then the mouse moves and the hand rejoins the pointer.
        page.mouse.up(); ticks(6); released = {'state': native(page, STATE, dog_id), 'drawn': page.evaluate(DRAWN, [real['x'], real['y']])}
        shot('released', (real['x'], real['y']))
        assert released['state']['state'] != 59 and released['drawn']['drawn'], ('the tug ends and the hand stays where it was put until the mouse moves', released)
        moves = 0; x = real['x']
        while page.evaluate(DRAWN, None)['drawn'] and moves < 40:
            x += 8; moves += 1; page.mouse.move(x, real['y']); page.evaluate(RING, [x, real['y']]); page.wait_for_timeout(30)
        ticks(2); rejoined = {'state': native(page, STATE, dog_id), 'drawn': page.evaluate(DRAWN, [x, real['y']]), 'moves': moves}
        shot('rejoined', (x, real['y']))
        assert not rejoined['drawn']['drawn'] and rejoined['drawn']['cursor'].startswith('url(') and rejoined['state']['view'] == rejoined['drawn']['real'], rejoined
        page.wait_for_timeout(500)
        state = page.evaluate(SNAPSHOT)
        assert not state['error'] and not errors, (state, errors)
        result.update({'dog': dog_id, 'realPointer': [real['x'], real['y']], 'framesChecked': checked, 'pulls': [{'tick': p['state']['tick'], 'view': p['state']['view'], 'input': p['state']['input'], 'ball': p['state']['ball'], 'warps': p['state']['warps'], 'frame': p['state']['frame'], 'drawn': p['drawn']} for p in pulls],
                       'follow': follow, 'released': released, 'rejoined': rejoined, 'screenshots': shots})
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    if args.out: args.out.mkdir(parents=True, exist_ok=False)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out)
                if args.out: (args.out / 'result.json').write_text(json.dumps(result, indent=1))
                print(json.dumps(result), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
