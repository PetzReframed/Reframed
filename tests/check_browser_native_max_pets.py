"""More pets out than the Case's two slots (port addition, PETZ_MAX_PETS).

Production page, isolated storage, the owner's five saved test pets imported (three cats,
two dogs) and the deployment value --max (default 4). Real pointer input only:
- the Case's two slot buttons and Pick A Pet take out the first two pets; the down arrow
  beside the slot buttons then shows the ready third slot, and so on until the maximum;
  the arrows are disabled at the ends and the list is always pets + 1 slots (at most max);
- Go To the Kitchen and back with every pet: each keeps its slot;
- a middle slot pet put back into the Case (Pet +6c(1), as the Case drop does) closes the gap;
- Save pets, then a page reload: the game starts again with the same roster.
Default worker runtime; --runtime main runs the same input on the main thread.
--max 2 checks that no arrows are drawn and only two slots exist (the original)."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native
from tests.check_browser_native_goto import AREA, travel, SNAPSHOT
from tests.fixture_pets import FIXTURE_PETS

PETS = ['Pouncer', 'Jeep', 'Jester', 'Chip', 'Lass']
STATE = r"""R=>{const {world:w,heap:h,windows,manager}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),c=w.global66ab54,s=c?.execution,slots=w.nativeCaseSlots;
 const rect=o=>{const d=new DataView(h.bytes(c).buffer,h.bytes(c).byteOffset);return[0,4,8,12].map(k=>d.getInt32(o+k,true));};
 const id=p=>p?p.execution.field3694&65535:null,count=slots?slots.max:2,area=x=>{if(!x)return null;const t=x.field32a;return String.fromCharCode(...t.slice(0,t.indexOf(0)));};
 const pets=manager.actors.slice(0,manager.actorCount).filter(a=>{if(!a||(a.execution.field3694&65535)<3000||(a.execution.field3694&65535)>3999)return false;try{return !!a.execution.field4b64;}catch{return false;}}).map(a=>({id:a.execution.field3694&65535,state:a.execution.field3d04}));
 return{tick:sh.field368,mode:sh.field278,area:area(w.global66a820),size:s?.field3c60,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  slots:s?Array.from({length:count},(_,k)=>id(slots?slots.target(s,k):k?s.field3da8.fieldc:s.field3d98.fieldc)):null,indices:s?Array.from({length:count},(_,k)=>slots?slots.index(s,k):k?s.field3dbc:s.field3db8):null,
  length:slots&&s?slots.length(s):2,page:slots&&s?slots.page(s):0,buttons:s?[rect(0x3c74),rect(0x3c84)]:null,
  arrows:slots&&s?[-1,1].map(k=>{const r=slots.arrow(s,k);return{rect:[r.field0,r.field4,r.field8,r.fieldc],enabled:slots.enabled(s,k)};}):null,
  roster:Array.from({length:w.global66aa04},(_,i)=>{const b=h.bytes(w.global66aa00,i*0x430,0x430);return new DataView(b.buffer,b.byteOffset).getUint16(0,true);}),pets};}"""
PUT_BACK = r"""async (R,C,G,id)=>{const {createNativeActorRemoval}=await import('/native-actor-removal.js'),{world:w,manager}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(x=>x&&(x.execution.field3694&65535)===id);createNativeActorRemoval(w).invoke(a,a.execution.field0,0x6c,1);return true;}"""


def run(browser, origin, runtime, most, shots):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime, 'max': most}
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        certificates = []

        def answer():
            ok = page.locator('[role=dialog][data-native-dialog-id="235"] [data-native-control-id="1"]')
            if ok.count():
                certificates.append(page.evaluate(SNAPSHOT)['tick']); ok.click(); page.wait_for_timeout(200)

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                st = page.evaluate(SNAPSHOT)
                if st['error'] or errors: raise RuntimeError(st['error'] or '\n'.join(errors))
                answer()
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        state = lambda: native(page, STATE)
        progress = lambda label, **data: print(json.dumps({'stage': label, 'runtime': runtime, **data}), flush=True)

        def launch():
            page.get_by_role('button', name='Run', exact=True).click()
            intro, until = [], time.monotonic() + 300
            while time.monotonic() < until:
                st = page.evaluate(SNAPSHOT)
                if st['error'] or errors: raise RuntimeError(st['error'] or '\n'.join(errors))
                if st['phase'] == 'playing' and st['tick'] >= 20: return
                answer()
                dialog = page.locator('[role=dialog]')
                if dialog.count():
                    identity = dialog.last.get_attribute('data-native-dialog-id')
                    if identity is not None and identity not in intro and identity != '235':
                        intro.append(identity)
                        for control in ('10001', '10002'):
                            button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                            if button.count() and button.is_enabled(): button.click(); break
                page.wait_for_timeout(100)
            raise AssertionError('startup timeout')

        def click(rect):
            t = state()['transform']
            page.mouse.move(t['left'] + (rect[0] + rect[2]) / 2 * t['sx'], t['top'] + (rect[1] + rect[3]) / 2 * t['sy'])
            page.mouse.down(); wait(2); page.mouse.up(); wait(3)

        def take_out(position, pet):
            click(state()['buttons'][position])
            poll("()=>document.querySelector('[data-native-popup=true]')!==null")
            row = page.locator(f'[data-native-popup="true"] [data-command-id="{pet}"]')
            assert row.is_enabled(), page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[e.dataset.commandId,e.disabled])")
            row.click()
            until = time.monotonic() + 120
            while pet not in [p['id'] for p in state()['pets']]:
                if time.monotonic() > until: raise AssertionError({'pet': pet, 'state': state()})
                answer(); page.wait_for_timeout(100)
            wait(4)

        def shot(name):
            if not shots: return
            s = state(); t = s['transform']; b = s['buttons']
            left = min(b[0][0], b[1][0]) - 30; top = min(b[0][1], b[1][1]) - 40
            page.screenshot(path=str(Path(shots) / f'{runtime}-{name}.png'), clip={'x': t['left'] + left * t['sx'], 'y': t['top'] + top * t['sy'], 'width': 420 * t['sx'], 'height': 230 * t['sy']})

        for name in PETS:
            page.locator('input[type=file]').set_input_files(str(FIXTURE_PETS / f'{name}.pet'))
            page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=60000)
        launch()
        s = state(); out['start'] = {k: s[k] for k in ('area', 'mode', 'slots', 'roster', 'pets')}; progress('start', **out['start'])
        if s['area'] != 'Family Room':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room'); wait(20)
        # Startup may bring a saved pet out on its own; the check fills every remaining slot.
        if most == 2:
            s = state()
            assert s['arrows'] is None and len(s['slots']) == 2, s
            for k in range(2):
                if s['slots'][k] is None:
                    pet = next(p for p in s['roster'] if p not in s['slots'] and p not in [x['id'] for x in s['pets']])
                    take_out(k, pet); s = state()
            out['full'] = {k: s[k] for k in ('slots', 'pets')}; shot('original-two')
            assert None not in s['slots'], s
            return out
        roster_ids = list(state()['roster'])
        steps = []
        while True:
            s = state()
            if None not in s['slots'][:s['length']] and s['length'] == most: break
            empty = next(k for k in range(s['length']) if s['slots'][k] is None)
            while empty not in (s['page'], s['page'] + 1):
                step = 1 if empty > s['page'] + 1 else -1
                arrow = s['arrows'][0 if step < 0 else 1]
                assert arrow['enabled'], s
                click(arrow['rect']); s2 = state(); steps.append(['arrow', step, s['page'], s2['page']])
                assert s2['page'] == s['page'] + step, (s, s2); s = s2
            out_ids = [x['id'] for x in s['pets']] + [x for x in s['slots'] if x]
            pet = next(p for p in roster_ids if p not in out_ids)
            take_out(empty - s['page'], pet); s2 = state(); steps.append(['pet', pet, empty, s2['slots'], s2['length']])
            occupied = sum(1 for x in s2['slots'] if x)
            assert s2['length'] == max(2, min(most, occupied + 1)), s2
            assert s2['slots'][empty] == pet, s2
            progress('taken out', pet=pet, slots=s2['slots'], length=s2['length'], page=s2['page'])
            shot(f'out-{occupied}')
        s = state(); out['steps'] = steps; out['full'] = {k: s[k] for k in ('slots', 'indices', 'length', 'page', 'arrows', 'pets')}
        assert s['arrows'][1]['enabled'] is False and s['length'] == most, s
        # Every slot pet is a live pet in the scene, each once; indices are their roster rows.
        assert sorted(x for x in s['slots'] if x) == sorted(set(x for x in s['slots'] if x)), s
        assert all(s['roster'][s['indices'][k]] == s['slots'][k] for k in range(most)), s
        # The small Case (button 5, SetSize 0) keeps both slot buttons and the arrows beside them.
        size_button = native(page, "R=>{const {world:w,heap:h}=R.owners,c=w.global66ab54,d=new DataView(h.bytes(c).buffer,h.bytes(c).byteOffset);return[0,4,8,12].map(k=>d.getInt32(0x3cc4+k,true));}")
        click(size_button); wait(10); s = state(); out['small'] = {k: s[k] for k in ('size', 'buttons', 'arrows', 'page')}; shot('small')
        assert s['size'] == 0 and s['arrows'][0]['rect'][2] > s['buttons'][0][2], out['small']
        size_button = native(page, "R=>{const {world:w,heap:h}=R.owners,c=w.global66ab54,d=new DataView(h.bytes(c).buffer,h.bytes(c).byteOffset);return[0,4,8,12].map(k=>d.getInt32(0x3cc4+k,true));}")
        click(size_button); wait(10); assert state()['size'] == 1, state()
        # Go To the Kitchen with them and back.
        before = s['slots']
        out['toKitchen'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Kitchen'); out['toKitchen'].pop('rows'); out['toKitchen'].pop('groups')
        wait(20); s = state(); out['kitchen'] = {k: s[k] for k in ('area', 'slots', 'pets')}; shot('kitchen')
        # Every slot pet still out keeps its place in the list (a cat walking out through the Door
        # on its own, State 13..16, closes its gap like a pet put back).
        kept = lambda st: [x for x in before if x in [p['id'] for p in st['pets']]]
        assert s['area'] == 'Kitchen' and [x for x in s['slots'] if x] == kept(s) and len(kept(s)) >= len(before) - 1, out['kitchen']
        out['toFamilyRoom'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room'); out['toFamilyRoom'].pop('rows'); out['toFamilyRoom'].pop('groups')
        wait(20); s = state(); out['back'] = {k: s[k] for k in ('area', 'slots', 'pets')}
        assert [x for x in s['slots'] if x] == kept(s), out['back']
        before = s['slots']
        # Put back the second slot's pet: the gap closes and one ready slot remains.
        gone = [x for x in before if x][1]; native(page, PUT_BACK, gone); wait(6); s = state()
        out['putBack'] = {'pet': gone, 'slots': s['slots'], 'length': s['length'], 'page': s['page']}
        # A cat may also have walked out through the Door on its own (State 13..16) meanwhile.
        live = [x['id'] for x in s['pets']]; expected = [x for x in before if x != gone and x in live]
        assert [x for x in s['slots'] if x] == expected and s['length'] == max(2, min(most, len(expected) + 1)), out['putBack']
        shot('put-back')
        # Save pets, then reload the page: the same roster starts again.
        page.get_by_role('button', name='Save pets', exact=True).click()
        page.get_by_role('status').filter(has_text='saved').first.wait_for(timeout=120000)
        roster = sorted(s['roster'])
        page.reload(); page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        launch(); wait(10); s = state()
        out['reloaded'] = {k: s[k] for k in ('area', 'slots', 'length', 'pets', 'roster')}
        assert sorted(s['roster']) == roster, out['reloaded']
        out['certificates'] = certificates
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
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False, 'maxPets': args.max})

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
