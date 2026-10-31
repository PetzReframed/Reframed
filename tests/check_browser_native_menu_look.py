"""Original look of the native popup menus on the production page, with real input.

Imports the saved test male cat (a read-only copy of the installed file), starts
through the original Intro and, in the Family Room, opens with real pointer input:
1. the Case's Pick A Pet popup (Case +2d8 4e3420 -> PFTrackPopupMenu 407cc0),
   rows 3000..3999 measured by DoWMMeasureItem 406b00 and drawn by
   DoWMDrawItem 406db0, the hovered pet's picture inside the menu;
2. the Case's Go To popup (menu 122 rebuilt by BuildGotoMenu 408db0, owner-drawn
   rows 11000..13999 drawn by DoWMDrawItemGotoMenu 407540) and its Custom
   Scenes submenu;
3. after travelling to the Adoption Center, its Pick A Pet breed popup
   (Sprite_Adpt 4dddc0, the same 407cc0 menu).
Each state is saved as a screenshot in local/menu-look/ and the measured row
geometry, icon positions and colours are compared with the original metrics
(Windows Classic scheme; see browser-native-popup-platform.js). --capture-only
saves the screenshots and the measurements without asserting them."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native
from tests.check_browser_native_goto import SAVED_PET, AREA, SNAPSHOT, BUTTON, arrive

OUT = Path('local/menu-look')
CASE_SLOT = """R=>{const s=R.owners.world.global66ab54.execution;return[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null)??-1;}"""
ADOPTION_SLOT = """R=>{const a=R.owners.world.global66aacc.execution;return[0,1].find(i=>a['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}"""
# Geometry and computed colours of the open popup panels, in CSS pixels of the
# 1024x768 workspace (one CSS pixel is one original screen pixel).
MEASURE = """()=>{const game=document.querySelector('[aria-label="Petz game"]').getBoundingClientRect(),px=r=>({left:r.left-game.left,top:r.top-game.top,width:r.width,height:r.height});
 const panels=[...document.querySelectorAll('[data-native-popup],[data-native-submenu-panel]')];
 return panels.map(p=>{const cs=getComputedStyle(p),list=p.querySelector('[data-native-menu-rows]')??p;return{kind:p.dataset.nativeTrackPopup?'track':p.dataset.nativeSubmenuPanel?'submenu':'custom',box:px(p.getBoundingClientRect()),client:{top:p.clientTop,left:p.clientLeft,width:p.clientWidth,height:p.clientHeight},
  background:cs.backgroundColor,border:[cs.borderTopColor,cs.borderLeftColor,cs.borderBottomColor,cs.borderRightColor],borderWidth:[cs.borderTopWidth,cs.borderLeftWidth],boxShadow:cs.boxShadow,
  rows:[...list.children].map(e=>{const s=getComputedStyle(e),icon=e.querySelector('[data-menu-icon]'),picture=e.querySelector('[data-menu-picture]'),arrow=e.querySelector('[data-menu-arrow]'),box=x=>x?px(x.getBoundingClientRect()):null;
   return{tag:e.tagName,role:e.getAttribute('role'),id:e.dataset.commandId??null,text:e.textContent,disabled:!!e.disabled,highlighted:e.dataset.menuHighlight==='true',box:box(e),background:s.backgroundColor,color:s.color,font:s.font,textShadow:s.textShadow,text_at:[parseFloat(s.paddingLeft),parseFloat(s.paddingTop)],
    icon:box(icon),picture:box(picture),arrow:box(arrow)};})};});}"""


def screenshot(page, name):
    path = OUT / name
    page.locator('[aria-label="Petz game"]').screenshot(path=str(path))
    return str(path)


def hover_row(page, selector):
    box = page.locator(selector).first.bounding_box()
    page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    page.wait_for_timeout(200)


def press(page, poll, tick, global_name, offset):
    point = native(page, BUTTON, [global_name, offset, None])
    page.mouse.move(point['x'], point['y']); page.mouse.down()
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
    page.mouse.up()


def run(browser, origin, runtime, prefix):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        page.locator('input[type=file]').set_input_files(SAVED_PET)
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
        worker = any(w.url.split('?')[0].endswith('/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'shots': {}, 'measure': {}}
        assert out['runtime'] == runtime, out

        def go_to(global_name, offset, destination):
            press(page, poll, tick, global_name, offset)
            poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
            page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{destination}")').click()
            poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
            arrive(page, poll, tick, destination)

        if native(page, AREA) != 'Family Room': go_to('global66aacc', 0x3c90, 'Family Room')
        # 1. The Case's Pick A Pet popup.
        slot = native(page, CASE_SLOT); assert slot >= 0
        press(page, poll, tick, 'global66ab54', 0x3c74 + slot * 16)
        poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        page.mouse.move(2, 2); page.wait_for_timeout(200)
        out['shots']['casePets'] = screenshot(page, f'{prefix}case-pets.png'); out['measure']['casePets'] = page.evaluate(MEASURE)
        hover_row(page, '[data-native-popup="true"] [data-command-id]')
        out['shots']['casePetsHover'] = screenshot(page, f'{prefix}case-pets-hover.png'); out['measure']['casePetsHover'] = page.evaluate(MEASURE)
        page.keyboard.press('Escape'); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        # 2. The Case's Go To popup, a hovered row and the Custom Scenes submenu.
        press(page, poll, tick, 'global66ab54', 0x3ca4)
        poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.mouse.move(2, 2); page.wait_for_timeout(200)
        out['shots']['goTo'] = screenshot(page, f'{prefix}goto.png'); out['measure']['goTo'] = page.evaluate(MEASURE)
        hover_row(page, '[data-native-track-popup="true"] [role=menuitem]:text-is("Adoption Center")')
        out['shots']['goToHover'] = screenshot(page, f'{prefix}goto-hover.png'); out['measure']['goToHover'] = page.evaluate(MEASURE)
        page.locator('[data-native-track-popup="true"] [role=menuitem]:text-is("Custom Scenes")').click(); page.wait_for_timeout(200)
        out['shots']['goToCustom'] = screenshot(page, f'{prefix}goto-custom.png'); out['measure']['goToCustom'] = page.evaluate(MEASURE)
        page.keyboard.press('Escape'); poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
        # 3. The Adoption Center's Pick A Pet popup.
        go_to('global66ab54', 0x3ca4, 'Adoption Center')
        slot = native(page, ADOPTION_SLOT); assert slot >= 0
        press(page, poll, tick, 'global66aacc', 0x3c60 + slot * 16)
        poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        page.mouse.move(2, 2); page.wait_for_timeout(200)
        out['shots']['breeds'] = screenshot(page, f'{prefix}breeds.png'); out['measure']['breeds'] = page.evaluate(MEASURE)
        hover_row(page, '[data-native-popup="true"] [data-command-id="3001"]')
        out['shots']['breedsHover'] = screenshot(page, f'{prefix}breeds-hover.png'); out['measure']['breedsHover'] = page.evaluate(MEASURE)
        page.keyboard.press('Escape'); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--capture-only', action='store_true')
    parser.add_argument('--prefix', default='')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                out = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.prefix or f'{args.runtime}-')
                (OUT / f'{args.prefix or args.runtime + "-"}measure.json').write_text(json.dumps(out, indent=1))
                print(json.dumps({'runtime': out['runtime'], 'shots': out['shots']}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
