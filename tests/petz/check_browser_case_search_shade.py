"""The Case search darkens with the game picture.

The search must not glow when a popup darkens the screen (the Certificate of Birth).
The darkening is the game's own: the Area's day/night backdrop fade (4ad7c0) sets the renderer's
brightness (+b8) and each frame publication (48e350) applies it to the whole game picture
through 43e770 (one of nine levels, a byte shift transform). The search's button (browser-case-search.js,
a port addition) is drawn in the Case's picture, so 43e770 shades it with the game; its field gets the
same level with that frame and the same byte transform as an SVG table filter.
Real input on the production page, isolated storage, both built test cats:
the cheat service's Love and Make pregnant, then Cheat Options' Finish current pregnancy; the game takes the mother to
the Nursery and shows the Certificate of Birth (dialog 188); the fade runs on behind it, as in
the original (its modal loop still dispatches WM_TIMER). At the first dark level in the Nursery the check stops
the game timer and samples the still picture (the certificate, if up, hidden for the samples only):
- the level the game last applied (global 6443bc) is below full brightness;
- each button pixel is its full-brightness colour (sampled in the Family Room before the
  birth) through that level's byte transform, within 1 per channel;
- a patch of the Case beside the button (game pixels) is its colour after the fade through the
  same transform, within 1;
after the names are given and the fade ends the level is full and the button is its bright
colour again. Default worker runtime; --runtime main runs the same input on the main thread."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_kitchen_cabinet_door import decode_png
from tests.petz.built_pets import names, pet_files_named, newborn_names
from tests.petz.native_application_context import native, application_worker, pair_cheat

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'search-dim'
FIXTURE = '/tests/petz/native-browser-cheat-fixture.js'
CHEATS = 'R=>R.cheatOptions.snapshot()'
# The level the game last applied to its picture and the one the search shows, as level indices (8 = full).
LEVEL = r"""async R=>{const {nativeSurfaceBrightnessIndex,NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS:t}=await import('/petz/native-surface-brightness.js'),w=R.owners.world,i=nativeSurfaceBrightnessIndex(w.global6443bc|0);
 return{game:i,search:w.nativeCaseSearch.level(),table:Array.from(t[i<0?8:i])};}"""
BUTTON = "()=>{const b=document.querySelector('[data-case-search-button=true]'),r=b.getBoundingClientRect(),root=b.closest('[data-case-search=true]');return{rect:[r.left,r.top,r.right,r.bottom],hidden:root.hidden,filter:getComputedStyle(b).filter};}"
SKIP = 'R=>{const s=R.owners.world.global66ab54?.execution;return s?[s.field140,s.field144,s.field148,s.field14c]:null;}'


from tests.petz.native_manual_close import request_close

def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        for name in ((names()['maleCat']), (names()['femaleCat'])):
            page.locator('input[type=file]').set_input_files({'name': name + '.pet', 'mimeType': 'application/octet-stream', 'buffer': pet_files_named('maleCat', 'femaleCat')[name].read_bytes()})
            page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        request_close(page); alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000)
        alert.get_by_role('button', name='Yes', exact=True).click(); poll("()=>entryModule.applicationSession.snapshot().phase==='closed'", timeout=180); page.close()
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        nat = lambda expression, arg=None: native(page, expression, arg, fixtures=FIXTURE)

        def settled(kind='cheat'):
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'", kind, timeout=300)
        def panel(kind='cheat'):
            menu(page, '^' + kind.title() + ' Options'); node = page.locator(f'[data-browser-options="{kind}"]'); node.wait_for(state='visible', timeout=60000); settled(kind); return node
        def dismiss(node): node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        def debug(label): node = panel('debug'); node.get_by_role('button', name=label, exact=True).click(); settled('debug'); dismiss(node)
        def act(node, label): node.get_by_role('button', name=label, exact=True).click(); settled()
        def choose(node, label, value): node.get_by_label(label, exact=True).select_option(str(value))
        def wait_native(expression, arg=None, timeout=600):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                if errors: raise RuntimeError('\n'.join(errors))
                if nat(expression, arg): return
                page.wait_for_timeout(200)
            raise AssertionError(expression)
        def take_out(name):
            pet = next(r for r in nat('(R,C)=>C.inspectCheats(R)')['rows'] if r['name'] == name)
            slot = native(page, """R=>{const{world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
            page.mouse.move(slot['x'], slot['y']); page.mouse.down(); t = tick(); poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', t + 2); page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null"); page.locator(f'[data-native-popup=true] [data-command-id="{pet["id"]}"]').click()
            wait_native('(R,C,G,name)=>C.inspectCheats(R).pets.some(p=>p.name===name)', name, timeout=240)
        def pixels(rect):
            png = decode_png(page.screenshot())
            return {(x, y): png[y][x] for y in range(int(rect[1]) + 1, int(rect[3]) - 1) for x in range(int(rect[0]) + 1, int(rect[2]) - 1)}

        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        take_out((names()['maleCat'])); take_out((names()['femaleCat']))
        page.mouse.move(5, 5); poll("()=>{const r=document.querySelector('[data-case-search=true]');return r&&!r.hidden;}")
        level = nat(LEVEL); assert level['game'] == 8 and level['search'] == 8, level
        before = page.evaluate(BUTTON); assert before['filter'] == 'none', before
        bright = pixels(before['rect'])
        debug('Pause'); ids = {r['name']: r['id'] for r in native(page, CHEATS)['pets']}
        # Love and Make pregnant have no button in the window; the cheat service takes them (pair_cheat) while the
        # window is open, as their buttons did, and Refresh shows the window the pregnancy.
        cheat = panel(); choose(cheat, 'Pet', ids[(names()['femaleCat'])])
        for action in ('love', 'make-pregnant'): pair_cheat(page, action, ids[(names()['femaleCat'])], ids[(names()['maleCat'])])
        act(cheat, 'Refresh'); act(cheat, 'Finish current pregnancy'); dismiss(cheat); debug('Resume')
        certificate = page.locator('[role=dialog][data-native-dialog-id="188"]')
        # The Nursery fade keeps running while the certificate is up, as in the original (its DialogBox
        # modal loop still dispatches WM_TIMER and 4129f0 runs outside 402f30), so the check stops the
        # game timer at the first dark level in the Nursery, samples the still picture (the certificate hidden if it
        # is already up) and starts the timer again.
        HIDE = "v=>{const d=document.querySelector('[role=dialog][data-native-dialog-id=\"188\"]');if(d)d.style.visibility=v;}"
        samples = []; until = time.monotonic() + 900
        while time.monotonic() < until:
            if errors: raise RuntimeError('\n'.join(errors))
            first = nat(LEVEL)
            if first['game'] not in (8, -1) and not page.evaluate(BUTTON)['hidden'] and native(page, AREA) == 'Nursery': native(page, 'R=>R.stop()'); break
            page.wait_for_timeout(20)
        else:
            raise AssertionError('no dark level during the Nursery fade')
        first = nat(LEVEL); now = page.evaluate(BUTTON); page.evaluate(HIDE, 'hidden')
        page.wait_for_timeout(500); r = now['rect']; patch = [r[0], r[3] + 4, r[2], r[3] + 16]
        got, game = pixels(r), pixels(patch); second = nat(LEVEL)
        page.screenshot(path=str(OUT / f'shade-certificate-{runtime}.png')); page.evaluate(HIDE, '')
        samples.append(first['game'])
        assert first['game'] < 8 and first['game'] == second['game'] == first['search'] == second['search'] and now['rect'] == page.evaluate(BUTTON)['rect'], (first, second, now)
        table = first['table']; native(page, 'R=>R.start()')
        certificate.wait_for(state='visible', timeout=900000)
        assert native(page, AREA) == 'Nursery'
        shift = (int(r[0]) - int(before['rect'][0]), int(r[1]) - int(before['rect'][1]))
        expect = {(x + shift[0], y + shift[1]): tuple(table[c] for c in v) for (x, y), v in bright.items()}
        keys = [k for k in got if k in expect]
        off = [k for k in keys if max(abs(a - b) for a, b in zip(got[k], expect[k])) > 1]
        assert len(keys) >= 300 and not off, ('button pixels shaded as the game', len(keys), off[:5], [(got[k], expect[k]) for k in off[:5]])
        result['certificate'] = {'level': first['game'], 'filter': now['filter'], 'buttonPixels': len(keys), 'levelsSeen': samples}
        print(json.dumps({'stage': 'certificate', 'runtime': runtime, **result['certificate']}), flush=True)

        # Names given: the fade ends at full brightness and the button is bright again.
        for i, key in enumerate(('1197', '1393', '1394', '1395')):
            field = certificate.locator(f'[data-native-control-id="{key}"]')
            if field.count() and field.is_enabled(): field.fill(newborn_names()[i])
        certificate.locator('[data-native-control-id="1"]').click(); certificate.wait_for(state='detached', timeout=60000)
        wait_native('async R=>{const {nativeSurfaceBrightnessIndex}=await import("/petz/native-surface-brightness.js"),w=R.owners.world;return nativeSurfaceBrightnessIndex(w.global6443bc|0)===8&&w.nativeCaseSearch.level()===8;}', timeout=300)
        page.wait_for_timeout(1000)
        after = page.evaluate(BUTTON); assert after['filter'] == 'none' and not after['hidden'], after
        # The Case may still have been settling into the Nursery at the dark sample (the world ran on
        # behind the certificate), so the bright samples are matched by their offset from the button.
        a = after['rect']; move = (int(a[0]) - int(r[0]), int(a[1]) - int(r[1])); ashift = (shift[0] + move[0], shift[1] + move[1])
        lit, case = pixels(a), pixels([patch[0] + move[0], patch[1] + move[1], patch[2] + move[0], patch[3] + move[1]])
        back = [k for k in lit if (k[0] - ashift[0], k[1] - ashift[1]) in bright]
        unlit = [k for k in back if lit[k] != bright[(k[0] - ashift[0], k[1] - ashift[1])]]
        if len(back) < 300 or unlit: page.screenshot(path=str(OUT / f'shade-after-failure-{runtime}.png'))
        assert len(back) >= 300 and not unlit, ('the button is bright again', len(back), len(unlit), after, [(k, lit[k], bright[(k[0] - ashift[0], k[1] - ashift[1])]) for k in unlit[:5]])
        gk = [k for k in game if (k[0] + move[0], k[1] + move[1]) in case]
        goff = [k for k in gk if max(abs(x - table[y]) for x, y in zip(game[k], case[(k[0] + move[0], k[1] + move[1])])) > 1]
        assert len(gk) >= 100 and not goff, ('the Case beside the button was shaded by the same transform', len(gk), [(game[k], case[(k[0] + move[0], k[1] + move[1])]) for k in goff[:5]])
        page.screenshot(path=str(OUT / f'shade-after-{runtime}.png'))
        result['after'] = {'gamePixels': len(gk), 'filter': after['filter']}
        print(json.dumps({'stage': 'after', 'runtime': runtime, **result['after']}), flush=True)
        assert not errors, errors
        print(json.dumps(result), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'skipPregame': True, 'fps': 60})

    class Handler(base):
        def log_message(self, *args):
            pass

        def do_GET(self):
            if self.path.split('?')[0] != FIXTURE: return super().do_GET()
            body = (ROOT / 'tests/petz/native-browser-cheat-fixture.js').read_bytes(); self.send_response(200)
            self.send_header('Content-Type', 'text/javascript; charset=utf-8'); self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        OUT.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
