"""Unforced Fantasy Castle inventory, temporary retirement and browser refresh.

Published assets, isolated empty-roster profile and real Go To input. No clock,
actor, RNG or theme-selection overrides. Both mode may choose either theme;
--species uses original resource availability to check Catz/Dogz branches.
"""
import argparse
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import start
from tests.petz.native_checkpoint_options import checkpoint_option

ROOT = Path(__file__).parents[2]
STATE = r"""async(R,C,G,remember)=>{
 const{nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const{nativeFantasyCastleTables}=await import('/petz/native-fantasy-castle-construction.js');
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,t=nativeFantasyCastleTables(a.field0.module),all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const row=p=>{if(!p)return null;const s=p.execution;return{token:h.token(p),id:s.field3694&65535,kind:nativeKitchenPropKind(s.field0),rva:s.field0?.rva??null,module:s.field0?.module?.container??null,registered:all.includes(p),inArea:s.field3b64===a,film:!!s.field3c24,group:s.field3c24?text(s.field3c24.field10):null,saveable:!!s.flag366a,rect:[s.field140,s.field144,s.field148,s.field14c]};};
 const armor=a.field21c,arm=armor?.execution.field3c68,head=armor?.execution.field3c6c,book=a.fieldc6c,toy=a.fieldc8c.fieldc;
 if(remember)G.castleInventoryOwners=[armor,arm,head,book,toy];
 return{tick:R.snapshot().tick,roster:w.global66aa04,mode:w.getShlGlobals().field278,forced:w.forceNativeFantasyCastleThemedToy!==undefined,canonical:a.field0===t.root,miniGame:!!a.flag9d8,host:a.fieldc70.fieldc!==null&&a.fieldc70.fieldc!==0,
  armor:row(armor),arm:row(arm),head:row(head),book:row(book),toy:row(toy),linkCanonical:a.fieldc8c.field0===t.toyLink,
  props:all.filter(p=>p.execution.field0?.module?.container==='Area/Fantasy Castle.env').map(row),toys:all.filter(p=>p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row)};
}"""
RETIRED = r"""(R,C,G)=>G.castleInventoryOwners.map(p=>{try{R.owners.heap.bytes(p);return false;}catch(e){if(!/has not been freed/.test(e.message))throw e;return true;}})"""


from tests.petz.native_manual_close import request_close

def validate(s, mode=2):
    assert s['roster'] == 0 and s['mode'] == mode and s['canonical'] and not s['forced'], s
    assert s['miniGame'] and not s['host'] and s['linkCanonical'], s
    expected = {'fcarm': 0x4978, 'fcknight': 0x4600, 'fcbook': 0x500c}
    assert sorted(p['kind'] for p in s['props']) == sorted(expected), s
    assert all(p['rva'] == expected[p['kind']] and p['registered'] for p in s['props']), s
    # Armor Init10001bd0 initializes its two parts; it never registers itself.
    assert s['armor']['rva'] == 0x4cc0 and not s['armor']['registered'], s
    assert not s['armor']['inArea'] and not s['armor']['film'], s
    for key, group in [('arm', 'reststill'), ('head', 'AsleepHoldstill'), ('book', 'magicBookclosestill')]:
        p = s[key]
        assert p['inArea'] and p['film'] and p['group'] == group, p
    toy = s['toy']
    assert toy and toy['registered'] and toy['inArea'] and toy['film'], s
    assert toy['module'] in ('Toyz/Cat Night Light.toy', 'Toyz/Unicorn.toy'), toy
    if mode != 2:
        # Original InitTemp10002400 selects directly in modes0/1; only Both
        # uses the odd/even theme draw. No forceNative hook is installed.
        assert toy['module'] == ('Toyz/Cat Night Light.toy' if mode == 0 else 'Toyz/Unicorn.toy'), toy
    # Empty profile and RealFillOnce RET8: only this visit's owned theme belongs
    # here. A browser checkpoint must not turn a retired temporary into stock.
    assert len(s['toys']) == 1 and s['toys'][0]['token'] == toy['token'], s
    assert len({p['token'] for p in [s['armor'], *s['props'], toy]}) == 5, s


def run(browser, origin, runtime, species=None):
    mode = 2 if species is None else species
    prefix = f'castle-inventory-{runtime}' + (f'-species-{species}' if species is not None else '')
    context = browser.new_context(viewport={'width': 1200, 'height': 900},
                                  **({'service_workers': 'block'} if species is not None else {}))
    installation = None
    if species is not None:
        from tests.petz.native_species_installation import SpeciesInstallation
        installation = SpeciesInstallation(context, origin, species)
    result = {'runtime': runtime, 'species': mode, 'scope': f'empty-roster mode{mode} unforced Castle lifecycle'}
    try:
        page, errors, _poll, tick = start(context, origin, runtime)
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}')
                if r.status >= 400 and r.url.split('?')[0].endswith('.js') else None)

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

        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+n)
        assert ('worker' if application_worker(page) else 'main') == runtime

        def go(destination):
            current = native(page, AREA)
            print(json.dumps({'stage': 'castle-travel', 'runtime': runtime, 'from': current, 'to': destination}), flush=True)
            travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54',
                   0x3c90 if current == 'Adoption Center' else 0x3ca4, destination)
            wait(25)

        visits = []
        for _ in range(2):
            go('Fantasy Castle')
            s = native(page, STATE, True)
            print(json.dumps({'stage': 'castle-entry', 'runtime': runtime, 'state': s}), flush=True)
            validate(s, mode)
            visits.append(s)
            go('Family Room')
            retired = native(page, RETIRED)
            assert retired == [True]*5, retired
        result['visits'] = visits
        go('Fantasy Castle')
        before = native(page, STATE, True)
        validate(before, mode)
        wait(30)
        checkpoint = page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        assert checkpoint
        (ROOT / f'local/{prefix}-before-checkpoint.json').write_text(checkpoint, encoding='utf-8')
        # Host::Save4c18d0 removes AlpoInfo/ListSize when no eligible rows remain.
        assert checkpoint_option(checkpoint, "Host Fantasy Castle's AlpoInfo") is None
        assert checkpoint_option(checkpoint, "Host Fantasy Castle's ListSize") is None
        # InitTemp creates a fresh owner after reload; native session IDs may be
        # reused. The empty saved Host plus exact current link prove replacement.
        result['savedTemporaryRows'] = 0
        print(json.dumps({'stage': 'castle-before-refresh', 'runtime': runtime, 'state': before}), flush=True)
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        result['startupAreaAfterRefresh'] = native(page, AREA)
        if result['startupAreaAfterRefresh'] != 'Fantasy Castle':
            go('Fantasy Castle')
        after = native(page, STATE, True)
        print(json.dumps({'stage': 'castle-after-refresh', 'runtime': runtime, 'state': after}), flush=True)
        validate(after, mode)
        result['restored'] = after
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
        result['closed'] = closed
        if installation is not None:
            result['resourceEvidence'] = installation.diagnostics()
        print(json.dumps({'stage': 'castle-inventory-accepted', **result}), flush=True)
    except Exception:
        if 'page' in locals():
            print(json.dumps({'stage': 'castle-inventory-failure', 'runtime': runtime, 'snapshot': page.evaluate(SNAPSHOT)}), flush=True)
            page.screenshot(path=str(ROOT / f'local/{prefix}-failure.png'))
        raise
    finally:
        if installation is not None:
            (ROOT / f'local/{prefix}-resources.json').write_text(json.dumps(installation.diagnostics(), indent=2), encoding='utf-8')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--species', type=int, choices=[0, 1],
                        help='Test native Catz/Dogz resource installation; default Both keeps unforced parity choice')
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
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.species)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
