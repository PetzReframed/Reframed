"""AsianTemple exact fixtures, persistent Bacon Box, travel and abrupt refresh.

Published assets and isolated empty-roster profiles. No actor, weather, time or
RNG overrides. Native unsaved treat children are recreated from their Box.
"""
import argparse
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
from tests.petz.check_browser_native_options import start
from tests.petz.native_checkpoint_options import checkpoint_option

ROOT = Path(__file__).parents[2]
STATE = r"""async(R,C,G,remember)=>{
 const{nativeKitchenPropKind}=await import('/petz/native-kitchen-prop-tables.js');
 const{nativeAsianTempleTables}=await import('/petz/native-asian-temple-construction.js');
 const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,t=nativeAsianTempleTables(a.field0.module),all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const row=p=>{const s=p.execution,parent=all.find(x=>x.execution.field3430===s.field3b64);return{token:h.token(p),id:s.field3694&65535,kind:nativeKitchenPropKind(s.field0),rva:s.field0?.rva??null,module:s.field0?.module?.container??null,registered:all.includes(p),inArea:s.field3b64===a,parentId:parent?parent.execution.field3694&65535:null,film:!!s.field3c24,group:s.field3c24?text(s.field3c24.field10):null,saveable:!!s.flag366a,selector:s.field399c,properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c]};};
 const fixtures=[a.fieldc88,a.fieldc8c,a.fieldc90,a.field21c];
 if(remember)G.templeInventoryOwners=fixtures;
 return{tick:R.snapshot().tick,roster:w.global66aa04,mode:w.getShlGlobals().field278,canonical:a.field0===t.root,miniGame:!!a.flag9d8,host:!!a.fieldc6c.fieldc,
 fixtures:fixtures.map(row),props:all.filter(p=>p.execution.field0?.module?.container==='Area/AsianTemple.env').map(row),toys:all.filter(p=>p.execution.field3b64===a&&p.execution.field0?.module?.container?.startsWith('Toyz/')).map(row),nested:all.filter(p=>p.execution.field0?.module?.container==='Toyz/Bacon Treat Box.toy').map(row)};
}"""
RETIRED = r"""(R,C,G)=>G.templeInventoryOwners.map(p=>{try{R.owners.heap.bytes(p);return false;}catch(e){if(!/has not been freed/.test(e.message))throw e;return true;}})"""


from tests.petz.native_manual_close import request_close

def validate(s):
    assert s['roster'] == 0 and s['mode'] == 2 and s['canonical'], s
    assert s['miniGame'] and not s['host'], s
    assert [p['rva'] for p in s['fixtures']] == [0x496c, 0x496c, 0x4cb0, 0x45f0], s
    assert sorted(p['kind'] for p in s['props']) == ['atcloudy', 'atmonkey', 'atweather', 'atweather'], s
    assert len({p['token'] for p in s['fixtures']}) == 4, s
    assert {p['token'] for p in s['fixtures']} == {p['token'] for p in s['props']}, s
    assert all(p['registered'] and p['inArea'] and p['film'] for p in s['fixtures']), s
    for key, p in zip(['Snow', 'Rain'], s['fixtures']):
        assert p['group'] in ['Temple'+key+'cloudy', 'Temple'+key+'night'], p
    assert len(s['toys']) == 1, s
    box = s['toys'][0]
    assert box['module'] == 'Toyz/Bacon Treat Box.toy' and box['selector'] == 0 and box['saveable'], box
    assert len(s['nested']) == 2, s
    child = next(p for p in s['nested'] if p['token'] != box['token'])
    assert child['selector'] == 1 and not child['saveable'] and not child['inArea'] and child['parentId'] == box['id'], s
    assert child['id'] != box['id'], s
    return box


def saved_box(checkpoint):
    rows = checkpoint_option(checkpoint, "Host AsianTemple's AlpoInfo") or b''
    assert len(rows) == 0x2b4, len(rows)
    return {'module': 'Toyz/'+rows[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],
            'id': struct.unpack_from('<H', rows, 0x20c)[0],
            'selector': struct.unpack_from('<i', rows, 0x208)[0],
            'properties': list(struct.unpack_from('<37i', rows, 0x220)),
            'rect': list(struct.unpack_from('<4i', rows, 0x210))}


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime, 'scope': 'empty-roster mode2 unforced AsianTemple lifecycle'}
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
            print(json.dumps({'stage': 'temple-travel', 'runtime': runtime, 'from': current, 'to': destination}), flush=True)
            travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54',
                   0x3c90 if current == 'Adoption Center' else 0x3ca4, destination)
            wait(25)

        visits = []
        for _ in range(2):
            go('AsianTemple')
            s = native(page, STATE, True)
            print(json.dumps({'stage': 'temple-entry', 'runtime': runtime, 'state': s}), flush=True)
            validate(s)
            if visits:
                for key in ('id', 'module', 'selector', 'properties', 'rect'):
                    assert s['toys'][0][key] == visits[0]['toys'][0][key], (key, visits)
            visits.append(s)
            go('Family Room')
            retired = native(page, RETIRED)
            assert retired == [True]*4, retired
        result['visits'] = visits
        go('AsianTemple')
        before = native(page, STATE, True)
        validate(before)
        wait(30)
        before = native(page, STATE, True)
        validate(before)
        checkpoint = page.evaluate("()=>localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        assert checkpoint
        (ROOT / f'local/temple-inventory-{runtime}-before-checkpoint.json').write_text(checkpoint)
        saved = saved_box(checkpoint)
        assert saved['module'] == 'Toyz/Bacon Treat Box.toy' and saved['selector'] == 0, saved
        for key, value in saved.items():
            assert before['toys'][0][key] == value, (key, value, before['toys'][0])
        result['savedBox'] = saved
        print(json.dumps({'stage': 'temple-before-refresh', 'runtime': runtime, 'state': before}), flush=True)
        page.reload(wait_until='domcontentloaded')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        result['startupAreaAfterRefresh'] = native(page, AREA)
        if result['startupAreaAfterRefresh'] != 'AsianTemple':
            go('AsianTemple')
        after = native(page, STATE, True)
        print(json.dumps({'stage': 'temple-after-refresh', 'runtime': runtime, 'state': after}), flush=True)
        box = validate(after)
        for key, value in saved.items():
            assert box[key] == value, (key, value, box)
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
        print(json.dumps({'stage': 'temple-inventory-accepted', **result}), flush=True)
    except Exception:
        if 'page' in locals():
            print(json.dumps({'stage': 'temple-inventory-failure', 'runtime': runtime, 'snapshot': page.evaluate(SNAPSHOT)}), flush=True)
            page.screenshot(path=str(ROOT / f'local/temple-inventory-{runtime}-failure.png'))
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
