"""A bunny plays its own rabbit recordings (port assets) with PETZ_PIGS_BUNNIES on.

An isolated profile on this check's own server (default port 8118), switch on, main
and worker runtimes: Pick A Pet (4dddc0) puts a new Bunny into a free Adoption Center
slot, so the pet is made by the port's own adoption code, not read from a saved file.
XSoundPlay (48c040) then plays three of its rows on it: a kitten row (203,
ks_infant01) and an adult cat-voice row (146, lowcat_cooing01) must load and cache
BN_OINK01 and BN_OINK03 from Bunny.cat's port WAV rows (FindResource 442300 by file
stem), and a body-sound row (234, ct_lickgroom01) keeps its cat recording.
"""
import argparse
import json
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA
from tests.petz.check_browser_native_pigs_bunnies import CATALOG, SLOTS, press_adoption
from tests.petz.native_application_context import native

PLAY = """async (R, C, G, rows) => {
 const {createNativeSoundPlayback} = await import('/petz/native-sound-playback.js');
 const {nativeSoundCacheStorage} = await import('/petz/native-sound-cache-storage.js');
 const {nativePigBunnyBreed} = await import('/petz/native-pigs-bunnies.js');
 const {world} = R.owners, s = world.global66aacc.execution;
 const pet = [s.field3cf0, s.field3d00].find(p => p && nativePigBunnyBreed(world, p) === 'Bunny.cat');
 if (!pet) throw Error('no bunny in an adoption slot');
 const found = [], errors = [], findResource = world.findResource, report = world.reportSoundPlaybackError;
 world.findResource = function (module, name, type) { const r = findResource.call(this, module, name, type); found.push([name, type, r !== null && r !== 0]); return r; };
 world.reportSoundPlaybackError = function (code, detail) { errors.push([code, detail?.filename ?? detail?.message ?? null]); return report?.call(this, code, detail); };
 const out = [];
 try {
  for (const row of rows) {
   found.length = 0; errors.length = 0;
   createNativeSoundPlayback(pet, world).play(new Array(5), row, pet.execution, 0);
   const cache = nativeSoundCacheStorage(world.getNativeSoundMixerGlobals());
   const slots = cache.slots.slice(0, 80).filter(x => x.field120 !== null).map(x => ({name: x.field0, frequency: x.field12c}));
   out.push({row, found: found.filter(f => String(f[1]).toUpperCase() === 'WAV'), errors: [...errors], slots});
  }
 } finally { world.findResource = findResource; world.reportSoundPlaybackError = report; }
 return out;
}"""


def bunny_in_slot(page, poll, tick):
    catalog = native(page, CATALOG)
    assert any(r['name'] == 'Bunny' for r in catalog), [r['name'] for r in catalog]
    free = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
    assert free >= 0, 'No free Adoption Center slot'
    press_adoption(page, poll, tick, free); poll("()=>document.querySelector('[data-native-popup=true]')!==null")
    rows = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent])")
    command = next(c for c, label in rows if label == 'Bunny')
    page.locator(f'[data-native-popup="true"] [data-command-id="{command}"]').click()
    until = time.monotonic() + 120
    while time.monotonic() < until and not native(page, SLOTS)[free]: page.wait_for_timeout(200)
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 30)
    slot = native(page, SLOTS)[free]
    assert slot and slot['breed'] == 'Bunny', slot
    return slot


def check(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert native(page, AREA) == 'Adoption Center', native(page, AREA)
        slot = bunny_in_slot(page, poll, tick)
        result = native(page, PLAY, [203, 146, 234])
        assert not errors, errors
        by_row = {r['row']: r for r in result}
        for row, stem in ((203, 'BN_OINK01'), (146, 'BN_OINK03')):
            r = by_row[row]
            assert not r['errors'], r
            assert any(n.upper() == stem and ok for n, _, ok in r['found']), r
            assert any(s['name'].upper().endswith('\\' + stem + '.WAV') for s in r['slots']), r
        r = by_row[234]
        assert not r['errors'] and not any(f[0].upper().startswith('BN_') for f in r['found']), r
        assert any(s['name'].lower().endswith('ct_lickgroom01.wav') for s in r['slots']), r
        cached = sorted({s['name'] for x in result for s in x['slots'] if '\\BN_' in s['name'].upper()})
        print(json.dumps({'runtime': runtime, 'bunny': slot, 'cachedBunnyFiles': cached,
                          'found': {x['row']: x['found'] for x in result}}), flush=True)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--port', type=int, default=8118)
    parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'pigsBunnies': True})

    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', args.port), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    check(browser, f'http://127.0.0.1:{args.port}', runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()
    print('bunny sounds: accepted', flush=True)


if __name__ == '__main__':
    main()
