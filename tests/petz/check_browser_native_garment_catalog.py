"""Take every garment the Salon's closet offers, drop it on the floor and check it lies there.

Serves the private every-garment bundle (python -m tests.petz.prepare_native_garment_candidate) with its
module overlays, on the production page with fresh browser storage and no pets. The check starts
through the Intro, travels to the Salon through the Case's Go To button and reads the closet's
list (LoadClotData 4e6670): it must be exactly the modules whose catalog row has bit 2 of +314: the
180 original ones and the nine earlier-game garments.
Then, a view of 15 cells at a time (the closet scrolled with real presses of its buttons), it
presses each cell (a new garment on the cursor, Sprite_CClo RunClicks 4e5bf0), carries the garment
to open floor and releases it (RunClicksDropped: DropOnPet finds no pet, so ToySprite's or
ToySprite3D's release). Each garment must then be constructed as its module's class, lie still in
the Salon (its rectangle unchanged over 10 updates, inside the room), a flat one with its strip, a
More one with its Clothes model wearing its dog version when it has one. Options > Cleanup must
then delete them all. Finally the game is closed with no native owner left.

    python tests/petz/check_browser_native_garment_catalog.py [--runtime main|worker] [--published]
"""
import argparse, json, re, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_cleanup import confirm_cleanup
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_dressing import PAGE, CLOSET, module_of
from tests.petz.prepare_native_garment_candidate import DEFAULT_DESTINATION, saved_overlays, candidate_rows, served
from tests.petz.native_candidate_bundle import SHARED_BUNDLE, require_complete

ROOT = Path(__file__).resolve().parents[2]
GARMENTS = """async R=>{const g=await import('/petz/native-garment-sprite.js'),L=await import('/petz/native-lnz-clothing-construction.js');""" + PAGE + """
 const {world,manager}=R.owners,area=world.global66a820;
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{return a&&a.execution.field0?.module?.container?.startsWith('Clothes/');}catch(e){return false;}}).map(a=>{
  const s=a.execution,module=s.field0.module.container;let deleted;try{deleted=s.flag1c8&255;}catch(e){return{module,freed:true};}
  const kind=g.nativeGarmentKind(s.field0),c=g.nativeGarmentClot(a),rect=[s.field140,s.field144,s.field148,s.field14c];
  const row={module,kind,deleted,held:s.field3c38===world.global66a338,inArea:s.field3b64===area,rect,point:page(Math.trunc((rect[0]+rect[2])/2),Math.trunc((rect[1]+rect[3])/2)),dog:c.dog.field4,cat:c.cat.field4,table:s.field0.rva};
  if(kind==='more'){const m=s.field3c9c;row.model=!!m;row.added=m?L.nativeLnzClothingAllocationView(m.field3218).field10:null;}
  else{const f=s.field3c24;row.film=!!f;row.frame=f?f.field112:null;}
  return row;});}"""
HELD = "R=>{const {world,manager}=R.owners;return manager.actors.slice(0,manager.actorCount).some(a=>{try{return a&&a.execution.field0?.module?.container?.startsWith('Clothes/')&&a.execution.field3c38===world.global66a338;}catch(e){return false;}});}"
# Open floor in client coordinates: right of the Case, left of and below the shelves.
SPOTS = [(x, y) for y in (500, 590, 680) for x in (380, 450, 520, 590, 660)]


from tests.petz.native_manual_close import request_close

def listed_modules():
    """The modules whose closet row exists: the catalog record's +314 bit 2, exactly those with an _Away strip."""
    return sorted(r['container'] for r in candidate_rows() if any(x['type'] == 'SPR' and x['name'].endswith('_AWAY') for x in r['resources']))


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); out = {'runtime': runtime}
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count(): notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        page.get_by_role('button', name='Run', exact=True).click()
        intro, until = [], time.monotonic() + 240
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            if state['phase'] == 'playing' and state['tick'] >= 20: break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in intro:
                    intro.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(): button.click(); break
            page.wait_for_timeout(100)
        assert ('worker' if application_worker(page) else 'main') == runtime
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Salon'); ticks(40)
        closet = native(page, CLOSET)
        listed = [module_of(p) for p in closet['paths']]
        assert sorted(listed) == listed_modules() and len(listed) == 189, listed
        out['listed'] = len(listed)
        spots = native(page, "R=>{" + PAGE + "return " + json.dumps(SPOTS) + ".map(([x,y])=>page(x,y));}")
        seen, results = set(), {}

        def scroll(target):
            for _ in range(40):
                now = native(page, CLOSET)['scroll']
                if now == target: return
                button = native(page, CLOSET)['buttons'][0 if now > target else 1]
                page.mouse.move(button['x'], button['y']); page.mouse.down()
                for _ in range(400):
                    ticks(1); later = native(page, CLOSET)['scroll']
                    if (later - target) * (now - target) <= 0: break
                page.mouse.up(); ticks(2)
            raise AssertionError({'scroll': native(page, CLOSET)['scroll'], 'target': target})

        # Views five columns apart, the last at the closet's last column: the closet stops where the last garment shows
        # (Reframed correction of 2026-11-11, original-game/bug-fixes.md "The clothes closet scrolls into empty shelves"), so that view
        # repeats columns already seen and only its new garments are taken.
        last = max(0, (len(listed) + 2) // 3 - 5)
        for target in sorted({min(column, last) for column in range(0, (len(listed) + 2) // 3, 5)}):
            scroll(target)
            cells = [c for c in native(page, CLOSET)['cells'] if module_of(c['path']) not in seen]
            assert len(cells) == min(15, len(listed) - len(seen)), (target, cells)
            for cell, spot in zip(cells, spots):
                module = module_of(cell['path'])
                for attempt in range(4):
                    page.mouse.move(cell['point']['x'], cell['point']['y']); ticks(2); page.mouse.down(); ticks(3)
                    if native(page, HELD): break
                    page.mouse.up(); ticks(16)  # the cell's 14-update cooldown
                assert native(page, HELD), (module, native(page, GARMENTS))
                for step in range(1, 9):
                    page.mouse.move(cell['point']['x'] + (spot['x'] - cell['point']['x']) * step / 8, cell['point']['y'] + (spot['y'] - cell['point']['y']) * step / 8); ticks(1)
                page.mouse.up(); ticks(3); seen.add(module)
            ticks(60)
            first = {g['module']: g for g in native(page, GARMENTS) if not g.get('freed') and g['deleted'] == 0}
            ticks(10)
            second = {g['module']: g for g in native(page, GARMENTS) if not g.get('freed') and g['deleted'] == 0}
            for cell in cells:
                module = module_of(cell['path']); g = second.get(module)
                assert g and not g['held'] and g['inArea'], (module, g)
                r = g['rect']
                assert r == first[module]['rect'] and r[2] > r[0] and r[3] > r[1] and r[0] < 1024 and r[2] > 0 and r[1] < 768 and r[3] > 0, (module, first[module], g)
                assert g['dog'] + g['cat'] > 0, g
                if g['kind'] == 'more': assert g['model'] and g['added'] == (1 if g['dog'] else 0), g
                else: assert g['kind'] == 'flat' and g['film'], g
                results[module] = {k: g[k] for k in ('kind', 'rect', 'dog', 'cat', 'table')}
            page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
            page.get_by_role('menuitem', name=re.compile(r'^Clean', re.I)).click()
            confirm_cleanup(page)
            ticks(20)
            left = [g for g in native(page, GARMENTS) if not g.get('freed') and g['deleted'] == 0]
            assert not left, left
            print(json.dumps({'stage': 'view', 'runtime': runtime, 'scroll': target, 'garments': [module_of(c['path']) for c in cells]}), flush=True)
        assert sorted(results) == sorted(listed), sorted(results)
        out['lying'] = len(results)
        out['kinds'] = {k: sum(r['kind'] == k for r in results.values()) for k in ('flat', 'more')}
        request_close(page); until = time.monotonic() + 180
        while page.evaluate('entryModule.applicationSession.snapshot().phase') != 'closed':
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            alert = page.get_by_role('alertdialog')
            if alert.count(): alert.get_by_role('button', name='Yes', exact=True).click()
            assert time.monotonic() < until, 'Close timeout'; page.wait_for_timeout(100)
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()) and closed['stack'] == {'frames': 0, 'bytes': 0} and closed['audio'] == {'interfaces': 0, 'comInitializations': 0}, closed
        out['closed'] = closed
        assert not errors, errors
        (ROOT / f'local/garment-catalog-{runtime}.json').write_text(json.dumps(results, indent=1))
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--published', action='store_true', help='serve the published bundle (build/resources/petz/native-application) with no overlays, once the candidate is published')
    args = parser.parse_args()
    # Without --published the shared bundle is served once its garment packet names every candidate garment (served()).
    if not args.published: args.published = served()[0] == SHARED_BUNDLE
    if not args.published: require_complete(DEFAULT_DESTINATION, 'python -m tests.petz.prepare_native_garment_candidate')
    overlays = {} if args.published else saved_overlays()
    base = handler_for(load_project_assets(), application_bundle_root=ROOT / 'build/resources/petz/native-application' if args.published else DEFAULT_DESTINATION, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

        def do_GET(self):
            if self.path in overlays: self.send_data(200, overlays[self.path], 'text/javascript; charset=utf-8'); return
            super().do_GET()

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try: print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
