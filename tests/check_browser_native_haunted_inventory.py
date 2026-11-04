"""Published Haunted Mansion inventory, real travel, abrupt reload and clean Close.

Fresh empty-roster profiles; no actor creation, clock or RNG overrides. Clock
parts are registered Area members, while their owning clock is neither.
"""
import argparse
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native, application_worker
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel

ROOT = Path(__file__).parents[1]
STATE = r"""async(R,C,G,capture)=>{
 const{nativeKitchenPropKind}=await import('/native-kitchen-prop-tables.js');
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,sh=w.getShlGlobals(),actors=m.actors.slice(0,m.actorCount),tok=x=>x?h.token(x):0;
 const view=p=>{if(!p)return null;const s=p.execution;return{token:tok(p),kind:nativeKitchenPropKind(s.field0),module:s.field0?.module?.container??null,rva:s.field0?.rva??null,id:s.field3694&65535,registered:actors.includes(p),inArea:s.field3b64===a,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c]};};
 const clock=a.fieldc6c,parts=clock?[clock.execution.field3c60,clock.execution.field3c64,clock.execution.field3c68,clock.execution.field3c6c]:[],fixtures=[clock,...parts,a.fieldc74,a.fieldc70,a.field21c].filter(Boolean);
 if(capture)G.hauntedInventoryOwners=fixtures;
 const props=actors.filter(p=>p&&p.execution.field0?.module?.container==='Area/Haunted Mansion.env').map(view);
 const toys=actors.filter(p=>p&&p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(view);
 const nested=actors.filter(p=>p&&['Toyz/Haunted Box.toy','Toyz/Spider Snacks Box.toy'].includes(p.execution.field0?.module?.container)).map(view);
 return{tick:sh.field368,mode:sh.field278,roster:w.global66aa04,clockEnabled:!!a.flagc7d,gameEnabled:!!a.flag9d8,clock:view(clock),parts:parts.map(view),eyes:view(a.fieldc74),bat:view(a.fieldc70),bonez:view(a.field21c),props,toys,nested,hourly:view(a.fieldc78)};
}"""
RETIRED = r"""(R,C,G)=>G.hauntedInventoryOwners.map(p=>{try{R.owners.heap.bytes(p);return false;}catch(e){if(!/has not been freed/.test(e.message))throw e;return true;}})"""
REGISTRY = r"""R=>{const{heap:h,manager:m}=R.owners;return m.actors.slice(0,m.actorCount).filter(Boolean).map(p=>{const s=p.execution,b=s.field3696;return{token:h.token(p),id:s.field3694&65535,module:s.field0?.module?.container??null,name:b?String.fromCharCode(...b.subarray(0,b.indexOf(0))):null};}).filter(p=>p.id>=100&&p.id<140);}"""


def check_inventory(s, observed_hourly):
    assert s['roster'] == 0, s
    assert s['clockEnabled'] and s['gameEnabled'], s
    assert s['clock']['kind'] == 'hmclock' and not s['clock']['registered'] and not s['clock']['inArea'], s
    assert not s['clock']['film'] and s['clock']['rva'] == 0x6d14, s
    assert [p['kind'] for p in s['parts']] == ['hmminute', 'hmhour', 'hmpendulum', 'hmdrawer'], s
    for p in [*s['parts'], s['eyes'], s['bonez']]:
        assert p['registered'] and p['inArea'] and p['film'], p
        assert p['id'] >= 4000 and p['rect'][2] > p['rect'][0] and p['rect'][3] > p['rect'][1], p
    assert s['eyes']['kind'] == 'hmeyes' and s['bonez']['kind'] == 'hmbonez', s
    assert s['bat']['kind'] == 'hmbat' and s['bat']['registered'] and s['bat']['film'], s
    # Native Bat starts registered only; Start hosts it until the Area exits.
    expected = ['hmminute', 'hmhour', 'hmpendulum', 'hmdrawer', 'hmeyes', 'hmbat', 'hmbonez']
    assert sorted(p['kind'] for p in s['props']) == sorted(expected), s
    tables = dict(hmminute=0x69d0, hmhour=0x668c, hmpendulum=0x6348, hmdrawer=0x6004,
                  hmeyes=0x5600, hmbat=0x5974, hmbonez=0x5cb8)
    assert all(p['rva'] == tables[p['kind']] for p in s['props']), s
    assert len({p['token'] for p in s['props']}) == 7, s
    required = ['Toyz/Haunted Box.toy']
    if s['mode'] in (0, 2):
        required += ['Toyz/Scarecrow Ragdoll.toy', 'Toyz/Spider Snacks Box.toy']
    if s['mode'] in (1, 2):
        required += ['Toyz/Paw Night Light.toy']
    assert s['mode'] in (0, 1, 2), s
    if s['hourly']:
        observed_hourly.add((s['hourly']['module'], s['hourly']['id']))
    # At minute1 a moved gift stays hosted even though the hourly slot clears.
    # Preserve only actually observed gift identities, including across reload.
    ordinary = [p for p in s['toys'] if (p['module'], p['id']) not in observed_hourly]
    assert sorted(p['module'] for p in ordinary) == sorted(required), s
    assert all(p['registered'] and p['film'] for p in s['toys']), s
    return sorted((p['module'], p['id'], p['rect']) for p in ordinary)


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}')
            if r.status >= 400 and r.url.split('?')[0].endswith('.js') else None)
    page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
    result = {'runtime': runtime, 'scope': 'empty-roster published inventory and lifecycle'}
    observed_hourly = set()
    inventory = lambda s: check_inventory(s, observed_hourly)
    try:
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                snap = page.evaluate(SNAPSHOT)
                if snap['error'] or errors:
                    raise RuntimeError(snap['error'] or errors)
                alert = page.locator('dialog[role=alertdialog][open]')
                if alert.count():
                    alert.first.get_by_role('button').first.click()
                    continue
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out: ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)

        def go(destination):
            current = native(page, AREA)
            print(json.dumps({'stage': 'haunted-travel', 'runtime': runtime, 'from': current, 'to': destination, 'tick': tick()}), flush=True)
            travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54',
                   0x3c90 if current == 'Adoption Center' else 0x3ca4, destination)
            wait(25)

        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main') == runtime
        go('Haunted Mansion')
        first = native(page, STATE, True)
        inventory(first)
        result['first'] = first
        print(json.dumps({'stage': 'haunted-first', **result}), flush=True)
        go('Family Room')
        retired = native(page, RETIRED)
        assert len(retired) == 8 and all(retired), retired
        result['retiredOnExit'] = retired
        go('Haunted Mansion')
        again = native(page, STATE)
        restored_rows = inventory(again)
        assert [(m, i) for m, i, _ in restored_rows] == [(m, i) for m, i, _ in inventory(first)], result
        result['reentry'] = again
        print(json.dumps({'stage': 'haunted-reentry', 'runtime': runtime, 'state': again}), flush=True)
        # Allow ordinary toy physics and the public periodic world checkpoint to settle.
        previous = None
        stable = 0
        for _ in range(30):
            wait(10)
            before = native(page, STATE)
            rows = inventory(before)
            stable = stable + 1 if rows == previous else 0
            if stable >= 3:
                break
            previous = rows
        assert stable >= 3, {'unsettled': before}
        def checkpoint(stage):
            stored = page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
            assert stored, 'No committed world checkpoint'
            (ROOT / f'local/haunted-inventory-{runtime}-{stage}-checkpoint.json').write_text(stored)
        checkpoint('before-refresh')
        print(json.dumps({'stage': 'haunted-before-refresh', 'runtime': runtime, 'state': before}), flush=True)
        page.screenshot(path=str(ROOT / f'local/haunted-inventory-{runtime}-before-refresh.png'))
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        poll("()=>entryModule.applicationSession.snapshot().phase==='playing'")
        wait(25)
        result['startupAreaAfterRefresh'] = native(page, AREA)
        result['registryBeforeRestoredEntry'] = native(page, REGISTRY)
        print(json.dumps({'stage': 'haunted-restored-startup-registry', 'runtime': runtime,
                          'area': result['startupAreaAfterRefresh'], 'actors': result['registryBeforeRestoredEntry']}), flush=True)
        # Empty-roster startup can enter Adoption Center; restore the room by
        # the public Go To menu before inspecting its committed Host rows.
        if result['startupAreaAfterRefresh'] != 'Haunted Mansion':
            go('Haunted Mansion')
        after = native(page, STATE)
        checkpoint('after-refresh')
        print(json.dumps({'stage': 'haunted-after-refresh', 'runtime': runtime, 'state': after}), flush=True)
        assert inventory(after) == inventory(before), {'before': before, 'after': after}
        result['restored'] = after
        print(json.dumps({'stage': 'haunted-restored', 'runtime': runtime, 'state': after}), flush=True)
        page.get_by_role('button', name='Close game', exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'")
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()) and all(v == 0 for v in closed['watchers'].values()), closed
        assert closed['stack'] == {'frames': 0, 'bytes': 0}, closed
        assert closed['audio'] == {'interfaces': 0, 'comInitializations': 0} and closed['mixers'] == 0, closed
        assert closed['graphics']['ownedBitmaps'] == closed['graphics']['ownedBytes'] == 0, closed
        assert closed['windows'] == {'classes': 0, 'windows': 0}, closed
        assert all(closed['messages'][k] == 0 for k in ('windows', 'timers', 'queued')), closed
        assert not closed['messages']['faulted'] and not closed['messages']['scheduled'], closed
        assert closed['display']['windows'] == closed['display']['leases'] == 0 and closed['input']['disposed'], closed
        result['closed'] = closed
        print(json.dumps({'stage': 'haunted-inventory-accepted', **result}), flush=True)
        return result
    except Exception:
        try:
            area = native(page, AREA)
            print(json.dumps({'stage': 'haunted-inventory-failure', 'runtime': runtime, 'snapshot': page.evaluate(SNAPSHOT), 'area': area, 'state': native(page, STATE) if area == 'Haunted Mansion' else None}), flush=True)
            page.screenshot(path=str(ROOT / f'local/haunted-inventory-{runtime}-failure.png'))
        except Exception as e:
            print('Diagnostic failure: ' + str(e), flush=True)
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
