"""Published Haunted Mansion inventory, real travel, abrupt reload and clean Close.

Fresh empty-roster profiles; no actor creation, clock or RNG overrides. Clock
parts are registered Area members, while their owning clock is neither.
"""
import argparse
import hashlib
import json
import struct
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_hand_feeding import POINT
from tests.petz.native_checkpoint_options import checkpoint_option

ROOT = Path(__file__).parents[2]
STATE = r"""async(R,C,G,capture)=>{
 const{nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,sh=w.getShlGlobals(),actors=m.actors.slice(0,m.actorCount),tok=x=>x?h.token(x):0;
 const view=p=>{if(!p)return null;const s=p.execution,parent=actors.find(x=>x&&x.execution.field3430===s.field3b64);return{token:tok(p),kind:nativeKitchenPropKind(s.field0),module:s.field0?.module?.container??null,rva:s.field0?.rva??null,id:s.field3694&65535,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),registered:actors.includes(p),inArea:s.field3b64===a,parentId:parent?parent.execution.field3694&65535:null,held:s.field3c38===w.global66a338,film:!!s.field3c24,rect:[s.field140,s.field144,s.field148,s.field14c]};};
 const clock=a.fieldc6c,parts=clock?[clock.execution.field3c60,clock.execution.field3c64,clock.execution.field3c68,clock.execution.field3c6c]:[],fixtures=[clock,...parts,a.fieldc74,a.fieldc70,a.field21c].filter(Boolean);
 if(capture)G.hauntedInventoryOwners=fixtures;
 const props=actors.filter(p=>p&&p.execution.field0?.module?.container==='Area/Haunted Mansion.env').map(view);
 const toys=actors.filter(p=>p&&p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(view);
 const nested=actors.filter(p=>p&&['Toyz/Haunted Box.toy','Toyz/Spider Snacks Box.toy'].includes(p.execution.field0?.module?.container)).map(view);
 return{tick:sh.field368,mode:sh.field278,roster:w.global66aa04,clockEnabled:!!a.flagc7d,gameEnabled:!!a.flag9d8,clock:view(clock),parts:parts.map(view),eyes:view(a.fieldc74),bat:view(a.fieldc70),bonez:view(a.field21c),props,toys,nested,hourly:view(a.fieldc78),restoreTrace:G.hauntedModeRestore??[]};
}"""
RETIRED = r"""(R,C,G)=>G.hauntedInventoryOwners.map(p=>{try{R.owners.heap.bytes(p);return false;}catch(e){if(!/has not been freed/.test(e.message))throw e;return true;}})"""
REGISTRY = r"""R=>{const{heap:h,manager:m}=R.owners;return m.actors.slice(0,m.actorCount).filter(Boolean).map(p=>{const s=p.execution,b=s.field3696;return{token:h.token(p),id:s.field3694&65535,module:s.field0?.module?.container??null,name:b?String.fromCharCode(...b.subarray(0,b.indexOf(0))):null};}).filter(p=>p.id>=100&&p.id<140);}"""



from tests.petz.native_manual_close import request_close

def observed_upgrade_loader():
    from tests.petz.check_browser_native_family_mode_upgrade import observed_loader
    source = observed_loader().decode()
    assert source.count("text(host.field9)==='Family Room'") == 1
    return source.replace("text(host.field9)==='Family Room'", "text(host.field9)==='Haunted Mansion'").replace('familyModeRestore', 'hauntedModeRestore').encode()


def verify_upgrade_restore(saved, state):
    from tests.petz.check_browser_native_family_mode_upgrade import verify_restore
    traces = state['restoreTrace']
    assert len(traces) == len(saved), (saved, traces)
    for row, trace in zip(saved, traces):
        # Hourly gifts may share a module with stock. Match the exact assigned
        # identity, then reuse the signed-WORD allocator and before-Init proof.
        live = [p for p in state['toys'] if p['module'] == row['module'] and p['id'] == trace['assigned']]
        assert len(live) == 1, (row, trace, state)
        verify_restore([row], {'restoreTrace': [trace], 'toys': live})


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


def close_and_check(page, poll):
    request_close(page)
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
    return closed


def run_mode_upgrade(page, poll, wait, go, runtime, initial_mode, enable_both, resource_evidence):
    """Native resource-install upgrade, not a live mode/OnceOnly mutation."""
    observed_hourly = set()
    prefix = f'haunted-mode-{initial_mode}-to-both-{runtime}'
    fields = ('module', 'id', 'selector', 'properties', 'rect')
    stock = {'Toyz/Haunted Box.toy', 'Toyz/Scarecrow Ragdoll.toy',
             'Toyz/Spider Snacks Box.toy', 'Toyz/Paw Night Light.toy'}
    result = {'runtime': runtime, 'initialMode': initial_mode, 'stages': []}

    def snapshot(stage, mode, previous_saved=None):
        previous, stable = None, 0
        for _ in range(30):
            wait(10)
            state = native(page, STATE)
            (ROOT / f'local/{prefix}-{stage}-observed.json').write_text(json.dumps({'state': state, 'previousSaved': previous_saved, 'resourceEvidence': resource_evidence()}, indent=2))
            assert state['mode'] == mode, state
            if previous_saved is not None:
                # Track only previously observed hourly gifts through the same
                # verified native ID allocation; never exempt an unknown toy.
                verify_upgrade_restore(previous_saved, state)
                for row, trace in zip(previous_saved, state['restoreTrace']):
                    if (row['module'], row['id']) in observed_hourly:
                        observed_hourly.add((row['module'], trace['assigned']))
            check_inventory(state, observed_hourly)
            rows = [{k: p[k] for k in fields} for p in state['toys']
                    if (p['module'], p['id']) not in observed_hourly]
            rows.sort(key=lambda r: (r['module'], r['id']))
            stable = stable + 1 if rows == previous else 0
            if stable >= 3:
                break
            previous = rows
        assert stable >= 3, {'stage': stage, 'state': state}
        stored = page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        assert stored
        (ROOT / f'local/{prefix}-{stage}-checkpoint.json').write_text(stored)
        marker = checkpoint_option(stored, "Host Haunted Mansion's OnceOnly")
        assert marker is not None and len(marker) == 4 and struct.unpack('<i', marker)[0] == mode, marker
        data = checkpoint_option(stored, "Host Haunted Mansion's AlpoInfo")
        assert data is not None and len(data) % 0x2b4 == 0
        saved = [dict(module='Toyz/'+data[o:o+260].split(b'\0')[0].decode('latin1').split('\\')[-1],
                      selector=struct.unpack_from('<i', data, o+0x208)[0], id=struct.unpack_from('<H', data, o+0x20c)[0],
                      rect=list(struct.unpack_from('<4i', data, o+0x210)), properties=list(struct.unpack_from('<37i', data, o+0x220)))
                 for o in range(0, len(data), 0x2b4)]
        saved_stock = [r for r in saved if (r['module'], r['id']) not in observed_hourly]
        saved_stock.sort(key=lambda r: (r['module'], r['id']))
        assert saved_stock == rows, {'live': rows, 'saved': saved, 'hourly': sorted(observed_hourly)}
        assert len(rows) == len({r['module'] for r in rows}) and all(r['module'] in stock for r in rows), rows
        evidence = {'stage': stage, 'state': state, 'stock': rows, 'saved': saved,
                    'registry': native(page, REGISTRY), 'resourceEvidence': resource_evidence()}
        result['stages'].append(evidence)
        print(json.dumps({'stage': 'haunted-mode-checkpoint', 'workflow': prefix, **evidence}), flush=True)
        return {r['module']: r for r in rows}

    def reload():
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page, AREA) != 'Haunted Mansion':
            go('Haunted Mansion')

    go('Haunted Mansion')
    before = snapshot('single-species', initial_mode)
    expected_before = stock - ({'Toyz/Paw Night Light.toy'} if initial_mode == 0 else
                               {'Toyz/Scarecrow Ragdoll.toy', 'Toyz/Spider Snacks Box.toy'})
    assert set(before) == expected_before, before
    enable_both()
    reload()
    both = snapshot('upgraded-both', 2, result['stages'][-1]['saved'])
    assert set(both) == stock and set(both) - set(before) == stock - expected_before, result
    # Every prior row, including hourly gifts, was checked against the actual
    # source allocator trace and exact pre-Init/live fields in snapshot().
    reload()
    repeated = snapshot('unchanged-both', 2, result['stages'][-1]['saved'])
    assert set(repeated) == set(both), result
    result['closed'] = close_and_check(page, poll)
    print(json.dumps({'stage': 'haunted-mode-upgrade-accepted', **result}), flush=True)
    return result


def run(browser, origin, runtime, order_box_after_snacks=False, upgrade_from=None):
    def source_hashes():
        return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
                for p in sorted((ROOT / 'web').rglob('*.js'))}
    provenance = None
    if upgrade_from is not None:
        provenance = {'runtime': runtime, 'initialMode': upgrade_from, 'before': source_hashes(),
                      'harnessSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                      'observerSha256': hashlib.sha256(observed_upgrade_loader()).hexdigest(),
                      'helperSha256': hashlib.sha256((ROOT / 'tests/petz/native_species_installation.py').read_bytes()).hexdigest()}
        provenance_path = ROOT / f'local/haunted-mode-{upgrade_from}-to-both-{runtime}-provenance.json'
        provenance_path.write_text(json.dumps(provenance, indent=2))
    context = browser.new_context(viewport={'width': 1200, 'height': 900},
                                  **({'service_workers': 'block'} if upgrade_from is not None else {}))
    installation = None
    if upgrade_from is not None:
        from tests.petz.native_species_installation import SpeciesInstallation
        installation = SpeciesInstallation(context, origin, upgrade_from)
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
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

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
        if installation is not None:
            return run_mode_upgrade(page, poll, wait, go, runtime, upgrade_from,
                                    lambda: installation.set_mode(2), installation.diagnostics)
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
        if order_box_after_snacks:
            # Real below-lid pickup, as the existing Haunted Box browser test.
            box = next(p for p in again['toys'] if p['module'] == 'Toyz/Haunted Box.toy')
            l, t, r, b = box['rect']
            def move(x, y, steps=1):
                p = native(page, POINT, [x, y])
                page.mouse.move(p['x'], p['y'], steps=steps)
            move((l+r)/2, t+(b-t)*2/3)
            wait(2)
            page.mouse.down()
            wait(3)
            assert next(p for p in native(page, STATE)['toys'] if p['token'] == box['token'])['held']
            width, height = native(page, "R=>{const r=R.owners.world.getShlGlobals().field2ac;return[r.right,r.bottom];}")
            move(width-120, height-15, 12)
            wait(2)
            page.mouse.up()
            wait(30)
            result['controlledOrdering'] = True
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
            entries = json.loads(stored)['entries']
            data = next(bytes(json.loads(v)) for k, v in entries if v and k.lower().endswith("host haunted mansion's alpoinfo.lkv"))
            assert len(data) % 0x2b4 == 0
            return [dict(module='Toyz/'+data[o:o+260].split(b'\0')[0].decode('latin1').split('\\')[-1],
                         selector=struct.unpack_from('<i', data, o+0x208)[0], id=struct.unpack_from('<H', data, o+0x20c)[0],
                         rect=list(struct.unpack_from('<4i', data, o+0x210)), properties=list(struct.unpack_from('<37i', data, o+0x220)))
                    for o in range(0, len(data), 0x2b4)]
        saved_before = checkpoint('before-refresh')
        result['savedBefore'] = saved_before
        box_module, snack_module = 'Toyz/Haunted Box.toy', 'Toyz/Spider Snacks Box.toy'
        if order_box_after_snacks:
            order = [p['module'] for p in saved_before]
            assert order.index(snack_module) < order.index(box_module), saved_before
        print(json.dumps({'stage': 'haunted-before-refresh', 'runtime': runtime, 'state': before}), flush=True)
        page.screenshot(path=str(ROOT / f'local/haunted-inventory-{runtime}-before-refresh.png'))
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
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
        saved_after = checkpoint('after-refresh')
        result['savedAfter'] = saved_after
        print(json.dumps({'stage': 'haunted-after-refresh', 'runtime': runtime, 'state': after}), flush=True)
        inventory(after)
        before_rows = {p['module']: p for p in saved_before}
        after_rows = {p['module']: p for p in saved_after}
        assert len(saved_before) == len(before_rows) == len(saved_after) == len(after_rows) == len(before['toys'])
        before_child = [p for p in before['nested'] if p['module'] == snack_module and not p['inArea']]
        after_child = [p for p in after['nested'] if p['module'] == snack_module and not p['inArea']]
        assert len(before_child) == len(after_child) == 1, {'before': before, 'after': after}
        assert before_child[0]['parentId'] == before_rows[snack_module]['id'], before_child
        assert after_child[0]['parentId'] == after_rows[snack_module]['id'], after_child
        remapped = before_rows[box_module]['id'] != after_rows[box_module]['id']
        if remapped:
            order = [p['module'] for p in saved_before]
            assert order.index(snack_module) < order.index(box_module), saved_before
            assert after_child[0]['id'] == before_rows[box_module]['id'], after_child
            assert after_rows[box_module]['id'] == before_child[0]['id'], after_rows
            # This empty-roster fixture's116..119 collision, not a generic
            # allocator model (which also considers reserved IDs and minima).
            occupied = {p['id'] for p in result['registryBeforeRestoredEntry'] if p['module'] != box_module}
            candidate = before_rows[box_module]['id']
            while candidate in occupied:
                candidate += 1
            assert after_rows[box_module]['id'] == candidate, {'expectedFirstFree': candidate, 'rows': after_rows}
            # The new unsaved snack claims the first free ID. Original
            # EnsureUniqueId then moves only the later-loaded Haunted Box.
            result['nativeCollisionRemap'] = {'snack': after_child[0]['id'], 'box': after_rows[box_module]['id']}
        elif order_box_after_snacks:
            raise AssertionError('Controlled order did not reach the expected native ID collision')
        for module, row in before_rows.items():
            expected = dict(row)
            if remapped and module == box_module:
                expected['id'] = before_child[0]['id']
            assert after_rows[module] == expected, {'expected': expected, 'actual': after_rows[module]}
            live = next(p for p in after['toys'] if p['module'] == module)
            assert all(live[k] == expected[k] for k in ('id', 'selector', 'rect', 'properties')), live
        identities = [p['id'] for p in native(page, REGISTRY)]
        assert len(identities) == len(set(identities)), identities
        result['restored'] = after
        print(json.dumps({'stage': 'haunted-restored', 'runtime': runtime, 'state': after}), flush=True)
        closed = close_and_check(page, poll)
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
        if provenance is not None:
            provenance['after'] = source_hashes()
            provenance['changedSource'] = [p for p, h in provenance['before'].items() if provenance['after'].get(p) != h]
            provenance_path.write_text(json.dumps(provenance, indent=2))
            assert not provenance['changedSource'], provenance['changedSource']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--order-box-after-snacks', action='store_true')
    parser.add_argument('--upgrade-from', type=int, choices=[0, 1],
                        help='Isolated species installation upgrade to Both, then unchanged Both refresh')
    args = parser.parse_args()
    if args.upgrade_from is not None and args.order_box_after_snacks:
        parser.error('--upgrade-from is separate from the controlled-order collision workflow')
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    observer = observed_upgrade_loader() if args.upgrade_from is not None else None

    class Handler(base):
        def do_GET(self):
            if observer is not None and self.path.split('?')[0] == '/petz/native-host-saved-objects.js':
                self.send_response(200)
                self.send_header('Content-Type', 'text/javascript; charset=utf-8')
                self.send_header('Content-Length', str(len(observer)))
                self.end_headers()
                self.wfile.write(observer)
                return
            super().do_GET()

        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.order_box_after_snacks, args.upgrade_from)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
