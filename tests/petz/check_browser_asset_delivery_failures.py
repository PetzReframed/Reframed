"""Rooms on demand when things go wrong (PETZ_ASSET_DELIVERY=rooms), on the production page, in one runtime.

Every scenario runs in a fresh browser context on this check's own server (a free port), which serves the tree's
bundle and can be told to fail a room's byte file. The player has no pets: the game moves to the Adoption Center in
the first update (the first room wait); a later room is asked for as Go To asks (SetArea 4ceb10).

- offline: the browser goes offline, then the Kitchen is asked for. The loading line reads "Waiting for the
  connection to load Kitchen...", the world is held (the Shell tick and the scene do not change, no page error);
  back online the room is built and the tick goes on.
- gone: the server answers 404 for the Kitchen's file (a later release replaced the bundle and nothing kept it). The
  line reads "The game was updated - reload this page." and the world is held; a reload starts a working game.
- cache: "Download everything now" fills the loader's cache; the Kitchen's cached copy is then cut short, and the
  Beach's loses its verified mark and half of its bytes are changed. Both rooms are built in the next session, from
  the network, with the right bytes (a read of a wrong row would throw or draw another room), and the cache holds
  the verified files again.
- two-tabs: two pages of one browser profile play at once; each travels to the Kitchen; both arrive.
- save-data: without Save-Data the queue fetches the other rooms after the start; on a Save-Data connection
  nothing is fetched ahead (the store's background switch is off). That half is skipped where the browser
  cannot make the game see Save-Data (the worker runtime without the DevTools override).
- all-url: ?assets=all on the page address loads every byte file before the start and makes no store, although
  the server delivers rooms (with JPEG XL forms, a store of mode all, which rebuilds a room's form when it is
  entered); the Kitchen is then built without a request.
usage: python -m tests.petz.check_browser_asset_delivery_failures --runtime worker|main [--scenario NAME ...]"""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT
from tests.petz.native_application_context import native

LINE = "()=>{const p=document.querySelector('[aria-label=\"Petz game\"]+div [role=status]');return p&&!p.hidden?p.textContent:null;}"
REQUEST = "async(R,C,G,scene)=>{const m=await import('/petz/native-oberon-initialization.js');m.createNativeOberonInitialization(R.owners.world).request(R.owners.manager,scene);return true;}"
STORE = "R=>{const d=R.owners.assets.diagnostics(),s=R.owners.assets.snapshot();return{mode:d.mode,waits:d.waits,gates:d.gates,violations:d.violations.length,background:d.background,onDevice:d.onDevice,ledger:d.ledger,loaded:s.loaded,total:s.total,complete:s.complete,enabled:s.enabled};}"
CACHE = 'petz-native-application-packets-v2'


def serve(assets, files, **config):
    """origin, control: control['fail'] maps a bundle file name to the status it is answered with."""
    control = {'fail': {}, 'asked': []}
    base = handler_for(assets, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'assetDelivery': 'rooms', **config})
    class Handler(base):
        def log_message(self, *a): pass
        def do_GET(self):
            name = self.path.split('?', 1)[0].rsplit('/', 1)[-1]
            if self.path.startswith('/api/native-application/') and name in files:
                control['asked'].append(files[name])
                if files[name] in control['fail']:
                    self.send_json(control['fail'][files[name]], {'error': 'check'}); return
            super().do_GET()
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}', control


def start(context, origin, runtime, query=''):
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    parts = [part for part in ('runtime=main' if runtime == 'main' else '', query) if part]
    page.goto(origin + '/petz/' + ('?' + '&'.join(parts) if parts else ''))
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    end = time.monotonic() + 400
    while True:
        state = page.evaluate(SNAPSHOT)
        if errors or state.get('error'): raise RuntimeError('\n'.join(errors) or state['error'])
        if state['phase'] == 'playing' and (state['tick'] or 0) >= 20 and page.evaluate(LINE) is None and native(page, AREA) == 'Adoption Center': return page, errors
        if time.monotonic() > end: raise AssertionError({'reason': 'the game did not start', 'state': state, 'line': page.evaluate(LINE)})
        page.wait_for_timeout(200)


tick = lambda page: page.evaluate(SNAPSHOT)['tick']


def until(page, errors, done, what, seconds=120):
    end = time.monotonic() + seconds
    while True:
        if errors: raise RuntimeError('\n'.join(errors))
        value = done()
        if value: return value
        if time.monotonic() > end: raise AssertionError({'reason': what + ' did not happen', 'line': page.evaluate(LINE), 'scene': native(page, AREA), 'store': native(page, STORE)})
        page.wait_for_timeout(100)


def held(page, errors, seconds=4):
    """The world stands still: the same tick and scene for `seconds`."""
    before = tick(page), native(page, AREA); page.wait_for_timeout(seconds * 1000)
    after = tick(page), native(page, AREA)
    assert before == after and not errors, {'before': before, 'after': after, 'errors': errors}
    return before


def arrived(page, errors, scene, seconds=120):
    until(page, errors, lambda: native(page, AREA) == scene and page.evaluate(LINE) is None, 'the arrival at ' + scene, seconds)
    at = tick(page); until(page, errors, lambda: tick(page) > at + 10, 'the tick going on')
    store = native(page, STORE); assert store['violations'] == 0 and 'Area/' + scene + '.env' in store['ledger'], store
    return store


def offline(browser, assets, files, runtime):
    server, origin, control = serve(assets, files, assetBackground=False); context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors = start(context, origin, runtime)
        context.set_offline(True); native(page, REQUEST, 'Kitchen')
        line = until(page, errors, lambda: (page.evaluate(LINE) or '').startswith('Waiting for the connection to load Kitchen') and page.evaluate(LINE), 'the waiting line', 60)
        at = held(page, errors)
        assert at[1] == 'Adoption Center', at
        context.set_offline(False)
        store = arrived(page, errors, 'Kitchen')
        return {'line': line, 'heldAt': at, 'waits': store['waits']}
    finally:
        context.close(); server.shutdown(); server.server_close()


def gone(browser, assets, files, runtime):
    server, origin, control = serve(assets, files, assetBackground=False); context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors = start(context, origin, runtime)
        control['fail']['Area/Kitchen.env'] = 404; native(page, REQUEST, 'Kitchen')
        line = until(page, errors, lambda: page.evaluate(LINE) == 'The game was updated - reload this page.' and page.evaluate(LINE), 'the update line', 60)
        at = held(page, errors); assert at[1] == 'Adoption Center', at
        # The player reloads: the new page starts (here on the same bundle, served again) and plays.
        control['fail'].clear(); page.close()
        page, errors = start(context, origin, runtime); native(page, REQUEST, 'Kitchen'); arrived(page, errors, 'Kitchen')
        return {'line': line, 'heldAt': at}
    finally:
        context.close(); server.shutdown(); server.server_close()


def cache(browser, assets, files, runtime):
    server, origin, control = serve(assets, files, assetBackground=False); context = browser.new_context(viewport={'width': 1200, 'height': 900})
    names = {value: key for key, value in files.items()}
    try:
        page, errors = start(context, origin, runtime)
        native(page, "R=>{void R.owners.assets.downloadAll();return true;}")
        until(page, errors, lambda: native(page, STORE)['complete'], 'the download of everything', 600)
        first = len(control['asked'])
        damaged = page.evaluate("""async([name,kitchen,beach])=>{const cache=await caches.open(name),keys=await cache.keys(),find=file=>keys.find(k=>k.url.split('?')[0].endsWith('/'+file));
            const out={};for(const [label,file,keepMark] of [['kitchen',kitchen,true],['beach',beach,false]]){const key=find(file);if(!key)return{missing:label};const response=await cache.match(key),bytes=new Uint8Array(await response.arrayBuffer()),headers=new Headers(response.headers);
              if(keepMark){await cache.put(key,new Response(bytes.slice(0,bytes.length>>1),{headers}));}else{headers.delete('X-Petz-Verified-Sha256');for(let i=0;i<bytes.length;i+=2)bytes[i]^=0x5a;await cache.put(key,new Response(bytes,{headers}));}
              out[label]=bytes.length;}return out;}""", [CACHE, names['Area/Kitchen.env'], names['Area/Beach.env']])
        assert 'missing' not in damaged, damaged
        page.close(); page, errors = start(context, origin, runtime)
        for scene in ('Kitchen', 'Beach'):
            native(page, REQUEST, scene); arrived(page, errors, scene)
        again = control['asked'][first:]
        assert 'Area/Kitchen.env' in again and 'Area/Beach.env' in again, again
        marks = page.evaluate("""async([name,files])=>{const cache=await caches.open(name),keys=await cache.keys();return Promise.all(files.map(async file=>{const key=keys.find(k=>k.url.split('?')[0].endsWith('/'+file)),r=key&&await cache.match(key);return r?[r.headers.get('X-Petz-Verified-Sha256'),(await r.arrayBuffer()).byteLength]:null;}));}""", [CACHE, [names['Area/Kitchen.env'], names['Area/Beach.env']]])
        assert [mark and mark[0] for mark in marks] == [names['Area/Kitchen.env'][:64], names['Area/Beach.env'][:64]] and [mark[1] for mark in marks] == [damaged['kitchen'], damaged['beach']], marks
        return {'damaged': damaged, 'fetchedAgain': sorted(set(again))}
    finally:
        context.close(); server.shutdown(); server.server_close()


def two_tabs(browser, assets, files, runtime):
    server, origin, control = serve(assets, files, assetBackground=False); context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        (one, errors_one), (two, errors_two) = start(context, origin, runtime), start(context, origin, runtime)
        native(one, REQUEST, 'Kitchen'); native(two, REQUEST, 'Kitchen')
        a, b = arrived(one, errors_one, 'Kitchen'), arrived(two, errors_two, 'Kitchen')
        native(two, REQUEST, 'Beach'); arrived(two, errors_two, 'Beach'); native(one, REQUEST, 'Beach'); arrived(one, errors_one, 'Beach')
        return {'waits': [a['waits'], b['waits']], 'kitchenRequests': control['asked'].count('Area/Kitchen.env'), 'beachRequests': control['asked'].count('Area/Beach.env')}
    finally:
        context.close(); server.shutdown(); server.server_close()


def save_data(browser, assets, files, runtime):
    out = {}
    for label, saving in (('plain', False), ('saveData', True)):
        server, origin, control = serve(assets, files); context = browser.new_context(viewport={'width': 1200, 'height': 900})
        try:
            if saving:
                # navigator.connection.saveData: the DevTools override where the browser has one (it reaches the game
                # worker), else a getter on the page, which the main runtime reads.
                probe = context.new_page(); session = context.new_cdp_session(probe)
                try: session.send('Emulation.setDataSaverEnabled', {'dataSaverEnabled': True}); out['override'] = 'devtools'
                except Exception: out['override'] = 'page getter'
                probe.close()
                context.add_init_script("try{Object.defineProperty(NetworkInformation.prototype,'saveData',{get:()=>true});}catch{}")
            page, errors = start(context, origin, runtime)
            if saving:
                where = native(page, "(R,C,G)=>G.navigator.connection?.saveData")
                if where is not True:
                    out[label] = {'skipped': 'Save-Data cannot be emulated where the game runs (' + runtime + ' runtime): ' + json.dumps(where)}; continue
                page.wait_for_timeout(9000); store = native(page, STORE)
                assert store['enabled'] is False and store['background'] == 'idle' and store['onDevice'] == [], store
            else:
                store = until(page, errors, lambda: (lambda s: s['background'] in ('loading', 'complete') and len(s['onDevice']) >= 2 and s)(native(page, STORE)), 'the background queue', 120)
                assert store['enabled'] is True, store
            out[label] = {'enabled': store['enabled'], 'background': store['background'], 'onDevice': len(store['onDevice'])}
        finally:
            context.close(); server.shutdown(); server.server_close()
    return out


def all_url(browser, assets, files, runtime):
    server, origin, control = serve(assets, files, assetBackground=False); context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors = start(context, origin, runtime, 'assets=all')
        # A bundle whose rooms travel as JPEG XL forms has a store of mode all: it rebuilds a room's form when entered.
        forms = any('jxl' in row for row in json.loads((ASSET_ROOT / 'native-application' / 'manifest.json').read_text(encoding='utf-8'))['bytes']['files'])
        mode = native(page, 'R=>R.owners.assets?.mode??null'); assert mode == ('all' if forms else None), mode
        missing = sorted(set(files.values()) - set(control['asked'])); assert not missing, missing
        asked = len(control['asked']); native(page, REQUEST, 'Kitchen')
        until(page, errors, lambda: native(page, AREA) == 'Kitchen' and page.evaluate(LINE) is None, 'the arrival at Kitchen')
        assert len(control['asked']) == asked, control['asked'][asked:]
        return {'byteFilesBeforeTheStart': asked}
    finally:
        context.close(); server.shutdown(); server.server_close()


SCENARIOS = {'offline': offline, 'gone': gone, 'cache': cache, 'two-tabs': two_tabs, 'save-data': save_data, 'all-url': all_url}


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--scenario', action='append', choices=list(SCENARIOS))
    args = parser.parse_args()
    assets = load_project_assets()
    manifest = json.loads((ASSET_ROOT / 'native-application' / 'manifest.json').read_text(encoding='utf-8'))
    # A byte file that travels as its JPEG XL form is that form here: asked for, failed and kept in its place.
    files = {row.get('jxl', row)['file']: row['name'] for row in manifest['bytes']['files']}
    assert '@heads' in files.values(), 'the bundle has no head-row copies: rooms would load everything'
    with sync_playwright() as p:
        for name in args.scenario or list(SCENARIOS):
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: print(json.dumps({name: SCENARIOS[name](browser, assets, files, args.runtime)}), flush=True)
            finally: browser.close()
    print(f'Asset delivery failures ({args.runtime} runtime): {", ".join(args.scenario or list(SCENARIOS))} passed.')


if __name__ == '__main__':
    main()
