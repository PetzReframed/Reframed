"""Same-profile Family Room stock across original species installation upgrades.

Run Catz to Both to Both and Dogz to Both to Both using resource availability, never
Shell/actor/RNG assignment. Host load observations forward original calls.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import struct
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_family_inventory import STATE as FAMILY_STATE, TOYS
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_checkpoint_options import checkpoint_option
from tests.petz.native_species_installation import SpeciesInstallation

ROOT = Path(__file__).parents[2]
FIELDS = ('id', 'module', 'selector', 'properties', 'rect')
STATE = FAMILY_STATE.replace("frames:s.field3c24?.field110??0", "frames:s.field3c24?.field110??0,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])")
STATE = STATE.replace('runtime:R.snapshot()', 'restoreTrace:G.familyModeRestore??[],runtime:R.snapshot()')
ENSURE = "use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);"
TRACE = r"""const modeTrace=text(host.field9)==='Family Room'?(()=>{
 const registry=world.getAlpoInitializationRegistry(actor),reserved=world.getReservedAlpoInitializationIds(actor);
 const entries=Array.from({length:registry.count},(_,j)=>registry.actors[j]).filter(Boolean);
 return{module:actor.execution.field0.module.container,saved:actor.execution.field3694&65535,
 minimum:(registry.minimumId<<16)>>16,occupied:entries.map(p=>({id:p.execution.field3694&65535,self:p===actor,unavailable:!!p.execution.flag1c8,module:p.execution.field0?.module?.container??null})),
 reserved:Array.from({length:reserved.count},(_,j)=>reserved.entries[j].field0&65535)};
 })():null;
 ORIGINAL
 if(modeTrace){modeTrace.assigned=actor.execution.field3694&65535;(globalThis.familyModeRestore??=[]).push(modeTrace);}
""".replace('ORIGINAL', ENSURE)
INIT = 'toy(actor,0x2d8,0,receiver);'
INIT_TRACE = r"""if(modeTrace){const s=actor.execution;modeTrace.beforeInit={id:s.field3694&65535,module:s.field0.module.container,selector:s.field399c,properties:Array.from({length:37},(_,j)=>s['field'+(0x3ac4+j*4).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c]};}
 toy(actor,0x2d8,0,receiver);"""


from tests.petz.native_manual_close import request_close

def observed_loader():
    source = (ROOT/'web/petz/native-host-saved-objects.js').read_text(encoding='utf-8')
    for needle, replacement in ((ENSURE, TRACE), (INIT, INIT_TRACE)):
        assert source.count(needle) == 1, needle
        source = source.replace(needle, replacement)
    return source.encode()


def inventory(state, mode):
    assert state['area'] == 'Family Room' and state['mode'] == mode and state['roster'] == 0, state
    names = TOYS if mode == 2 else TOYS[:2] + (TOYS[2:4] if mode == 0 else TOYS[4:])
    assert Counter(r['module'] for r in state['toys']) == Counter('Toyz/'+n+'.toy' for n in names), state
    assert state['ledges'] == [[320,115,735,125],[125,235,205,250]], state
    assert len(state['lairs']) == (0 if mode == 1 else 2), state
    assert [r['kind'] for r in state['scenery']] == ['background','foreground','weather','weather','fire'], state
    assert all(r['inArea'] and r['frames'] > 0 for r in state['toys']+state['lairs']+state['scenery']), state
    assert len({r['id'] for r in state['toys']}) == len(names), state
    assert state['runtime']['stack'] == {'frames':0,'bytes':0}, state


def saved_rows(checkpoint, mode):
    assert struct.unpack('<i', checkpoint_option(checkpoint, "Host Family Room's OnceOnly"))[0] == mode
    data = checkpoint_option(checkpoint, "Host Family Room's AlpoInfo") or b''
    count = struct.unpack('<i', checkpoint_option(checkpoint, "Host Family Room's ListSize"))[0]
    assert len(data) == count*0x2b4
    rows = []
    for offset in range(0, len(data), 0x2b4):
        row = data[offset:offset+0x2b4]
        rows.append({'module':'Toyz/'+row[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],
                     'id':struct.unpack_from('<H', row, 0x20c)[0],
                     'selector':struct.unpack_from('<i', row, 0x208)[0],
                     'properties':list(struct.unpack_from('<37i', row, 0x220)),
                     'rect':list(struct.unpack_from('<4i', row, 0x210))})
    return rows


def verify_restore(saved, state):
    traces = state['restoreTrace']
    assert len(traces) == len(saved), (saved, traces)
    live = {r['module']:r for r in state['toys']}
    for row, trace in zip(saved, traces):
        assert trace['module'] == row['module'] and trace['saved'] == row['id'], (row, trace)
        collision = any(not p['self'] and p['id'] == row['id'] for p in trace['occupied'])
        expected = row['id']
        signed_saved = expected if expected < 32768 else expected-65536
        if collision or signed_saved < 100:
            occupied = {p['id'] for p in trace['occupied'] if not p['unavailable']} | set(trace['reserved'])
            # EnsureUniqueID uses signed WORD comparisons and MAX; GetUniqueID
            # compares the low WORD of its DWORD candidate against both lists.
            expected = max(signed_saved, trace['minimum'])
            attempts = 0
            while (expected & 65535) in occupied:
                expected += 1
                attempts += 1
                assert attempts < 65536, trace
            expected &= 65535
        assert trace['assigned'] == expected, (row, trace, expected)
        assert trace['beforeInit'] == {**row, 'id':expected}, (row, trace)
        for key in FIELDS:
            assert live[row['module']][key] == ({**row,'id':expected})[key], (key, row, trace, live)


def close_game(page, poll):
    def snapshot():
        current = page.evaluate('entryModule.applicationSession.snapshot()')
        assert current['phase'] != 'failed' and not current.get('error'), current
        return current

    current = snapshot()
    if current['phase'] != 'closed':
        request_close(page)
    until = time.monotonic()+150
    while (current := snapshot())['phase'] != 'closed':
        assert time.monotonic() < until, ('native Close timeout', current)
        yes = page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
        if yes.count() and yes.is_visible():
            yes.click()
        page.wait_for_timeout(100)
    closed = current['application']
    assert all(v == 0 for v in closed['heap'].values()) and all(v == 0 for v in closed['watchers'].values()), closed
    assert closed['stack'] == {'frames':0,'bytes':0} and closed['audio'] == {'interfaces':0,'comInitializations':0}, closed
    assert closed['mixers'] == 0 and closed['windows'] == {'classes':0,'windows':0}, closed
    assert closed['graphics']['ownedBitmaps'] == closed['graphics']['ownedBytes'] == 0, closed
    assert all(closed['messages'][k] == 0 for k in ('windows','timers','queued')), closed
    assert not closed['messages']['faulted'] and not closed['messages']['scheduled'], closed
    assert closed['display']['windows'] == closed['display']['leases'] == 0 and closed['input']['disposed'], closed
    return closed


def run(browser, origin, runtime, initial):
    def source_hashes():
        return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest()
                for p in sorted((ROOT/'web').rglob('*.js'))}
    provenance = {'runtime':runtime,'initial':initial,'before':source_hashes(),
                  'harnessSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  'installationHelperSha256':hashlib.sha256((ROOT/'tests/petz/native_species_installation.py').read_bytes()).hexdigest(),
                  'servedHostLoadObserverSha256':hashlib.sha256(observed_loader()).hexdigest(),
                  'observation':'Two guarded source replacements; original EnsureUniqueId and InitToy calls forwarded once; native state and RNG unchanged.'}
    provenance_path = ROOT/f'local/family-mode-{runtime}-{initial}-provenance.json'
    provenance_path.write_text(json.dumps(provenance,indent=2),encoding='utf-8')
    context = browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    installation = SpeciesInstallation(context, origin, initial)
    results = []
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        saved = None
        for visit, mode in enumerate((initial, 2, 2)):
            if visit:
                installation.set_mode(mode)
                page.reload(wait_until='domcontentloaded')
                page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
                poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            if native(page, AREA) != 'Family Room':
                travel(page,poll,tick,'global66ab54', 0x3ca4,'Family Room')
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+25)
            state = native(page,STATE)
            evidence = {'stage':'family-mode-observed','initial':initial,'visit':visit,'runtime':runtime,'state':state,'previousSaved':saved,'installation':installation.diagnostics()}
            (ROOT/f'local/family-mode-{runtime}-{initial}-{visit}-observed.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
            print(json.dumps(evidence),flush=True)
            inventory(state, mode)
            if saved is not None:
                verify_restore(saved, state)
            # Wait for a committed generation matching the stable live stock,
            # rather than comparing two copies of possibly corrupt saved data.
            deadline = time.monotonic()+30
            while True:
                checkpoint = page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
                state = native(page,STATE)
                rows = saved_rows(checkpoint, mode) if checkpoint else []
                live = [{k:r[k] for k in FIELDS} for r in state['toys']]
                if sorted(rows,key=lambda r:r['module']) == sorted(live,key=lambda r:r['module']):
                    break
                assert time.monotonic() < deadline, (rows, live)
                page.wait_for_timeout(100)
            saved = rows
            result = {'stage':'family-mode-upgrade','initial':initial,'visit':visit,'runtime':runtime,'state':state,'saved':saved}
            results.append(result)
            (ROOT/f'local/family-mode-{runtime}-{initial}-{visit}-checkpoint.json').write_text(checkpoint,encoding='utf-8')
            print(json.dumps(result),flush=True)
        closed = close_game(page,poll)
        assert not errors, errors
        print(json.dumps({'stage':'family-mode-upgrade-accepted','initial':initial,'runtime':runtime,'closed':closed,'installation':installation.diagnostics()}),flush=True)
        return results
    finally:
        context.close()
        provenance['after'] = source_hashes()
        provenance['changedSource'] = [p for p,h in provenance['before'].items() if provenance['after'].get(p) != h]
        provenance_path.write_text(json.dumps(provenance,indent=2),encoding='utf-8')
        assert not provenance['changedSource'], provenance['changedSource']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['main','worker'],default='worker')
    parser.add_argument('--initial',type=int,choices=[0,1],help='Run one upgrade sequence instead of both.')
    args = parser.parse_args()
    observer = observed_loader()
    base = handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})

    class Handler(base):
        def do_GET(self):
            if self.path.split('?')[0] == '/petz/native-host-saved-objects.js':
                self.send_response(200)
                self.send_header('Content-Type','text/javascript; charset=utf-8')
                self.send_header('Content-Length',str(len(observer)))
                self.end_headers()
                self.wfile.write(observer)
                return
            super().do_GET()

        def log_message(self,*args):
            pass

    server = PetzHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge',headless=True)
            try:
                for mode in ([args.initial] if args.initial is not None else [0,1]):
                    run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,mode)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
