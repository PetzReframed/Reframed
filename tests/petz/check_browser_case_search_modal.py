"""The Case search sits in the game picture's layer, under every window over the game.

The search must not glow when a popup darkens the screen. The
search (browser-case-search.js, a port addition) is drawn in the game window's client over
the game canvas; any window, menu or panel drawn over the game must also be drawn over the
search, so whatever covers or darkens the game covers or darkens the search alike. Real
input on the production page, empty roster, the Family Room with the Case open:
- General Options (a modal original dialog), the "File > Exit" confirmation (a modal
  <dialog>), Help Topics (the help viewer) and the Options menu are each opened. A test
  backdrop (#0008) is given to the window's own layer (the dialog overlay, the message box's
  ::backdrop, the help viewer's layer; the shipped layers are transparent, as the original
  dialogs do not dim the game): the search button's pixels must darken by the same factor as
  the game's own pixels. The Options menu's panel is moved over the button: the button's
  centre must hit the panel, not the button;
- while a modal window is up, a click on the button does nothing (the field stays hidden):
  the modal layer takes the pointer;
- after each window closes, the button is as bright as before and a click opens the field.
Default worker runtime; --runtime main runs the same input on the main thread."""
import argparse, json, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, menu, open_general
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_help_menu import help_menu
from tests.petz.check_browser_native_kitchen_cabinet_door import decode_png

OUT = 'local/search-dim'
# The button's rectangle and its centre's topmost element, the field, and a wallpaper patch of the game
# client (its top-left corner, under no window), all in page pixels.
PLACE = r"""()=>{const button=document.querySelector('[data-case-search-button=true]'),field=document.querySelector('[data-case-search-field=true]'),root=button.closest('[data-case-search=true]'),
 client=root.parentElement.getBoundingClientRect(),r=button.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
 return{button:[r.left,r.top,r.right,r.bottom],hit:hit===button||button.contains(hit)?'button':hit?.closest('[role=menu]')?'menu':hit?(hit.getAttribute('role')||hit.tagName):null,hidden:root.hidden,field:field.getClientRects().length>0,
  wall:[client.left+8,client.top+8,client.left+48,client.top+28]};}"""
# A test backdrop on a window's own layer (the shipped layers are transparent); undone by UNDIM.
DIM = r"""s=>{const e=s==='dialog'?null:document.querySelector(s);if(e){window.caseDim=[e,e.style.background];e.style.background='#0008';return true;}
 const sheet=new CSSStyleSheet();sheet.replaceSync('dialog::backdrop{background:#0008 !important}');document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];window.caseDim=[sheet];return true;}"""
UNDIM = r"""()=>{const d=window.caseDim;if(!d)return;if(d.length===2)d[0].style.background=d[1];else document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==d[0]);window.caseDim=null;}"""
# The rectangle of the open window(s) over the game: a sample point inside it shows the window, not the game.
COVER = r"""s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];})"""


from tests.petz.native_manual_close import request_close

def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=600)
        place = lambda: page.evaluate(PLACE)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room'); wait(20)
        assert native(page, AREA) == 'Family Room'
        poll("()=>{const r=document.querySelector('[data-case-search=true]');return r&&!r.hidden;}")
        page.mouse.move(5, 5); wait(4)

        def light(place_):
            """Each pixel of the button and of the wallpaper patch, by page position."""
            png = decode_png(page.screenshot())
            pixels = lambda r: {(x, y): png[y][x] for y in range(int(r[1]) + 1, int(r[3]) - 1) for x in range(int(r[0]) + 1, int(r[2]) - 1)}
            return pixels(place_['button']), pixels(place_['wall'])

        def compare(now, before, skip=()):
            """The game's darkening factor (wallpaper, by mean) and the share of button pixels (under no
            open window) that are their bright colour times that factor, within 4 per channel."""
            (b, w), (b0_, w0_) = now, before
            factor = sum(map(sum, w.values())) / sum(map(sum, w0_.values()))
            keep = [k for k in b if not any(c[0] <= k[0] < c[2] and c[1] <= k[1] < c[3] for c in skip)]
            match = sum(all(abs(v - u * factor) <= 4 for v, u in zip(b[k], b0_[k])) for k in keep)
            return factor, match / max(1, len(keep)), len(keep)

        base = place(); assert base['hit'] == 'button' and not base['field'], base
        bright = light(base)
        result['base'] = {'button': base['button'], 'wall': base['wall']}

        def bright_and_clickable(label):
            p = place(); assert p['hit'] == 'button' and not p['field'] and p['button'] == base['button'], (label, p)
            factor, share, n = compare(light(p), bright)
            assert abs(factor - 1) <= 0.02 and share >= 0.98, (label, factor, share, n)
            page.mouse.click((p['button'][0] + p['button'][2]) / 2, (p['button'][1] + p['button'][3]) / 2); wait(3)
            assert place()['field'], (label, 'the button opens the field again')
            page.keyboard.press('Escape'); wait(3); assert not place()['field'], label

        def dimmed(label, layer, window, modal):
            """The window is open: with a test backdrop on its layer the button darkens as the game does."""
            p = place(); covered = page.evaluate(COVER, window)
            if modal: assert p['hit'] != 'button', (label, p)
            page.evaluate(DIM, layer); page.wait_for_timeout(200)
            factor, share, n = compare(light(p), bright, covered); page.evaluate(UNDIM)
            assert n >= 20, (label, 'button pixels under no window', n, covered)
            ratio = {'game': factor, 'buttonPixelsDimmedAlike': share, 'pixels': n}
            assert factor < 0.7 and share >= 0.9, (label, ratio)
            if modal:
                # A modal window holds the world still (no updates), so wait in time.
                page.mouse.click((p['button'][0] + p['button'][2]) / 2, (p['button'][1] + p['button'][3]) / 2); page.wait_for_timeout(1000)
                assert not place()['field'], (label, 'a click through the modal layer reached the button')
            page.screenshot(path=f'{OUT}/{label}-{runtime}.png')
            result[label] = {**ratio, 'hit': p['hit']}
            print(json.dumps({'stage': label, 'runtime': runtime, **result[label]}), flush=True)

        # General Options: a modal original dialog over the game (its layer is the dialog's parent).
        dialog = '[data-native-dialog-id="128"]'
        open_general(page); page.wait_for_timeout(500)
        page.evaluate("s=>{window.caseLayer=document.querySelector(s).parentElement;window.caseLayer.dataset.caseTestLayer='true';}", dialog)
        # The window opens over the whole search button: it is moved to the button's right, so some of the button's
        # pixels lie under no window (the modal layer still covers the screen and takes the click).
        page.evaluate("([s,b])=>{const d=document.querySelector(s),r=d.getBoundingClientRect();d.style.left=`${(parseFloat(getComputedStyle(d).left)||0)+Math.max(0,b[2]+8-r.left)}px`;}", [dialog, base['button']])
        page.wait_for_timeout(200)
        dimmed('general-options', '[data-case-test-layer=true]', f'{dialog},{dialog} [data-port-general-options]', True)
        page.locator(f'{dialog} [data-native-control-id="2"]').click(); page.locator(dialog).wait_for(state='detached', timeout=60000); wait(4)
        bright_and_clickable('general-options-closed')

        # The "File > Exit" confirmation (a modal <dialog> in the top layer): No keeps the game.
        request_close(page)
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        dimmed('message-box', 'dialog', '[role=alertdialog]', True)
        alert.get_by_role('button', name='No', exact=True).click(); alert.wait_for(state='detached', timeout=60000); wait(4)
        bright_and_clickable('message-box-closed')

        # Help Topics: the help viewer's layer over the game (not modal: the game stays usable).
        help_menu(page, r'^Help\.\.\.$'); page.locator('[data-help-topics=true]').wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        dimmed('help', '[data-help-viewer=true]', '[data-help-viewer=true] .nd-window', False)
        page.locator('[data-help-viewer] .nd-close:visible').first.click(); wait(4)
        bright_and_clickable('help-closed')

        # The Options menu: its panel, moved over the button, is drawn over it and takes its centre.
        page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
        panel = page.locator('[role=menu]').first; panel.wait_for(state='visible')
        page.evaluate("""b=>{const p=[...document.querySelectorAll('[role=menu]')].find(e=>e.getClientRects().length),o=p.offsetParent.getBoundingClientRect();
         p.style.left=`${b[0]-o.left-20}px`;p.style.top=`${b[1]-o.top-10}px`;}""", base['button'])
        p = place(); page.screenshot(path=f'{OUT}/options-menu-{runtime}.png')
        assert p['hit'] == 'menu', ('the Options menu is drawn over the search button', p)
        result['options-menu'] = {'hit': p['hit']}; print(json.dumps({'stage': 'options-menu', 'runtime': runtime, 'hit': p['hit']}), flush=True)
        page.keyboard.press('Escape'); poll("()=>![...document.querySelectorAll('[role=menu]')].some(e=>e.getClientRects().length)"); wait(4)
        bright_and_clickable('options-menu-closed')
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

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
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
    import os; os.makedirs(OUT, exist_ok=True)
    main()
