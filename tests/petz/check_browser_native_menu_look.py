"""Original look of the native popup menus on the production page, with real input.

Imports the test male cat, built through the port's adoption (tests/petz/built_pets.py), starts
through the original Intro and, in the Family Room, opens with real pointer input:
1. the Case's Pick A Pet popup (Case +2d8 4e3420 -> PFTrackPopupMenu 407cc0),
   rows 3000..3999 measured by DoWMMeasureItem 406b00 and drawn by
   DoWMDrawItem 406db0, the hovered pet's picture inside the menu;
2. the Case's Go To popup (menu 122 rebuilt by BuildGotoMenu 408db0, owner-drawn
   rows 11000..13999 drawn by DoWMDrawItemGotoMenu 407540) and its Custom
   Scenes submenu;
3. after travelling to the Adoption Center, its Pick A Pet breed popup
   (Sprite_Adpt 4dddc0, the same 407cc0 menu), led by the port's Random row.
Each state is saved as a screenshot in local/menu-look/ and the measured row
geometry, icon positions and colours are compared with the original metrics
(Windows Classic scheme; see browser-native-popup-platform.js). --capture-only
saves the screenshots and the measurements without asserting them."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, goto_row
from tests.petz.check_browser_native_goto import built_cat, AREA, SNAPSHOT, BUTTON, arrive

OUT = Path('local/menu-look')
CAT_FILE = None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
# A popup is shown (visibility) only once it is measured and placed.
SHOWN = "s=>{const p=document.querySelector(s);return !!p&&getComputedStyle(p).visibility==='visible';}"
CASE_SLOT = """R=>{const s=R.owners.world.global66ab54.execution;return[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null)??-1;}"""
ADOPTION_SLOT = """R=>{const a=R.owners.world.global66aacc.execution;return[0,1].find(i=>a['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}"""
# Geometry and computed colours of the open popup panels, in CSS pixels of the
# 1024x768 workspace (one CSS pixel is one original screen pixel).
MEASURE = """()=>{const game=document.querySelector('[aria-label="Petz game"]').getBoundingClientRect(),px=r=>({left:r.left-game.left,top:r.top-game.top,width:r.width,height:r.height});
 const panels=[...document.querySelectorAll('[data-native-popup],[data-native-submenu-panel]')];
 return panels.map(p=>{const cs=getComputedStyle(p),list=p.querySelector('[data-native-menu-rows]')??p;return{kind:p.dataset.nativeTrackPopup?'track':p.dataset.nativeSubmenuPanel?'submenu':'custom',box:px(p.getBoundingClientRect()),client:{top:p.clientTop,left:p.clientLeft,width:p.clientWidth,height:p.clientHeight},
  background:cs.backgroundColor,border:[cs.borderTopColor,cs.borderLeftColor,cs.borderBottomColor,cs.borderRightColor],borderWidth:[cs.borderTopWidth,cs.borderLeftWidth],boxShadow:cs.boxShadow,
  rows:[...list.children].map(e=>{const s=getComputedStyle(e),icon=e.querySelector('[data-menu-icon]'),picture=e.querySelector('[data-menu-picture]'),arrow=e.querySelector('[data-menu-arrow]'),box=x=>x?px(x.getBoundingClientRect()):null;
   return{tag:e.tagName,role:e.getAttribute('role'),id:e.dataset.commandId??null,text:e.textContent,disabled:!!e.disabled,highlighted:e.dataset.menuHighlight==='true',box:box(e),background:s.backgroundColor,color:s.color,font:s.font,textShadow:s.textShadow,opacity:s.opacity,text_at:[parseFloat(s.paddingLeft),parseFloat(s.paddingTop)],
    icon:box(icon),picture:box(picture),arrow:box(arrow)};})};});}"""


# Rendered colours: the screenshot is decoded in the page and sampled at
# workspace pixels [x, y].
DECODE = """async ([b64,points])=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),image=await createImageBitmap(new Blob([bytes],{type:'image/png'})),c=new OffscreenCanvas(image.width,image.height),g=c.getContext('2d');g.drawImage(image,0,0);
 return points.map(([x,y])=>[...g.getImageData(x,y,1,1).data.slice(0,3)]);}"""
MENU, HIGHLIGHT, WHITE, SHADOW, DARK = [212, 208, 200], [10, 36, 106], [255, 255, 255], [128, 128, 128], [64, 64, 64]
# The Adoption Center's Random row (NATIVE_ADOPTION_RANDOM_COMMAND, web/petz/native-adoption-pet-menu.js), as MEASURE reads it.
RANDOM = str(0xef01)


def screenshot(page, name, shots):
    path = OUT / name
    shots[name] = page.locator('[aria-label="Petz game"]').screenshot(path=str(path))
    return str(path)


def sample(png, page, points):
    import base64
    return page.evaluate(DECODE, [base64.b64encode(png).decode(), [[int(x), int(y)] for x, y in points]])


def frame_points(panel, f):
    b = panel['box']; l, t, r, bt = b['left'], b['top'], b['left'] + b['width'] - 1, b['top'] + b['height'] - 1
    return {'outerTopLeft': (l + 5, t), 'outerBottomRight': (r - 5, bt), 'innerTopLeft': (l + 5, t + 1), 'innerBottomRight': (r - 5, bt - 1), 'padding': (l + 5, t + f - 1)}


def verify(out, page):
    """Geometry and colours against WinMenu's original metrics (Windows Classic, 96 DPI)."""
    m, png = out['measure'], out['png']
    def panel(state, kind): return next(p for p in m[state] if p['kind'] == kind)
    def colours(state, points):
        names = list(points); values = sample(png[state], page, [points[n] for n in names]); return dict(zip(names, values))
    checks = {}
    # Go To: 407540 rows (text+0x29+2 average characters by 0x1d) in a 3 px Windows popup frame.
    goto = panel('goTo', 'track'); rows = [r for r in goto['rows'] if r['role'] == 'menuitem']; seps = [r for r in goto['rows'] if r['tag'] == 'HR']
    width = rows[0]['box']['width']
    assert goto['box']['width'] == width + 6 and goto['box']['height'] == sum(r['box']['height'] for r in goto['rows']) + 6, goto['box']
    assert all(r['box']['height'] == 29 and r['box']['width'] == width for r in rows), [r['box'] for r in rows]
    assert seps and all(r['box']['height'] == 9 for r in seps), seps
    for r in rows:
        assert r['icon'] and (r['icon']['left'] - r['box']['left'], r['icon']['top'] - r['box']['top']) == (3, 2), r
        assert r['text_at'] == [33, 8] and 'Tahoma' in r['font'] and '11px' in r['font'], r
    custom = next(r for r in rows if r['text'] == 'Custom Scenes'); assert custom['arrow'] and custom['arrow']['height'] == 7, custom
    # A grayed row: the current scene's (a browser shows no Desktop row, which the installed game greys).
    disabled = next(r for r in rows if r['disabled']); assert disabled['disabled'] and disabled['opacity'] == '1' and disabled['color'] == 'rgb(128, 128, 128)' and '255, 255, 255' in disabled['textShadow'], disabled
    c = colours('goTo', {**frame_points(goto, 3), 'separatorShadow': (seps[0]['box']['left'] + 20, seps[0]['box']['top'] + 4), 'separatorLight': (seps[0]['box']['left'] + 20, seps[0]['box']['top'] + 5), 'row': (rows[0]['box']['left'] + width - 3, rows[0]['box']['top'] + 2)})
    assert c == {'outerTopLeft': MENU, 'outerBottomRight': DARK, 'innerTopLeft': WHITE, 'innerBottomRight': SHADOW, 'padding': MENU, 'separatorShadow': SHADOW, 'separatorLight': WHITE, 'row': MENU}, c
    checks['goTo'] = {'width': goto['box']['width'], 'height': goto['box']['height'], 'rows': len(rows), 'separators': len(seps), **c}
    hover = panel('goToHover', 'track'); row = next(r for r in hover['rows'] if r['text'] == 'Adoption Center'); b = row['box']
    assert row['highlighted'] and row['color'] == 'rgb(255, 255, 255)', row
    c = colours('goToHover', {'boxTop': (b['left'] + 10, b['top']), 'boxLeft': (b['left'] + 1, b['top'] + 10), 'boxRight': (b['left'] + 29, b['top'] + 10), 'boxBottom': (b['left'] + 10, b['top'] + 28), 'band': (b['left'] + b['width'] - 3, b['top'] + 2), 'iconCellOutside': (b['left'], b['top'] + 10)})
    assert c == {'boxTop': WHITE, 'boxLeft': WHITE, 'boxRight': HIGHLIGHT, 'boxBottom': HIGHLIGHT, 'band': HIGHLIGHT, 'iconCellOutside': MENU}, c
    checks['goToHover'] = c
    # 407540 with ODS_SELECTED|ODS_GRAYED: highlighted, then ANDed with the 407b80 checker from x=0x1d.
    row = next(r for r in panel('goToDisabledHover', 'track')['rows'] if r['disabled']); b = row['box']
    assert row['highlighted'], row
    c = colours('goToDisabledHover', {'ditherBlack': (b['left'] + 0x1d + 71, b['top'] + 1), 'ditherBand': (b['left'] + 0x1d + 70, b['top'] + 1)})
    assert c == {'ditherBlack': [0, 0, 0], 'ditherBand': HIGHLIGHT}, c
    checks['goToDisabledHover'] = c
    sub = panel('goToCustom', 'submenu'); parent = panel('goToCustom', 'track'); prow = next(r for r in parent['rows'] if r['text'] == 'Custom Scenes')
    assert sub['box']['left'] == parent['box']['left'] + 3 + width and sub['box']['top'] == prow['box']['top'] - 3 and prow['highlighted'], (sub['box'], parent['box'], prow['box'])
    checks['goToCustom'] = {'submenu': sub['box'], 'rows': [r['text'] for r in sub['rows']]}
    # Pick A Pet: 406b00/406db0 rows in the 407cc0 thick-frame window (4 px). The Adoption Center's list starts with
    # the port's Random row, which the original list (4dddc0) does not have; 406b00 and 406db0 would give a row with
    # its command (0xef01) neither a size nor a drawing, so Random has no original look to compare. It is a plain
    # 18-pixel row without species icon or picture (petz/testing/adoption-and-pet-files.md, "Random adoption
    # choice"); the original rows are compared without it.
    for state in ('breeds', 'breedsHover', 'casePets', 'casePetsHover'):
        p = panel(state, 'custom'); random = [r for r in p['rows'] if r['id'] == RANDOM]; rows = [r for r in p['rows'] if r['id'] != RANDOM]; width = rows[0]['box']['width']
        assert p['box']['width'] == width + 8 and p['box']['height'] == sum(r['box']['height'] for r in p['rows']) + 8, (state, p['box'])
        if state.startswith('breeds'):
            assert len(random) == 1 and p['rows'][0] is random[0], (state, p['rows'][0])
            assert random[0]['box']['width'] == width and random[0]['box']['height'] == 18 and not random[0]['icon'] and not random[0]['picture'], (state, random[0])
        else: assert not random, (state, random)
        for r in rows:
            embossed = r['disabled'] and not r['highlighted']
            assert r['box']['width'] == width and 'Microsoft Sans Serif' in r['font'], (state, r)
            assert r['icon'] and (r['icon']['left'] - r['box']['left'], r['icon']['top'] - r['box']['top'], r['icon']['height']) == (0, 3, 14 if embossed else 13), (state, r)
            assert r['text_at'] == [16, 0 if embossed else 3], (state, r)
            if r['highlighted'] and r['picture']:
                assert r['box']['height'] == 19 + r['picture']['height'] and r['picture']['top'] - r['box']['top'] == 19 and r['picture']['left'] - r['box']['left'] == max(0, (width - r['picture']['width']) // 2), (state, r)
            else: assert r['box']['height'] == 19 and not r['picture'], (state, r)
        checks[state] = {'rows': len(p['rows']), 'width': p['box']['width'], 'height': p['box']['height'], 'picture': next((r['picture'] for r in rows if r['picture']), None)}
    p = panel('breedsHover', 'custom'); hi = next(r for r in p['rows'] if r['highlighted']); lo = next(r for r in p['rows'] if not r['highlighted'] and r['id'] != RANDOM)
    assert hi['id'] == '3001' and hi['picture'], hi
    c = colours('breedsHover', {**frame_points(p, 4), 'highlight': (hi['box']['left'] + hi['box']['width'] - 2, hi['box']['top'] + 2), 'pictureMargin': (hi['box']['left'] + 1, hi['box']['top'] + 19 + 2), 'menu': (lo['box']['left'] + lo['box']['width'] - 2, lo['box']['top'] + 2)})
    assert c == {'outerTopLeft': MENU, 'outerBottomRight': DARK, 'innerTopLeft': WHITE, 'innerBottomRight': SHADOW, 'padding': MENU, 'highlight': HIGHLIGHT, 'pictureMargin': HIGHLIGHT, 'menu': MENU}, c
    checks['breedsHover'].update(c)
    # The bitmaps reach the screen (worker canvases send their pixels once attached):
    # the area icon, the species icon (SRCAND: black stays black) and the picture.
    def grid(box, n):
        return [(box['left'] + x * (box['width'] - 1) / (n - 1), box['top'] + y * (box['height'] - 1) / (n - 1)) for y in range(n) for x in range(n)]
    icon = sample(png['goTo'], page, grid(next(r for r in panel('goTo', 'track')['rows'] if r['role'] == 'menuitem')['icon'], 8))
    species = sample(png['breedsHover'], page, grid(lo['icon'], 13))
    for row in (lo, hi):
        assert [255, 227, 156] in sample(png['breedsHover'], page, grid(row['icon'], 13))
    for state in ('casePets', 'casePetsHover'):
        row = panel(state, 'custom')['rows'][0]
        assert [130, 202, 255] in sample(png[state], page, grid(row['icon'], 13))
    picture = sample(png['breedsHover'], page, grid(hi['picture'], 6))
    assert any(p != MENU for p in icon) and [0, 0, 0] in species and any(p != HIGHLIGHT for p in picture), (icon, species, picture)
    checks['bitmaps'] = {'areaIconColours': len({tuple(p) for p in icon}), 'speciesBlack': species.count([0, 0, 0]), 'pictureColours': len({tuple(p) for p in picture})}
    return checks


def hover_row(page, selector):
    row = page.locator(selector).first; box = row.bounding_box()
    page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    # The highlight is drawn where the Application runs (a worker reaches the page later).
    row.and_(page.locator('[data-menu-highlight="true"]')).wait_for(timeout=60000)
    page.wait_for_timeout(300)


def press(page, poll, tick, global_name, offset):
    point = native(page, BUTTON, [global_name, offset, None])
    page.mouse.move(point['x'], point['y']); page.mouse.down()
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
    page.mouse.up()


def run(browser, origin, runtime, prefix, capture_only=False):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'), timeout=300000)
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        page.locator('input[type=file]').set_input_files(CAT_FILE)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=60000)
        page.get_by_role('button', name='Run', exact=True).click()
        seen, until = [], time.monotonic() + 300
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            if state['phase'] == 'playing' and state['tick'] >= 20: break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in seen:
                    seen.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(): button.click(); break
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'shots': {}, 'measure': {}, 'png': {}}
        assert out['runtime'] == runtime, out

        def go_to(global_name, offset, destination):
            press(page, poll, tick, global_name, offset)
            poll(SHOWN, '[data-native-track-popup="true"]')
            page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{goto_row(destination)}")').click()
            poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
            arrive(page, poll, tick, destination)

        pngs = {}
        if native(page, AREA) != 'Family Room': go_to('global66aacc', 0x3c90, 'Family Room')
        # 1. The Case's Pick A Pet popup.
        slot = native(page, CASE_SLOT); assert slot >= 0
        press(page, poll, tick, 'global66ab54', 0x3c74 + slot * 16)
        poll(SHOWN, '[data-native-popup="true"]')
        page.mouse.move(2, 2); page.wait_for_timeout(200)
        out['shots']['casePets'] = screenshot(page, f'{prefix}case-pets.png', pngs); out['measure']['casePets'] = page.evaluate(MEASURE); out['png']['casePets'] = pngs[f'{prefix}case-pets.png']
        hover_row(page, '[data-native-popup="true"] [data-command-id]')
        out['shots']['casePetsHover'] = screenshot(page, f'{prefix}case-pets-hover.png', pngs); out['measure']['casePetsHover'] = page.evaluate(MEASURE); out['png']['casePetsHover'] = pngs[f'{prefix}case-pets-hover.png']
        page.keyboard.press('Escape'); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        # 2. The Case's Go To popup, a hovered row and the Custom Scenes submenu.
        press(page, poll, tick, 'global66ab54', 0x3ca4)
        poll(SHOWN, '[data-native-track-popup="true"]')
        page.mouse.move(2, 2); page.wait_for_timeout(200)
        out['shots']['goTo'] = screenshot(page, f'{prefix}goto.png', pngs); out['measure']['goTo'] = page.evaluate(MEASURE); out['png']['goTo'] = pngs[f'{prefix}goto.png']
        hover_row(page, '[data-native-track-popup="true"] [role=menuitem]:text-is("Adoption Center")')
        out['shots']['goToHover'] = screenshot(page, f'{prefix}goto-hover.png', pngs); out['measure']['goToHover'] = page.evaluate(MEASURE); out['png']['goToHover'] = pngs[f'{prefix}goto-hover.png']
        hover_row(page, '[data-native-track-popup="true"] [role=menuitem]:disabled')
        out['shots']['goToDisabledHover'] = screenshot(page, f'{prefix}goto-disabled-hover.png', pngs); out['measure']['goToDisabledHover'] = page.evaluate(MEASURE); out['png']['goToDisabledHover'] = pngs[f'{prefix}goto-disabled-hover.png']
        page.locator('[data-native-track-popup="true"] [role=menuitem]:text-is("Custom Scenes")').click(); page.wait_for_timeout(200)
        out['shots']['goToCustom'] = screenshot(page, f'{prefix}goto-custom.png', pngs); out['measure']['goToCustom'] = page.evaluate(MEASURE); out['png']['goToCustom'] = pngs[f'{prefix}goto-custom.png']
        # As in the Windows menu loop, Escape closes the open Custom Scenes submenu first; a second Escape ends the menu.
        page.keyboard.press('Escape'); page.wait_for_timeout(200)
        if page.locator('[data-native-track-popup="true"]').count(): page.keyboard.press('Escape')
        poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
        # 3. The Adoption Center's Pick A Pet popup.
        go_to('global66ab54', 0x3ca4, 'Adoption Center')
        slot = native(page, ADOPTION_SLOT); assert slot >= 0
        press(page, poll, tick, 'global66aacc', 0x3c60 + slot * 16)
        poll(SHOWN, '[data-native-popup="true"]')
        page.mouse.move(2, 2); page.wait_for_timeout(200)
        out['shots']['breeds'] = screenshot(page, f'{prefix}breeds.png', pngs); out['measure']['breeds'] = page.evaluate(MEASURE); out['png']['breeds'] = pngs[f'{prefix}breeds.png']
        hover_row(page, '[data-native-popup="true"] [data-command-id="3001"]')
        out['shots']['breedsHover'] = screenshot(page, f'{prefix}breeds-hover.png', pngs); out['measure']['breedsHover'] = page.evaluate(MEASURE); out['png']['breedsHover'] = pngs[f'{prefix}breeds-hover.png']
        page.keyboard.press('Escape'); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        out['checks'] = None if capture_only else verify(out, page)
        assert not errors, errors
        out.pop('png')
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--capture-only', action='store_true')
    parser.add_argument('--prefix', default='')
    parser.add_argument('--out', type=Path, default=OUT, help='screenshots and the cat built for the run (pets/)')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    global CAT_FILE
    CAT_FILE = built_cat(args.out)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                out = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.prefix or f'{args.runtime}-', args.capture_only)
                (OUT / f'{args.prefix or args.runtime + "-"}measure.json').write_text(json.dumps(out, indent=1))
                print(json.dumps({'runtime': out['runtime'], 'shots': out['shots'], 'checks': out['checks']}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
