"""Port windows under the game's modal dialogs, on the production page (web/petz/browser-port-window-stacking.js).

With a port window open, the game opens a modal dialog by itself. The window covers the menu bar, so the check posts
the main window the WM_COMMAND of a menu row: Web > Web Fun Pack (0x4e4f; 4050b0's ShellExecuteA finds no program in a
browser, so it ends in the original error box, ErrorMessage 401380) and Options > General Options (0x4e2a; DialogBox
128, an original dialog the dialog platform draws, as the litter's naming dialog 188 is). The page's Web menu shows
links of its own in place of Web's rows (web/shared/browser-application-menu-platform.js), but the posted command still
runs the original arm. The windows are Debug Options, Cheat
Options and File > File Manager in the game area, and Help > Licence..., which lies in the game view instead.

For each window and each dialog:
- the dialog is on top and takes the input: its button is what lies under the button's own centre, and a real click on
  it answers the dialog;
- the window is visibly unavailable underneath: inert, marked data-port-covered, under the dialog (z-index 99; hidden
  where the phone layout makes that impossible: a window outside the scaled game area under an original dialog; the
  message box is in the browser's top layer, so the Licence window stays in view under it), its caption in the Windows
  2000 inactive colours and its face veiled; where the dialog leaves the caption in view, the screen shows the grey
  caption; no point of the window takes a press, and Playwright cannot click its close box;
- after the dialog has closed, the same window is back as it was: not inert, at its own z-index, the active caption on
  the screen, every point of it takes presses again, and it has the keyboard focus. Then one of its controls acts (Debug
  Options' Refresh diagnostics, Cheat Options' Refresh, File Manager' Songz folder) and it closes: by its Close button,
  the Licence window by Escape, which reaches it only with its focus given back.

All of it at 1200 by 900, then at a phone size (390 by 844, touch: the fitted game area is scaled). Before the fix the
dialog lay under the window: General Options' Cancel was covered by the window and its click went to the window.
--runtime main pins the main-thread runtime; the default is the worker. Evidence (JSON, screenshots) goes to --out.
"""
import argparse, base64, json, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu
from tests.petz.native_application_context import native, application_worker

ROOT = Path(__file__).parents[2]
POST = """(R,C,G,id)=>{const{world,messages}=R.owners;return messages.hostServices.postMessageA(world.getShlGlobals().field540,0x111,id,0);}"""
# The game's modal dialogs: the error box of Web Fun Pack (in the browser's top layer) and General Options'
# dialog 128 (in the game area, a layer of its own while the phone layout scales it).
DIALOGS = (('message box', 0x4e4f, 'dialog[data-native-error-dialog]', 'button.nd-default', True),
           ('General Options', 0x4e2a, '[data-native-dialog-id="128"][aria-modal="true"]', '[data-native-control-id="2"]', False))
ACTIVE = 'linear-gradient(90deg, rgb(10, 36, 106), rgb(166, 202, 240))'
INACTIVE = 'linear-gradient(90deg, rgb(128, 128, 128), rgb(192, 192, 192))'
VEIL = 'rgba(212, 208, 200, 0.5)'
# The window holder, its dialog and button (if any), seen from the page: where it lies, whether it takes input, how it looks.
STATE = r"""([holder,dialog,button])=>{
 const h=document.querySelector(holder),d=dialog?document.querySelector(dialog):null,b=d&&button?d.querySelector(button):null;
 const section=h?.querySelector(':scope > [data-port-panel]'),caption=section?.querySelector(':scope > .nd-caption'),close=section?.querySelector(':scope > .nd-caption > .nd-close');
 const inView=(x,y)=>x>=0&&y>=0&&x<innerWidth&&y<innerHeight,rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,top:r.top,right:r.right,bottom:r.bottom};};
 let hits=null,sample=null;
 if(section&&getComputedStyle(h).visibility!=='hidden'){const r=section.getBoundingClientRect(),points=[[r.left+r.width/2,r.top+6],[r.left+8,r.top+r.height/2],[r.right-8,r.bottom-8],[r.left+r.width/2,r.top+r.height/2],[r.left+8,r.bottom-8],[r.right-8,r.top+r.height/2]];
  if(close){const c=close.getBoundingClientRect();points.push([c.left+c.width/2,c.top+c.height/2]);}
  hits=points.filter(([x,y])=>inView(x,y)).map(([x,y])=>{const e=document.elementFromPoint(x,y);return e!==null&&h.contains(e);});
  const c=caption.getBoundingClientRect(),x=Math.round(c.right-60),y=Math.round(c.top+3),over=d?d.getBoundingClientRect():null;
  if(inView(x,y)&&!(over&&x>=over.left&&x<over.right&&y>=over.top&&y<over.bottom))sample={x,y};}
 let onTop=null;if(b){const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(inView(x,y)){const e=document.elementFromPoint(x,y);onTop=e!==null&&b.contains(e);}}
 return{open:Boolean(h),inert:h?.inert??null,covered:h?.dataset.portCovered??null,z:h?getComputedStyle(h).zIndex:null,visibility:h?getComputedStyle(h).visibility:null,
  caption:caption?getComputedStyle(caption).backgroundImage:null,veil:section?getComputedStyle(section,'::after').backgroundColor:null,hits,sample,
  dialog:Boolean(d),modal:d?.matches(':modal')??null,buttonOnTop:onTop,focus:h?h.contains(document.activeElement):null,
  scaled:getComputedStyle(document.querySelector('[data-game-view]').firstElementChild).transform!=='none',window:section?rect(section):null};}"""
# One pixel of a screenshot, read back through the browser's own image decoder.
DECODE = """async b=>{const bytes=Uint8Array.from(atob(b),c=>c.charCodeAt(0)),bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'})),c=new OffscreenCanvas(1,1),g=c.getContext('2d');g.drawImage(bitmap,0,0);return[...g.getImageData(0,0,1,1).data.slice(0,3)];}"""


def pixel(page, point):
    png = page.screenshot(clip={'x': point['x'], 'y': point['y'], 'width': 1, 'height': 1})
    return page.evaluate(DECODE, base64.b64encode(png).decode())


def active_caption(rgb): return rgb[2] - rgb[0] > 40                                    # the blue gradient
def inactive_caption(rgb): return abs(rgb[0] - rgb[2]) <= 12 and rgb[0] >= 150          # grey, veiled


class Panel:
    def __init__(self, name, holder, open, settle, act, close, own_z='10000', game_area=True):
        self.name, self.holder, self.open, self.settle, self.act, self.close, self.own_z, self.game_area = name, holder, open, settle, act, close, own_z, game_area


def panels(page):
    busy = lambda kind: page.wait_for_function(f"()=>document.querySelector('[data-browser-options={kind}] [role=dialog]')?.getAttribute('aria-busy')==='false'", timeout=120000)
    def open_debug(): menu(page, '^Debug Options')
    def open_cheat(): menu(page, '^Cheat Options')
    def open_local():
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click(); page.get_by_role('menuitem', name='File Manager...', exact=True).click()
    def open_licence():
        page.get_by_role('menubar').get_by_role('menuitem', name='Help', exact=True).click(); page.get_by_role('menuitem', name=re.compile('^Licence')).click()
    def settle_local():
        page.wait_for_function("()=>{const l=document.querySelector('[data-browser-options=local-files] [data-local-files-list]');return l&&!l.textContent.includes('Reading');}", timeout=60000); busy('local-files')
    def act_debug(node):
        before = node.locator('textarea').input_value(); node.get_by_role('button', name='Refresh Diagnostics', exact=True).click(); busy('debug')
        return {'refreshed': node.locator('[role=dialog] > div > p').first.inner_text(), 'diagnostics': len(before) > 0}
    def act_cheat(node):
        node.get_by_role('button', name='Refresh', exact=True).click(); busy('cheat')
        assert node.get_by_role('button', name='Unlock Supported Toys', exact=True).is_visible()
        return {'refreshed': node.locator('[role=status]').first.inner_text()}
    def act_local(node):
        folder = node.locator('[data-local-files-folder=songz]'); folder.click(); page.wait_for_timeout(150)
        assert node.locator('[data-local-files-folder=songz]').get_attribute('aria-selected') == 'true'; return {'folder': 'songz'}
    def act_licence(node):
        page.wait_for_function("()=>!document.querySelector('[data-licence]')?.textContent.includes('Loading')", timeout=60000); return {'loaded': True}
    def close_key(node): page.keyboard.press('Escape')
    def close_button(label): return lambda node: node.get_by_role('button', name=label, exact=True).click()
    return [Panel('Debug Options', '[data-browser-options="debug"]', open_debug, lambda: busy('debug'), act_debug, close_button('Close window')),
            Panel('Cheat Options', '[data-browser-options="cheat"]', open_cheat, lambda: busy('cheat'), act_cheat, close_button('Close window')),
            Panel('File Manager', '[data-browser-options="local-files"]', open_local, settle_local, act_local, close_button('Close window')),
            Panel('Licence', '[data-licence]', open_licence, lambda: page.wait_for_timeout(200), act_licence, close_key, game_area=False)]


def uncovered(page, panel, label):
    state = page.evaluate(STATE, [panel.holder, None, None])
    assert state['open'] and state['inert'] is False and state['covered'] is None and state['z'] == panel.own_z and state['visibility'] == 'visible', (label, state)
    assert state['caption'] == ACTIVE and state['veil'] == 'rgba(0, 0, 0, 0)' and state['hits'] and all(state['hits']), (label, state)
    if state['sample']: state['pixel'] = pixel(page, state['sample']); assert active_caption(state['pixel']), (label, state)
    return state


def run(browser, origin, runtime, out, size, tag):
    context = browser.new_context(viewport=size, has_touch=size['width'] < 1056)
    steps = []
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        for panel in panels(page):
            panel.open(); node = page.locator(panel.holder); node.wait_for(state='visible', timeout=60000); panel.settle()
            first = uncovered(page, panel, (tag, panel.name, 'opened'))
            assert first['focus'], (tag, panel.name, 'the window does not have the focus as it opens', first)
            step = {'size': tag, 'window': panel.name, 'opened': first, 'dialogs': []}; steps.append(step)
            for name, command, dialog, button, top_layer in DIALOGS:
                assert native(page, POST, command), (panel.name, name, 'WM_COMMAND not posted')
                page.locator(dialog).wait_for(state='visible', timeout=60000)
                target = page.locator(dialog).locator(button).first; target.scroll_into_view_if_needed(); page.wait_for_timeout(300)
                state = page.evaluate(STATE, [panel.holder, dialog, button]); shot = out / f'{tag}-{panel.name.lower().replace(" ", "-")}-{name.lower().replace(" ", "-")}.png'; page.screenshot(path=str(shot))
                label = (tag, panel.name, name)
                # The dialog is on top and takes the input.
                assert state['dialog'] and state['buttonOnTop'] is True, (label, 'the dialog button is not on top', state)
                # The window is visibly unavailable underneath it.
                hidden = state['scaled'] and not panel.game_area and not top_layer
                assert state['inert'] is True and state['covered'] == ('hidden' if hidden else 'under'), (label, state)
                assert (state['visibility'] == 'hidden') if hidden else (state['z'] == '99' and state['visibility'] == 'visible'), (label, state)
                assert state['caption'] == INACTIVE and state['veil'] == VEIL and not any(state['hits'] or []), (label, state)
                if state['sample']: state['pixel'] = pixel(page, state['sample']); assert inactive_caption(state['pixel']), (label, 'the caption on the screen is not grey', state)
                try:
                    node.locator('[data-port-panel] > .nd-caption > .nd-close').click(trial=True, timeout=1500); state['closeBox'] = 'clickable'
                except PlaywrightTimeout: state['closeBox'] = 'refused'
                assert state['closeBox'] == 'refused', (label, 'the window still takes a click under the dialog', state)
                # A real click on the dialog's button answers it.
                target.click(timeout=10000); page.locator(dialog).wait_for(state='detached', timeout=60000)
                page.wait_for_timeout(200); after = uncovered(page, panel, label + ('closed',))
                assert after['focus'], (label, 'the focus did not come back to the window', after)
                step['dialogs'].append({'dialog': name, 'covered': state, 'after': after, 'screenshot': shot.name})
                print(json.dumps({'size': tag, 'window': panel.name, 'dialog': name, 'covered': state['covered'], 'z': state['z'], 'pixel': state.get('pixel'), 'after': after.get('pixel')}), flush=True)
            step['acted'] = panel.act(node); panel.close(node); node.wait_for(state='detached', timeout=30000)
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        return steps
    except Exception:
        try: page.screenshot(path=str(out / f'{tag}-failure.png'))
        except Exception: pass
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=None, help='evidence folder (default local/panel-under-dialog/check-RUNTIME)')
    args = parser.parse_args()
    out = args.out or ROOT / 'local' / 'panel-under-dialog' / f'check-{args.runtime}'; out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    result = {'runtime': args.runtime, 'status': 'running', 'steps': []}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for tag, size in (('desktop', {'width': 1200, 'height': 900}), ('phone', {'width': 390, 'height': 844})):
                    result['steps'] += run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, size, tag)
                result['status'] = 'passed'
            finally:
                browser.close()
    except Exception as error:
        result['status'] = 'failed'; result['error'] = repr(error)[:4000]; raise
    finally:
        (out / 'evidence.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
        server.shutdown(); server.server_close()
    print(json.dumps({'runtime': args.runtime, 'status': result['status'], 'steps': len(result['steps'])}), flush=True)


if __name__ == '__main__':
    main()
