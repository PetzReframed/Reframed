"""More pets out than the Case's two slots (port addition, PETZ_MAX_PETS).

Production page, empty browser storage, PETZ_SKIP_PREGAME (the game starts in the Adoption
Center); the check makes its own pets there (Pick A Pet, Adopt Now, the naming dialogs).
Real pointer input except where noted. With --max 4 (default):
- round one adopts two pets: in the Family Room they hold Case slots 0 and 1 and a third,
  ready slot exists; round two adopts two more. The Family Room Case takes its slots from the
  Adoption Center's two-row vector (4de310/4e3e20): the new pets hold slots 0 and 1, and any
  earlier pet still out would take a free slot (observed: the earlier
  pets are no longer out after Adopt Now, so none is re-slotted here);
- the arrows beside the slot buttons page through the four slots and are disabled at the ends;
- one pet is put back (Pet +6c(1), as the Case drop does; native call) and taken out again
  through the ready slot reached with the arrows and Pick A Pet;
- the small Case keeps the arrows joined to the slot buttons (native-case-slots.js ARROW_GAP 0);
- Go To the Kitchen and back: every slot pet keeps its slot;
- Save pets, then a page reload: the same roster starts again.
--max 2 checks the original: no arrows, two slots, and after round two only the two new pets
hold slots.
Default worker runtime; --runtime main runs the same input on the main thread."""
from tests.petz.native_manual_save import save_petz
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, BUTTON, travel, SNAPSHOT
from tests.petz.built_pets import names

ROLES = ('adopted', 'secondAdopted', 'thirdAdopted', 'fourthAdopted')  # the pets adopted here (tests/petz/test-pets.js ADOPTION_NAMES)
# transform maps a point of the game's desktop to the page. A wide room's client area is wider than the desktop and
# shows it from the camera's offset (Shell +2bc/+2c0, 448 columns in a 1920-wide room), so the offset is part of it.
STATE = r"""R=>{const {world:w,heap:h,windows,manager}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),c=w.global66ab54,s=c?.execution,slots=w.nativeCaseSlots;
 const rect=o=>{const d=new DataView(h.bytes(c).buffer,h.bytes(c).byteOffset);return[0,4,8,12].map(k=>d.getInt32(o+k,true));};
 const id=p=>p?p.execution.field3694&65535:null,count=slots?slots.max:2,area=x=>{if(!x)return null;const t=x.field32a;return String.fromCharCode(...t.slice(0,t.indexOf(0)));};
 const roster=Array.from({length:w.global66aa04},(_,i)=>{const b=h.bytes(w.global66aa00,i*0x430,0x430);return new DataView(b.buffer,b.byteOffset).getUint16(0,true);});
 const pets=manager.actors.slice(0,manager.actorCount).filter(a=>a&&roster.includes(a.execution.field3694&65535)).map(a=>({id:a.execution.field3694&65535,state:a.execution.field3d04}));
 return{tick:sh.field368,area:area(w.global66a820),size:s?.field3c60,transform:{left:b.left+sh.field2bc*b.width/client.clientWidth,top:b.top+sh.field2c0*b.height/client.clientHeight,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  slots:s?Array.from({length:count},(_,k)=>id(slots?slots.target(s,k):k?s.field3da8.fieldc:s.field3d98.fieldc)):null,indices:s?Array.from({length:count},(_,k)=>slots?slots.index(s,k):k?s.field3dbc:s.field3db8):null,
  length:slots&&s?slots.length(s):2,page:slots&&s?slots.page(s):0,buttons:s?[rect(0x3c74),rect(0x3c84)]:null,size5:s?rect(0x3cc4):null,
  arrows:slots&&s?[-1,1].map(k=>{const r=slots.arrow(s,k);return{rect:[r.field0,r.field4,r.field8,r.fieldc],enabled:slots.enabled(s,k)};}):null,roster,pets};}"""
PUT_BACK = r"""async (R,C,G,id)=>{const {createNativeActorRemoval}=await import('/petz/native-actor-removal.js'),{world:w,manager}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(x=>x&&(x.execution.field3694&65535)===id);createNativeActorRemoval(w).invoke(a,a.execution.field0,0x6c,1);return true;}"""


def run(browser, origin, runtime, most, shots):
    NAMES = [names()[role] for role in ROLES]
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime, 'max': most}
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                st = page.evaluate(SNAPSHOT)
                if st['error'] or errors: raise RuntimeError(st['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        state = lambda: native(page, STATE)
        area = lambda: native(page, AREA)
        progress = lambda label, **data: print(json.dumps({'stage': label, 'runtime': runtime, **data}), flush=True)

        def click(rect):
            help_boxes()
            t = state()['transform']
            page.mouse.move(t['left'] + (rect[0] + rect[2]) / 2 * t['sx'], t['top'] + (rect[1] + rect[3]) / 2 * t['sy'])
            page.mouse.down(); wait(2); page.mouse.up(); wait(3)

        def shot(name):
            if not shots: return
            s = state(); t = s['transform']; b = s['buttons']
            left = min(b[0][0], b[1][0]) - 30; top = min(b[0][1], b[1][1]) - 40
            page.screenshot(path=str(Path(shots) / f'{runtime}-{most}-{name}.png'), clip={'x': t['left'] + left * t['sx'], 'y': t['top'] + top * t['sy'], 'width': 420 * t['sx'], 'height': 230 * t['sy']})

        # The Adoption Center (Sprite_Adpt 66aacc): its two slot buttons, Pick A Pet's first breed row, Adopt Now.
        def help_boxes():
            # A scene's first-visit help message (a message box, Shell +550) holds the input; answer it.
            while page.locator('[role=alertdialog] button').count():
                page.locator('[role=alertdialog] button').first.click(); page.wait_for_timeout(300)

        def adopt_press(index):
            help_boxes()
            point = native(page, BUTTON, ['global66aacc', 0x3c60 + index * 16])
            page.mouse.move(point['x'], point['y']); page.mouse.down(); wait(2); page.mouse.up()

        def adopt(names):
            for _ in names:
                free = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
                if free < 0: break  # a stray walked into the other slot on its own; it is adopted too
                # The first press can come while the Adoption Center still settles; press again then.
                for attempt in range(4):
                    adopt_press(free)
                    try:
                        poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=20); break
                    except AssertionError:
                        if attempt == 3: raise AssertionError({'area': area(), 'tick': tick(), 'button': native(page, BUTTON, ['global66aacc', 0x3c60 + free * 16])})
                        wait(20)
                page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
                page.locator('[data-native-submenu-panel] [data-command-id="3015"]').click()
                until = time.monotonic() + 120
                while native(page, "(R,C,G,i)=>R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]===null", free):
                    assert time.monotonic() < until, 'no pet arrived in slot ' + str(free)
                    page.wait_for_timeout(100)
            wait(40); adopt_press(2)
            named, until = [], time.monotonic() + 180
            while area() != 'Family Room':
                assert time.monotonic() < until, area()
                st = page.evaluate(SNAPSHOT)
                if st['error'] or errors: raise RuntimeError(st['error'] or '\n'.join(errors))
                dialog = page.locator('[role=dialog][data-native-dialog-id]')
                identity = dialog.last.get_attribute('data-native-dialog-id') if dialog.count() else None
                if identity == '163':
                    field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
                    field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(names[len(named)] if len(named) < len(names) else f'Extra{len(named)}')
                    page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                    page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                    page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
                    named.append(names[len(named)] if len(named) < len(names) else f'Extra{len(named)}')
                elif identity == '177':
                    # The Petz Care Alert (more than two adopted pets): Proceed.
                    page.locator('[role=dialog][data-native-dialog-id="177"] [data-native-control-id="1"]').click()
                elif identity not in (None, '164'):
                    raise AssertionError('Unexpected dialog ' + identity)
                page.wait_for_timeout(100)
            wait(30)
            return named

        def adoption_center():
            native(page, """async R=>{const {createNativeOberonInitialization}=await import('/petz/native-oberon-initialization.js'),w=R.owners.world;
                createNativeOberonInitialization(w).request(w.global66a810,Uint8Array.from([...'Adoption Center\\0'].map(c=>c.charCodeAt(0))));return true;}""")
            until = time.monotonic() + 120
            while area() != 'Adoption Center':
                assert time.monotonic() < until, area()
                page.wait_for_timeout(100)
            wait(20)

        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert area() == 'Adoption Center', area()
        assert len(adopt(NAMES[:2])) == 2
        s = state(); first = [x for x in s['slots'] if x]; out['roundOne'] = {k: s[k] for k in ('slots', 'length', 'roster', 'pets')}
        progress('round one', **out['roundOne'])
        assert len(first) == 2 and s['length'] == min(most, 3), s
        adoption_center()
        assert len(adopt(NAMES[2:])) == 2
        s = state(); out['roundTwo'] = {k: s[k] for k in ('slots', 'length', 'roster', 'pets')}; progress('round two', **out['roundTwo'])
        new = [x for x in s['roster'] if x not in first]
        if most == 2:
            # The original: no slot list and no arrows; the adopted pets take both slots.
            assert s['arrows'] is None and sorted(s['slots']) == sorted(new), s
            shot('original'); assert not errors, errors
            return out
        live = [p['id'] for p in s['pets']]
        assert sorted(s['slots'][:2]) == sorted(new) and [x for x in s['slots'][2:] if x] == [x for x in first if x in live], s
        # Page down to the end and back: one step per press, disabled at each end.
        pages = [s['page']]
        while s['arrows'][1]['enabled']:
            click(s['arrows'][1]['rect']); s = state(); pages.append(s['page']); shot(f'page-{s["page"]}')
        assert pages == list(range(s['length'] - 1)) and not s['arrows'][1]['enabled'] and s['arrows'][0]['enabled'], (pages, s)
        while s['arrows'][0]['enabled']:
            click(s['arrows'][0]['rect']); s = state(); pages.append(s['page'])
        assert s['page'] == 0 and not s['arrows'][0]['enabled'], s
        out['pages'] = pages
        # Put back the last slot pet, then take it out again through the ready slot at the end.
        occupied = [x for x in s['slots'] if x]; gone = occupied[-1]; native(page, PUT_BACK, gone); wait(6); s = state()
        out['putBack'] = {'pet': gone, 'slots': s['slots'], 'length': s['length']}
        assert gone not in s['slots'] and s['length'] == max(2, min(most, len([x for x in s['slots'] if x]) + 1)), out['putBack']
        empty = next(k for k in range(s['length']) if s['slots'][k] is None)
        while empty not in (s['page'], s['page'] + 1):
            click(s['arrows'][1]['rect']); s = state()
        click(s['buttons'][empty - s['page']])
        poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        page.locator(f'[data-native-popup="true"] [data-command-id="{gone}"]').click()
        until = time.monotonic() + 120
        while state()['slots'][empty] != gone:
            assert time.monotonic() < until, state()
            page.wait_for_timeout(100)
        wait(6); s = state(); out['takenOut'] = {'slot': empty, 'slots': s['slots'], 'length': s['length'], 'page': s['page']}; shot('taken-out')
        # The small Case (button 5, SetSize 0) keeps both slot buttons and the arrows joined to their right edges.
        click(s['size5']); wait(10); s = state(); out['small'] = {k: s[k] for k in ('size', 'buttons', 'arrows', 'page')}; shot('small')
        assert s['size'] == 0 and all(a['rect'][0] == b[2] and a['rect'][1] == b[1] and a['rect'][3] == b[3] for a, b in zip(s['arrows'], s['buttons'])), out['small']
        click(s['size5']); wait(10); assert state()['size'] == 1, state()
        # Go To the Kitchen and back: every slot pet still out keeps its place.
        before = state()['slots']
        kept = lambda st: [x for x in before if x and x in [p['id'] for p in st['pets']]]
        for name in ('Kitchen', 'Family Room'):
            moved = travel(page, poll, tick, 'global66ab54', 0x3ca4, name); moved.pop('rows'); moved.pop('groups')
            wait(20); s = state(); out[name] = {k: s[k] for k in ('area', 'slots', 'pets')}
            assert s['area'] == name and [x for x in s['slots'] if x] == kept(s) and len(kept(s)) >= len([x for x in before if x]) - 1, out[name]
            if name == 'Kitchen': shot('kitchen')
        # Save pets, then reload the page: the same roster starts again.
        roster = sorted(state()['roster'])
        save_petz(page)
        page.get_by_role('status').filter(has_text='saved').first.wait_for(timeout=120000)
        page.reload(); page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        s = state(); out['reloaded'] = {k: s[k] for k in ('area', 'slots', 'length', 'pets', 'roster')}
        assert sorted(s['roster']) == roster, out['reloaded']
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--max', type=int, default=4)
    parser.add_argument('--shots', default=None, help='folder for Case screenshots')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'maxPets': args.max})

    class Handler(base):
        def log_message(self, *a):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.max, args.shots)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
