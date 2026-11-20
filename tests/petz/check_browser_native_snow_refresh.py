"""Real Snow inventory across abrupt refresh, with optional authentic single-species resources.

No native Close/Save or runtime state mutation precedes page.reload. All actor
and committed-profile observations are passive; Go To uses real player input.
"""
import argparse
from collections import Counter
import hashlib
import json
import struct
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_snow_inventory import STATE, RETIRED, validate
from tests.petz.check_browser_native_options import start, EFFECTIVE_STORAGE
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_room_inventory import ORIGINAL
from tests.petz.native_application_context import native, application_worker

ROOT = Path(__file__).parents[2]
EXPECTED = Counter(['Coal Bag', 'Sled'])
STORED = """name=>{""" + EFFECTIVE_STORAGE + r"""
 const record=[...values].filter(([k])=>/:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4\.00\.00$/i.test(k)).map(([,v])=>JSON.parse(v))[0];
 if(!record)throw Error('Missing native registry');
 const read=key=>{const row=record.values.find(r=>r.name.toUpperCase()===key.toUpperCase());if(!row)return null;
  if(row.type!==1)return row.bytes;
  const path=String.fromCharCode(...row.bytes).split('\0')[0].toLowerCase(),value=values.get('petz-native.application.v1-files:lkv:'+path);
  if(value===undefined)throw Error('Missing native LKV '+path);return JSON.parse(value);};
 const count=read(`Host ${name}'s ListSize`),data=read(`Host ${name}'s AlpoInfo`);
 return {checkpoint:checkpoint!==null,count,data};
}"""
EXTRA = """async R=>{const {nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const {world:w,manager:m}=R.owners,a=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b).split('\\0')[0];
 return {hostName:text(a.field9),propCounts:Object.fromEntries(['snowground','snowlights','snowsmoke'].map(kind=>[kind,all.filter(x=>x.execution.field3b64===a&&nativeKitchenPropKind(x.execution.field0)===kind).length]))};}"""


from tests.petz.native_manual_close import request_close

def decode_rows(stored):
    assert stored['checkpoint'] and stored['count'] is not None and stored['data'] is not None, stored
    count = int.from_bytes(bytes(stored['count']), 'little', signed=True)
    data = bytes(stored['data'])
    assert count == 2 and len(data) == count * 0x2b4, stored
    rows = []
    for offset in range(0, len(data), 0x2b4):
        row = data[offset:offset+0x2b4]
        text = lambda begin, end: row[begin:end].split(b'\0', 1)[0].decode('latin1')
        rows.append({'path': text(0, 0x104), 'name': text(0x104, 0x208),
                     'selector': int.from_bytes(row[0x208:0x20c], 'little', signed=True),
                     'id': int.from_bytes(row[0x20c:0x20e], 'little'),
                     'properties': list(struct.unpack_from('<37i', row, 0x220)),
                     'rect': list(struct.unpack_from('<4i', row, 0x210))})
    assert Counter(r['name'] for r in rows) == EXPECTED, rows
    for row in rows:
        assert row['path'].replace('/', '\\').lower().endswith('\\toyz\\'+row['name'].lower()+'.toy'), row
        assert row['selector'] == 0, row
    return rows


def exact_stock(state, saved):
    for row in saved:
        matching = [r for r in state['toys'] if r['module'] == 'Toyz/'+row['name']+'.toy']
        assert len(matching) == 1, (row, matching)
        for key in ('id', 'selector', 'properties', 'rect'):
            assert matching[0][key] == row[key], (key, row, matching[0])


def observe(page, remember=False, mode=2):
    state = native(page, STATE, remember)
    print(json.dumps({'stage': 'snow-raw-inventory', 'expectedMode': mode, 'state': state}), flush=True)
    validate(state, mode)
    extra = native(page, EXTRA)
    assert extra['propCounts'] == {'snowground': 1, 'snowlights': 1, 'snowsmoke': int(state['smoke'] is not None)}, extra
    seeds = [row for row in state['toys'] if row['plantedSeed']]
    assert seeds and all(not row['saveable'] for row in seeds), state
    saved = decode_rows(page.evaluate(STORED, extra['hostName']))
    print(json.dumps({'stage': 'snow-saved-stock', 'rows': saved}), flush=True)
    exact_stock(state, saved)
    return {'state': state, 'case': native(page, CASE), 'savedRows': saved,
            'extra': extra, 'document': page.evaluate('performance.timeOrigin')}


def run(browser, origin, runtime, species=None):
    mode = 2 if species is None else species
    prefix = f'snow-refresh-{runtime}' + (f'-species-{species}' if species is not None else '')
    attempt = 1
    while (ROOT/'local'/f'{prefix}-attempt{attempt}').exists():
        attempt += 1
    artifact = ROOT/'local'/f'{prefix}-attempt{attempt}'
    artifact.mkdir(parents=True, exist_ok=False)
    def source_hashes():
        paths = sorted((ROOT/'web').rglob('*.js')) + [Path(__file__),
            ROOT/'tests/petz/check_browser_native_snow_inventory.py', ROOT/'tests/petz/native_species_installation.py']
        return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    provenance = {'before': source_hashes(), 'runtime': runtime, 'mode': mode}
    (artifact/'provenance-before.json').write_text(json.dumps(provenance, indent=2), encoding='utf-8')
    evidence = {'runtime': runtime, 'mode': mode}
    sources = [ORIGINAL, ORIGINAL.parent/'Resource/Area/Snow Scene.env',
               ORIGINAL.parent/'Resource/Toyz/Coal Bag.toy', ORIGINAL.parent/'Resource/Toyz/Sled.toy',
               ORIGINAL.parent/'Resource/Toyz/Carrot Seeds.toy']
    hashes = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    evidence['originalHashes'] = hashes
    print(json.dumps({'stage': 'snow-refresh-start', 'artifact': str(artifact), 'runtime': runtime, 'mode': mode}), flush=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900},
                                  **({'service_workers': 'block'} if species is not None else {}))
    installation = None
    if species is not None:
        from tests.petz.native_species_installation import SpeciesInstallation
        installation = SpeciesInstallation(context, origin, species)
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Snow Scene')
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+3)
        before = observe(page, mode=mode)
        evidence['before'] = before
        assert len([r for r in before['state']['toys'] if r['plantedSeed']]) == 1, before
        print(json.dumps({'stage': 'snow-before-abrupt-refresh', 'runtime': runtime, **before}), flush=True)
        # Actual browser reload: no native exit, save request, RNG or actor writes.
        page.reload()
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page, AREA) != 'Snow Scene':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Snow Scene')
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+3)
        after = observe(page, True, mode)
        evidence['after'] = after
        exact_stock(after['state'], before['savedRows'])
        assert after['document'] != before['document'], 'Expected a new document/runtime'
        assert Counter(after['case']['rows']) == Counter(before['case']['rows']), {'before': before['case'], 'after': after['case']}
        assert Counter(r['module'] for r in after['state']['toys'] if r['saveable']) == Counter(r['module'] for r in before['state']['toys'] if r['saveable']), {'before': before, 'after': after}
        # A fresh page has one per-entry seed. It was absent from every saved row;
        # this assertion does not assume a fixed seed count after later reentries.
        assert len([r for r in after['state']['toys'] if r['plantedSeed']]) == 1, after
        print(json.dumps({'stage': 'snow-after-abrupt-refresh', 'runtime': runtime, **after}), flush=True)
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
        retired = native(page, RETIRED)
        assert retired['registered'] == 0 and all(retired['freed']) and retired['slotsClear'], retired
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Snow Scene')
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+3)
        reentry = observe(page, mode=mode)
        evidence['reentry'] = reentry
        exact_stock(reentry['state'], before['savedRows'])
        assert len([r for r in reentry['state']['toys'] if r['plantedSeed']]) == 2, reentry
        assert Counter(reentry['case']['rows']) == Counter(before['case']['rows']), reentry
        print(json.dumps({'stage': 'snow-refresh-reentry', 'runtime': runtime, 'retired': retired, **reentry}), flush=True)
        request_close(page)
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000)
        alert.get_by_role('button', name='Yes', exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=150)
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(value == 0 for value in closed['heap'].values()), closed
        assert closed['stack'] == {'frames': 0, 'bytes': 0} and closed['audio'] == {'interfaces': 0, 'comInitializations': 0}, closed
        assert all(value == 0 for value in closed['watchers'].values()), closed
        assert closed['mixers'] == 0 and closed['graphics']['ownedBitmaps'] == closed['graphics']['ownedBytes'] == 0, closed
        assert closed['windows'] == {'classes': 0, 'windows': 0}, closed
        assert all(closed['messages'][k] == 0 for k in ('windows', 'timers', 'queued')), closed
        assert not closed['messages']['faulted'] and not closed['messages']['scheduled'], closed
        assert closed['display']['windows'] == closed['display']['leases'] == 0 and closed['input']['disposed'], closed
        evidence['closed'] = closed
        assert not errors, errors
        assert hashes == {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
        result = {'runtime': runtime, 'mode': mode, 'ticks': [before['state']['tick'], after['state']['tick'], reentry['state']['tick']],
                  'caseRows': len(before['case']['rows']), 'savedRows': reentry['savedRows'], 'closed': closed, 'originalHashes': hashes}
        assert provenance['before'] == source_hashes(), 'Source changed during acceptance'
        evidence['accepted'] = True
        print(json.dumps({'stage': 'snow-refresh-accepted', 'result': result}), flush=True)
    except Exception:
        if 'page' in locals():
            try:
                print(json.dumps({'stage': 'snow-refresh-failure', 'snapshot': page.evaluate('entryModule.applicationSession.snapshot()')}), flush=True)
            except Exception:
                pass
        raise
    finally:
        context.close()
        provenance['after'] = source_hashes()
        provenance['changed'] = [p for p, h in provenance['before'].items() if provenance['after'].get(p) != h]
        evidence['resourceEvidence'] = installation.diagnostics() if installation else None
        (artifact/'evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
        (artifact/'provenance.json').write_text(json.dumps(provenance, indent=2), encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--species', type=int, choices=[0, 1], help='Filter installed species resources; native startup derives mode')
    parser.add_argument('--bundle', type=Path)
    parser.add_argument('--candidate-family-row', type=Path)
    args = parser.parse_args()
    options = {'application_bundle_root': args.bundle} if args.bundle else {}
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, **options)
    candidate = None
    if args.candidate_family_row:
        row = json.loads(args.candidate_family_row.read_text(encoding='utf-8'))
        original = (ROOT/'web/petz/native-family-room-toy-resource-inventory.js').read_text(encoding='utf-8')
        assert row['container'] not in original, row['container']
        index = original.rfind('];'); assert index >= 0
        candidate = (original[:index]+','+json.dumps(row, separators=(',', ':'))+original[index:]).encode()
    class Handler(base):
        def log_message(self, *args): pass
        def do_GET(self):
            if candidate is not None and self.path == '/petz/native-family-room-toy-resource-inventory.js':
                self.send_data(200, candidate, 'text/javascript; charset=utf-8'); return
            super().do_GET()
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.species)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__': main()
