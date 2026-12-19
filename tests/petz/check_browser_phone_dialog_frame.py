"""Phone mode: menus, dialogs and panels stay inside the game frame, and their last button can be reached and pressed.

The production page on its own server (a free port, skipPregame: a fresh profile in the Adoption Center, no pet needed;
Mods enabled so Options > Mods... exists), in touch contexts (Chromium emulation: is_mobile, has_touch, in a browser
launched as a touch-primary device, tests/petz/browser_touch_device.py; no physical phone) at 412x915, 390x844, 360x640 (the
touch bar below the game, in two rows at these widths) and 844x390, 640x360 (the bar's column beside the game). The page
reports a coarse pointer there, as a phone does, so the touch bar shows before any touch. The game frame is the stage
([data-game-view]) below the game's menu bar.

At every size, each of these is opened from the menu bar:
- the original dialogs the port draws: General Options (128, reflowed), How To Order (2000) and Startup Screens (2006)
  (reflowed Intro pages), About Area (190) and About (129) (fitted as a whole);
- the port's panels: Sound, Cheat, Hosts and Debug Options, Voice Commands, Mods, Pet Manager,
  File > File Manager and Help > Licence.
For each: its rectangle (getBoundingClientRect) lies inside the frame; its title bar and close button, where it has
them, are inside the frame and on top; its scroll box, when the content is taller, is inside the frame and at its top
shows the first content uncut (a native paint surface, which an Intro page offsets to show its picture box, aside); its
last button is scrolled into view, lies inside the frame, is on top there and is pressed with a touch, which closes it.
For General Options, Help and OK are also brought into view before Cancel is pressed.
General Options, scrolled to its buttons, keeps that place when the page is fitted again (a node added to the game area
and removed); its Cancel is the page's first touch, at which the page asks the touch bar's rule again and so is fitted
as well.
The File, Options and Help menus lie inside the stage below the bar and their last row can be brought into view.
The page's own modal dialogs (File > Back Up..., the error box of Web > Web Fun Pack, whose command is posted to the
game's main window because the page's Web menu shows links of its own, and Help > Report a Bug...) cover the page by
design; they are held to the screen instead.
The Go To popup is then opened once at each phone size, by the Adoption Center's Go To button in that room and by the
Case's in the others: every row is at least 44 pixels high on the screen; the popup lies inside the frame; where its list
is taller a finger moved up over it scrolls it and it keeps its place; every row, brought into view, lies inside the
frame and on top; the Custom Scenes submenu's rows are as high and it lies inside the frame; and a touch on a room's
row travels there (Family Room, Adoption Center, Family Room, Wild West, whose row is below the fold sideways, and
Adoption Center again).
The game is then closed (its own Exit), and at 412x915 and 844x390 the page's own File menu opens the Picture Gallery
(that menu has no File Manager row): it lies on
the screen, below that menu's bar and clear of the touch bar (where the page shows one then), and its Close is pressed.
The closed game holds nothing (check_held), the About Area icons included: the original never deletes the icon that
dialog paints; the port does (petz/interface/bugs/original/about-area-leaks-its-icon.md).
A second browser, launched without the touch-device arguments, then opens the same dialogs and panels in a 1200x900
context without touch: the phone layout styles none of them, and
their rectangles are recorded for comparison between runs. It opens Go To as well: 29-pixel rows, no style of the
phone layout, and the popup's picture (1200x900/go-to-popup.png) is kept for comparison between runs.

Every finding is collected, so one run reports all of them; the check fails at the end if there is any.
--before-source DIR serves the files of DIR in place of the page's modules of the same name (an earlier
browser-mobile-layout.js, for a run that shows the fault); such a run is expected to fail.
--runtime main|worker (default worker). Evidence (evidence.json) and screenshots (<size>/<name>.png as opened,
<name>-end.png with the last button in view; go-to.png, go-to-end.png and go-to-submenu.png for the popup) go to
--out/<runtime> (default local/phone-dialog-frame)."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import argparse, json, threading, time, traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.petz.mods import ModsConfig
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.browser_touch_device import TOUCH_DEVICE_ARGS
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, BUTTON, arrive
from tests.petz.native_manual_close import request_close
from tests.petz.native_application_context import application_worker, native

PHONES = [(412, 915), (390, 844), (360, 640), (844, 390), (640, 360)]
PANEL = '[data-browser-options="{}"] [role=dialog]'
# name, menu, item, the dialog, its last button (None: the last button shown, in document order), the button that
# closes it (None: the last button; text=...: the shown button with that text). A port panel closes with its caption's
# close button: its last button can be Help, which opens the help window and leaves the panel open.
CLOSE = '.nd-close'
CASES = [
    ('general-options', 'Options', 'General Options...', '[data-native-dialog-id="128"]', '[data-native-control-id="9"]', '[data-native-control-id="2"]'),
    ('sound-options', 'Options', 'Sound Options...', PANEL.format('sound'), None, CLOSE),
    ('cheat-options', 'Options', 'Cheat Options...', PANEL.format('cheat'), None, CLOSE),
    ('pet-manager', 'Tools', 'Pet Manager...', PANEL.format('pet-manager'), None, CLOSE),
    ('hosts-options', 'Options', 'Hosts Options...', PANEL.format('hosts'), None, CLOSE),
    ('debug-options', 'Options', 'Debug Options...', PANEL.format('debug'), None, CLOSE),
    ('voice-commands', 'Options', 'Voice Commands Options...', PANEL.format('voice'), None, CLOSE),
    ('mods', 'Options', 'Mods...', PANEL.format('mods'), None, CLOSE),
    ('local-files', 'File', 'File Manager...', PANEL.format('local-files'), None, CLOSE),
    ('how-to-order', 'Help', 'How To Order...', '[data-native-dialog-id="2000"]', None, 'text=OK'),
    ('startup-screens', 'Help', 'Startup Screens...', '[data-native-dialog-id="2006"]', None, 'text=Play'),  # the Welcome page closes with Play (it has no Done)
    ('about-area', 'Help', 'About Area...', '[data-native-dialog-id="190"]', None, None),
    ('about', 'Help', 'About...', '[data-native-dialog-id="129"]', None, None),
    ('licence', 'Help', 'Licence...', '[data-licence] [role=dialog]', None, None),
]
# The page's own modal dialogs: held to the screen, not to the game frame. A row without a menu is a command posted to
# the game's main window (POST): Web > Web Fun Pack (0x4e4f, 4050b0) ends in the original error box (ErrorMessage
# 401380), because ShellExecuteA finds no program in a browser. The page's Web menu shows links of its own in place of
# Web's rows, so the row's WM_COMMAND is posted, as tests/petz/check_browser_panel_under_dialog.py does.
PAGE_DIALOGS = [
    ('back-up', 'File', json.loads((ROOT / 'web' / 'content' / 'ui-en.json').read_text(encoding='utf-8'))['action.backup'] + '...', 'dialog[data-player-transfer]', '.nd-close'),  # File > Backup..., by its text's key; its last button is Download, so it is closed by the caption's X
    ('web-fun-pack-message', None, 0x4e4f, 'dialog[data-native-error-dialog]'),
    ('report-a-bug', 'Help', 'Report a Bug...', 'dialog[data-bug-report]'),
]
POST = """(R,C,G,id)=>{const{world,messages}=R.owners;return messages.hostServices.postMessageA(world.getShlGlobals().field540,0x111,id,0);}"""
MENUS = ['File', 'Options', 'Help']
# The Go To popup, once at each phone size: the row touched there. It is opened by the Adoption Center's own Go To button
# from that room and by the Case's from the others; Wild West's row is below the fold sideways.
GOTO = '[data-native-track-popup="true"]'
SUBMENU = '[data-native-submenu-panel]'
TRAVELS = ['Family Room', 'Adoption Center', 'Family Room', 'Wild West', 'Adoption Center']
GOTO_BUTTONS = {'Adoption Center': ('global66aacc', 0x3c90)}  # Sprite_Adpt's Go To; elsewhere Sprite_Case's
CASE_GOTO = ('global66ab54', 0x3ca4)
# Rectangles on the screen. The frame is the stage below the game's menu bar.
JS = r"""
window.phoneFrame={
 rect(e){const b=e.getBoundingClientRect();return{left:b.left,top:b.top,right:b.right,bottom:b.bottom};},
 shown(e){return e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';},
 frame(){const stage=this.rect(document.querySelector('[data-game-view]')),bar=document.querySelector('[data-native-window-class] > [role=menubar]'),touch=document.querySelector('[data-touch-bar]');
  return{screen:{left:0,top:0,right:innerWidth,bottom:innerHeight},stage,menuBar:bar?this.rect(bar):null,touchBar:touch&&touch.offsetHeight?this.rect(touch):null,coarsePointer:matchMedia('(pointer: coarse)').matches,frame:{...stage,top:bar?bar.getBoundingClientRect().bottom:stage.top}};},
 // On top at a point: what the browser would give a touch there is the element or lies in it.
 onTop(e,x,y){const hit=document.elementFromPoint(x,y);return!!hit&&(hit===e||e.contains(hit));},
 centre(e){const b=e.getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2];},
 scroller(d){return[d,...d.querySelectorAll('*')].find(e=>['auto','scroll'].includes(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+2&&e.clientHeight>40)??null;},
 last(d,css){const shown=[...d.querySelectorAll('button')].filter(b=>this.shown(b));if(!css)return shown.at(-1)??null;return css.startsWith('text=')?shown.find(b=>b.textContent.trim()===css.slice(5))??null:d.querySelector(css);},
 measure(sel){const d=document.querySelector(sel),out={...this.frame(),dialog:this.rect(d),transform:d.style.transform,overlayTransform:d.parentElement.style.transform};
  const caption=d.querySelector('.nd-caption'),close=d.querySelector('.nd-close'),box=this.scroller(d);
  if(caption&&this.shown(caption)){const r=this.rect(caption);out.caption={...r,onTop:this.onTop(d,r.left+20,(r.top+r.bottom)/2)};}
  if(close&&this.shown(close)){const r=this.rect(close);out.close={...r,onTop:this.onTop(close,...this.centre(close))};}
  if(box){box.scrollTop=0;const b=this.rect(box),kids=[...box.children].filter(k=>k.tagName!=='CANVAS'&&this.shown(k)&&getComputedStyle(k).position!=='fixed'&&k.getBoundingClientRect().height>0);
   out.scroll={...b,client:box.clientHeight,content:box.scrollHeight,firstTop:kids.length?Math.min(...kids.map(k=>k.getBoundingClientRect().top)):null};}
  return out;},
 // The last button, brought into view as a touch scroll would bring it (the boxes that scroll it, never the page).
 reach(sel,css){const d=document.querySelector(sel),b=this.last(d,css);if(!b)return null;b.scrollIntoView({block:'nearest',inline:'nearest'});
  const r=this.rect(b),c=this.centre(b);return{...r,label:(b.getAttribute('aria-label')||b.textContent).trim(),x:c[0],y:c[1],onTop:this.onTop(b,...c),disabled:b.disabled===true,page:[scrollX,scrollY,document.scrollingElement.scrollTop]};},
 // A popup of the game (the Go To menu, or its open submenu): its rows as drawn on the screen.
 popup(sel){const p=document.querySelector(sel),rows=[...p.children].filter(e=>e.getAttribute('role')==='menuitem');
  return{...this.frame(),popup:this.rect(p),transform:p.style.transform,client:p.clientHeight,content:p.scrollHeight,scrollTop:p.scrollTop,
   rows:rows.map(e=>{const b=e.getBoundingClientRect();return{text:e.textContent,height:b.height,font:parseFloat(getComputedStyle(e).fontSize)*b.height/e.offsetHeight,submenu:e.hasAttribute('aria-haspopup'),disabled:e.disabled};})};},
 // One row of it, brought into view inside the popup.
 row(sel,text){const p=document.querySelector(sel),b=[...p.children].find(e=>e.getAttribute('role')==='menuitem'&&e.textContent===text);if(!b)return null;b.scrollIntoView({block:'nearest'});
  const c=this.centre(b);return{...this.rect(b),text,x:c[0],y:c[1],onTop:this.onTop(b,...c),scrollTop:p.scrollTop,page:[scrollX,scrollY,document.scrollingElement.scrollTop]};},
 menu(){const m=[...document.querySelectorAll('[role=menubar] [role=menu]')].filter(e=>this.shown(e)).at(-1);if(!m)return null;const rows=[...m.querySelectorAll('[role^=menuitem]')].filter(e=>this.shown(e)),last=rows.at(-1);
  last.scrollIntoView({block:'nearest'});const c=this.centre(last);return{...this.frame(),menu:this.rect(m),rows:rows.length,last:{...this.rect(last),label:last.textContent.trim(),onTop:this.onTop(last,...c)},page:[scrollX,scrollY]};},
};"""
EDGE = 0.75  # pixels: rectangles are fractional on a scaled page


def inside(inner, outer):
    return inner['left'] >= outer['left'] - EDGE and inner['top'] >= outer['top'] - EDGE and inner['right'] <= outer['right'] + EDGE and inner['bottom'] <= outer['bottom'] + EDGE


def beyond(inner, outer):
    """How far `inner` reaches past each edge of `outer`, for the evidence."""
    return {edge: round(max(0, (outer[edge] - inner[edge]) if edge in ('left', 'top') else (inner[edge] - outer[edge])), 1) for edge in ('left', 'top', 'right', 'bottom')}


def serve():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True},
                       mods_config=ModsConfig(enabled=True, catalog_url=None, allowed_origins=(), local_import=True))
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def open_page(browser, origin, runtime, before, **context_options):
    context = browser.new_context(**context_options)
    if before:
        def serve_file(file): return lambda route: route.fulfill(content_type='text/javascript', body=file.read_bytes())
        for file in sorted(before.glob('*.js')): context.route('**/' + file.name, serve_file(file))
    page, errors, poll, tick = start(context, origin, runtime)
    assert ('worker' if application_worker(page) else 'main') == runtime
    page.evaluate(JS)
    return context, page, errors, poll, tick


def choose(page, menu, item):
    page.get_by_role('menubar').get_by_role('menuitem', name=menu, exact=True).click()
    page.get_by_role('menuitem', name=item, exact=True).click()


def settle(page, selector):
    """The dialog is shown, is not busy, and its rectangle has held still for half a second (the phone layout arranges
    it on the frame after it appears, and again when its content arrives)."""
    page.locator(selector).first.wait_for(state='visible', timeout=60000)
    page.wait_for_function("s=>document.querySelector(s)?.getAttribute('aria-busy')!=='true'", arg=selector, timeout=60000)
    last = None; still = 0
    for _ in range(60):
        page.wait_for_timeout(125)
        now = page.evaluate("s=>{const d=document.querySelector(s),b=d.getBoundingClientRect();return[b.left,b.top,b.right,b.bottom,d.querySelectorAll('*').length];}", selector)
        still = still + 1 if now == last else 0; last = now
        if still >= 4: return
    raise AssertionError(('the dialog never held still', selector, last))


def close_left_open(page):
    """After a finding: whatever is still open is closed, so the next case starts from the game."""
    for _ in range(4):
        if not page.evaluate("()=>[...document.querySelectorAll('[role=dialog],[role=alertdialog],dialog[open],[role=menubar] [role=menu]')].some(e=>e.getClientRects().length>0)"): return
        page.keyboard.press('Escape'); page.wait_for_timeout(300)


def check_dialog(page, size, case, out, findings, phone):
    name, menu, item, selector, last_css, press_css = case
    label = f'{size[0]}x{size[1]} {name}'; row = {}
    def finding(text, detail): findings.append(f'{label}: {text}'); row.setdefault('findings', []).append({'what': text, **detail})
    choose(page, menu, item); settle(page, selector)
    m = page.evaluate('s=>phoneFrame.measure(s)', selector); row['opened'] = m
    page.screenshot(path=str(out / f'{name}.png'))
    if not phone:
        # The desktop page: the phone layout styles nothing.
        if m['transform'] or m['overlayTransform']: finding('the phone layout styled a desktop dialog', {'transform': m['transform'], 'overlay': m['overlayTransform']})
    else:
        frame = m['frame']
        if not inside(m['dialog'], frame): finding('outside the game frame', {'beyond': beyond(m['dialog'], frame)})
        for part in ('caption', 'close'):
            if part in m and not (inside(m[part], frame) and m[part]['onTop']): finding(f'its {part} is not reachable', {part: m[part], 'beyond': beyond(m[part], frame)})
        if 'scroll' in m:
            s = m['scroll']
            if not inside(s, frame): finding('its scroll box is outside the game frame', {'beyond': beyond(s, frame)})
            if s['firstTop'] is not None and s['firstTop'] < s['top'] - EDGE: finding('its content is cut at the top', {'firstTop': s['firstTop'], 'boxTop': s['top']})
    # Bring both ways to confirm or discard a pending pet limit into view.
    buttons = [last_css] + (['[data-native-control-id="1"]', '[data-native-control-id="2"]'] if name == 'general-options' else [])
    for css in buttons:
        b = page.evaluate('([s,c])=>phoneFrame.reach(s,c)', [selector, css]); row.setdefault('buttons', []).append(b)
        if not b: finding('no last button', {}); continue
        if any(b['page']): finding('the page scrolled', {'page': b['page']})
        if phone and not (inside(b, m['frame']) and b['onTop']): finding(f"{b['label']} cannot be brought into the frame", {'button': b, 'beyond': beyond(b, m['frame'])})
        if css is last_css: page.screenshot(path=str(out / f'{name}-end.png'))
    if phone and name == 'general-options':
        # Fitted again, the scrolled list keeps its place.
        was = page.evaluate("s=>{const top=phoneFrame.scroller(document.querySelector(s)).scrollTop,w=document.querySelector('[aria-label=\"Petz game\"]'),n=document.createElement('span');w.appendChild(n);n.remove();return top;}", selector)
        page.wait_for_timeout(500); now = page.evaluate('s=>phoneFrame.scroller(document.querySelector(s))?.scrollTop??null', selector); row['fittedAgain'] = [was, now]
        if not (was > 0 and now == was): finding('its list did not keep its place when the page was fitted again', {'scrollTop': [was, now]})
    press = page.evaluate('([s,c])=>phoneFrame.reach(s,c)', [selector, press_css]); row['pressed'] = press
    if phone and not (press and inside(press, m['frame']) and press['onTop'] and not press['disabled']): finding('its closing button cannot be pressed in the frame', {'button': press})
    try:
        if phone: page.touchscreen.tap(press['x'], press['y'])
        else: page.mouse.click(press['x'], press['y'])
        page.locator(selector).first.wait_for(state='detached', timeout=15000); row['closed'] = True
    except Exception as error:
        finding('pressing its closing button did not close it', {'error': str(error)[:300]}); close_left_open(page)
    return row


def check_page_dialog(page, size, case, out, findings):
    name, menu, item, selector, *closer = case
    label = f'{size[0]}x{size[1]} {name}'; row = {}
    if menu: choose(page, menu, item)
    else: assert native(page, POST, item), (label, 'WM_COMMAND not posted')
    settle(page, selector)
    m = page.evaluate('s=>phoneFrame.measure(s)', selector); row['opened'] = m; page.screenshot(path=str(out / f'{name}.png'))
    if not inside(m['dialog'], m['screen']): findings.append(f'{label}: outside the screen'); row['beyond'] = beyond(m['dialog'], m['screen'])
    b = page.evaluate('([s,c])=>phoneFrame.reach(s,c)', [selector, None]); row['pressed'] = b
    if not (b and inside(b, m['screen']) and b['onTop']): findings.append(f'{label}: its last button cannot be brought onto the screen')
    if closer:
        b = page.evaluate('([s,c])=>phoneFrame.reach(s,c)', [selector, closer[0]]); row['closer'] = b
        if not (b and inside(b, m['screen']) and b['onTop']): findings.append(f'{label}: its closing button cannot be brought onto the screen')
    try: page.touchscreen.tap(b['x'], b['y']); page.locator(selector).first.wait_for(state='detached', timeout=15000); row['closed'] = True
    except Exception as error: findings.append(f'{label}: pressing its closing button did not close it'); row['error'] = str(error)[:300]; close_left_open(page)
    return row


def close_game(page):
    """The game's own Exit, its question answered Yes. Returns what the closed game still holds, which is recorded and not
    judged here (the checks of the game's Close judge it)."""
    request_close(page); until = time.monotonic() + 150
    while True:
        current = page.evaluate('entryModule.applicationSession.snapshot()')
        assert current['phase'] != 'failed' and not current.get('error'), current
        if current['phase'] == 'closed': return current['application']
        assert time.monotonic() < until, ('the game did not close', current)
        yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
        if yes.count() and yes.is_visible(): yes.click()
        page.wait_for_timeout(100)


def check_held(held, findings):
    """The closed game holds nothing. Dialog 190's WM_PAINT (40c170..40c1c8) loads the Area's menu icon (4ce6c0), which
    neither it nor its drawing helper 41a0a0 deletes in the original; the port deletes it once 41a0a0 has drawn it, so
    the About Area openings leave no bitmap either. Every owner is released."""
    for key in ('graphics', 'heap', 'stack', 'audio', 'watchers', 'windows', 'display', 'messages'):
        if not all(v == 0 or v is False for v in held[key].values()): findings.append(f'closed game: {key} still holds {held[key]}')
    if not (held['mixers'] == 0 and held['input']['windows'] == 0 and not held['input']['captured'] and held['input']['disposed']):
        findings.append(f"closed game: mixers {held['mixers']}, input {held['input']}")


def check_closed(page, size, out, findings):
    """The game closed: the page's own File menu opens the Picture Gallery, which lies on the screen below that menu's
    bar and clear of the touch bar; its caption's close button is pressed (the gallery has no Close button below). (This step opened File Manager; the page's own File menu has
    had no File Manager row since 2026-11-21 at the latest: attachBrowserIdleFileMenu hides it. The Picture Gallery is
    the page-owned window that menu has.)"""
    label = f'{size[0]}x{size[1]} picture-gallery (game closed)'; selector = PANEL.format('picture-gallery')
    page.locator('[data-game-controls] [role=menubar]').get_by_role('menuitem', name='File', exact=True).click()
    page.get_by_role('menuitem', name='Picture Gallery...', exact=True).click(); settle(page, selector)
    row = page.evaluate("""s=>{const f=phoneFrame,d=document.querySelector(s),touch=document.querySelector('[data-touch-bar]');
     return{screen:{left:0,top:0,right:innerWidth,bottom:innerHeight},dialog:f.rect(d),menuBar:f.rect(document.querySelector('[data-game-controls] [role=menubar]')),touchBar:touch.offsetHeight?f.rect(touch):null,button:f.reach(s,'.nd-close')};}""", selector)
    page.screenshot(path=str(out / 'picture-gallery-game-closed.png'))
    d, bar, b = row['dialog'], row['touchBar'], row['button']
    clear = lambda r: not bar or r['bottom'] <= bar['top'] + EDGE or r['right'] <= bar['left'] + EDGE  # the bar is not shown while no game runs
    if not (inside(d, row['screen']) and d['top'] >= row['menuBar']['bottom'] - EDGE and clear(d)): findings.append(f'{label}: over the File menu bar, the touch bar or the screen edge')
    if not (b and clear(b) and inside(b, row['screen']) and b['onTop']): findings.append(f'{label}: its close button cannot be brought into view')
    try: page.touchscreen.tap(b['x'], b['y']); page.locator(selector).first.wait_for(state='detached', timeout=15000); row['closed'] = True
    except Exception as error: findings.append(f'{label}: pressing its close button did not close it'); row['error'] = str(error)[:300]; close_left_open(page)
    return row


def open_goto(page, phone):
    """The room's Go To button, touched (or clicked on the desktop page) until the popup shows: a pet in front of the
    button takes a press, as it would a player's. Returns the room, or None."""
    area = native(page, AREA); button = GOTO_BUTTONS.get(area, CASE_GOTO); popup = page.locator(GOTO)
    for _ in range(6):
        point = native(page, BUTTON, [button[0], button[1], None])
        if phone: page.touchscreen.tap(point['x'], point['y'])
        else: page.mouse.move(point['x'], point['y']); page.mouse.down(); page.wait_for_timeout(150); page.mouse.up()
        try: popup.first.wait_for(state='visible', timeout=4000); page.wait_for_timeout(600); return area  # arranged on the next frame
        except Exception: page.wait_for_timeout(1500)
    return None


def check_goto(page, size, destination, out, findings, poll, tick):
    """The Go To popup in phone mode: every row at least 44 pixels high, the popup inside the game frame, its list
    scrolled by a finger where it is taller, every row brought into view inside the frame and on top, the Custom Scenes
    submenu the same, and a touch on `destination`'s row travels there."""
    label = f'{size[0]}x{size[1]} go-to'; row = {'destination': destination}
    def finding(text, detail=None): findings.append(f'{label}: {text}'); row.setdefault('findings', []).append({'what': text, 'detail': detail})
    row['from'] = open_goto(page, True)
    if not row['from']: finding('the popup did not open'); return row
    m = page.evaluate('s=>phoneFrame.popup(s)', GOTO); row['opened'] = m; page.screenshot(path=str(out / 'go-to.png')); frame = m['frame']
    low = min(r['height'] for r in m['rows']); row['lowestRow'] = low
    if low < 43.9: finding(f'rows {low:g} pixels high', {'heights': sorted({round(r['height'], 1) for r in m['rows']})})
    if not inside(m['popup'], frame): finding('outside the game frame', {'beyond': beyond(m['popup'], frame)})
    if m['content'] > m['client'] + 2:
        # A finger moved 150 pixels up over the list scrolls it, and the list keeps its place afterwards.
        x, y = (m['popup']['left'] + m['popup']['right']) / 2, min(m['popup']['bottom'], frame['bottom']) - 60; cdp = page.context.new_cdp_session(page)
        touch = lambda kind, at=None: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if at is None else [{'id': 1, 'x': x, 'y': at}]})
        touch('touchStart', y)
        for i in range(1, 11): touch('touchMove', y - 15 * i); page.wait_for_timeout(16)
        touch('touchEnd'); page.wait_for_timeout(700); cdp.detach()
        row['swiped'] = page.evaluate("s=>document.querySelector(s)?.scrollTop??null", GOTO)
        if row['swiped'] is None: finding('a swipe over the list closed the popup'); return row
        if row['swiped'] < 50: finding('a swipe did not scroll the list, or the list did not keep its place', {'scrollTop': row['swiped']})
    # Every row, the last one first: brought into view it lies inside the frame, on top.
    reached = [page.evaluate('([s,t])=>phoneFrame.row(s,t)', [GOTO, r['text']]) for r in [m['rows'][-1]] + m['rows']]; row['reached'] = reached
    page.screenshot(path=str(out / 'go-to-end.png'))
    lost = [r['text'] for r in reached if not (inside(r, frame) and r['onTop']) or any(r['page'])]
    if lost: finding('rows that cannot be brought into the frame', {'rows': lost})
    # Custom Scenes: its submenu's rows and place.
    custom = next((r for r in m['rows'] if r['submenu']), None)
    if custom:
        at = page.evaluate('([s,t])=>phoneFrame.row(s,t)', [GOTO, custom['text']]); page.touchscreen.tap(at['x'], at['y'])
        try:
            page.locator(SUBMENU).first.wait_for(state='visible', timeout=5000); page.wait_for_timeout(600)
            sub = page.evaluate('s=>phoneFrame.popup(s)', SUBMENU); row['submenu'] = sub; page.screenshot(path=str(out / 'go-to-submenu.png'))
            if min(r['height'] for r in sub['rows']) < 43.9: finding('submenu rows lower than 44 pixels', {'heights': [r['height'] for r in sub['rows']]})
            if not inside(sub['popup'], frame): finding('its submenu is outside the game frame', {'beyond': beyond(sub['popup'], frame)})
            page.keyboard.press('Escape'); page.locator(SUBMENU).first.wait_for(state='detached', timeout=5000)
        except Exception as error: finding('the Custom Scenes submenu did not open and close', {'error': str(error)[:300]})
    # A touch on the destination's row travels there.
    at = page.evaluate('([s,t])=>phoneFrame.row(s,t)', [GOTO, destination]); row['touched'] = at
    try:
        page.touchscreen.tap(at['x'], at['y']); page.locator(GOTO).first.wait_for(state='detached', timeout=15000)
        arrive(page, poll, tick, destination)
    except Exception as error: finding(f'a touch on {destination} did not travel there', {'error': str(error)[:300], 'area': native(page, AREA)}); close_left_open(page)
    row['area'] = native(page, AREA)
    # A room's first-visit notice is answered.
    notice = page.locator('dialog[role=alertdialog][open]')
    if notice.count(): row['notice'] = notice.first.inner_text(); notice.first.get_by_role('button').first.click(); notice.first.wait_for(state='detached')
    return row


def check_menu(page, size, menu, out, findings):
    label = f'{size[0]}x{size[1]} {menu} menu'
    page.get_by_role('menubar').get_by_role('menuitem', name=menu, exact=True).click(); page.wait_for_timeout(400)
    m = page.evaluate('()=>phoneFrame.menu()'); page.screenshot(path=str(out / f'menu-{menu.lower()}.png'))
    if not m: findings.append(f'{label}: did not open'); return None
    room = {**m['stage'], 'top': m['menuBar']['bottom']}
    if not inside(m['menu'], room): findings.append(f'{label}: outside the stage below the bar'); m['beyond'] = beyond(m['menu'], room)
    if not (inside(m['last'], room) and m['last']['onTop']) or any(m['page']): findings.append(f"{label}: its last row ({m['last']['label']}) cannot be brought into view")
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    return m


def run(browser, origin, runtime, out, before, result, findings):
    context, page, errors, poll, tick = open_page(browser, origin, runtime, before, viewport={'width': PHONES[0][0], 'height': PHONES[0][1]}, is_mobile=True, has_touch=True)
    try:
        for size in PHONES:
            page.set_viewport_size({'width': size[0], 'height': size[1]}); page.wait_for_timeout(800)
            folder = out / f'{size[0]}x{size[1]}'; folder.mkdir(parents=True, exist_ok=True); rows = {}
            layout = page.evaluate('()=>phoneFrame.frame()'); rows['layout'] = layout
            assert layout['touchBar'], ('the touch bar is not shown', size, layout)
            # The bar is below the stage (upright) or beside it (sideways), and the stage does not reach over it.
            assert layout['stage']['bottom'] <= layout['touchBar']['top'] + EDGE or layout['stage']['right'] <= layout['touchBar']['left'] + EDGE, (size, layout)
            page.screenshot(path=str(folder / 'game.png'))
            for menu in MENUS: rows[f'menu {menu}'] = check_menu(page, size, menu, folder, findings)
            for case in CASES: rows[case[0]] = check_dialog(page, size, case, folder, findings, True); print(runtime, f'{size[0]}x{size[1]}', case[0], flush=True)
            for case in PAGE_DIALOGS: rows[case[0]] = check_page_dialog(page, size, case, folder, findings)
            result['sizes'][f'{size[0]}x{size[1]}'] = rows
        # The Go To popup at each size, travelling from room to room.
        for size, destination in zip(PHONES, TRAVELS):
            page.set_viewport_size({'width': size[0], 'height': size[1]}); page.wait_for_timeout(800)
            result['sizes'][f'{size[0]}x{size[1]}']['go-to'] = check_goto(page, size, destination, out / f'{size[0]}x{size[1]}', findings, poll, tick); print(runtime, f'{size[0]}x{size[1]}', 'go-to', flush=True)
        # The game closed (the page's own File menu), upright and sideways.
        result['closed'] = close_game(page); result['gameClosed'] = {}
        check_held(result['closed'], findings)  # About Area is opened once at each size
        for size in (PHONES[0], PHONES[3]):
            page.set_viewport_size({'width': size[0], 'height': size[1]}); page.wait_for_timeout(800)
            result['gameClosed'][f'{size[0]}x{size[1]}'] = check_closed(page, size, out / f'{size[0]}x{size[1]}', findings)
        assert not errors, errors
    finally: context.close()


def run_desktop(browser, origin, runtime, out, before, result, findings):
    # The desktop page, without touch: nothing here is the phone layout's.
    context, page, errors, poll, tick = open_page(browser, origin, runtime, before, viewport={'width': 1200, 'height': 900})
    try:
        folder = out / '1200x900'; folder.mkdir(parents=True, exist_ok=True); rows = {}
        for case in CASES: rows[case[0]] = check_dialog(page, (1200, 900), case, folder, findings, False)
        # The Go To popup as the desktop page draws it: its picture (go-to-popup.png) is compared between runs.
        if open_goto(page, False):
            rows['go-to'] = page.evaluate('s=>phoneFrame.popup(s)', GOTO); page.locator(GOTO).first.screenshot(path=str(folder / 'go-to-popup.png')); page.screenshot(path=str(folder / 'go-to.png'))
            if rows['go-to']['transform'] or {r['height'] for r in rows['go-to']['rows']} != {29}: findings.append('1200x900 go-to: the desktop popup is not the original one (29-pixel rows, no phone style)')
            page.keyboard.press('Escape'); page.locator(GOTO).first.wait_for(state='detached', timeout=5000)
        else: findings.append('1200x900 go-to: the popup did not open')
        result['sizes']['1200x900'] = rows
        assert not errors, errors
    finally: context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0]); parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, default=ROOT / 'local/phone-dialog-frame'); parser.add_argument('--before-source', type=Path)
    args = parser.parse_args(); out = args.out / args.runtime; out.mkdir(parents=True, exist_ok=True)
    result = {'runtime': args.runtime, 'scope': 'Chromium emulation (is_mobile, has_touch, touch-primary launch arguments); no physical phone', 'beforeSource': str(args.before_source) if args.before_source else None, 'sizes': {}, 'status': 'running'}
    findings = []; server = serve()
    try:
        with sync_playwright() as p:
            # The phone sizes in a browser that is a touch-primary device, the desktop page in one that is not.
            for part, device in ((run, TOUCH_DEVICE_ARGS), (run_desktop, [])):
                browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu', *device])
                try: part(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.before_source, result, findings)
                finally: browser.close()
        result['status'] = 'failed' if findings else 'passed'
    except BaseException:
        result.update(status='failed', error=traceback.format_exc()); raise
    finally:
        server.shutdown(); server.server_close(); result['findings'] = findings
        (out / 'evidence.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    print(json.dumps({'runtime': args.runtime, 'status': result['status'], 'findings': findings}, indent=1), flush=True)
    assert not findings, f'{len(findings)} findings'


if __name__ == '__main__':
    main()
