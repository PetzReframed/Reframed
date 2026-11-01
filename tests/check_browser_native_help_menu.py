"""Help menu items on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center.
- The Help menu shows the rows of the original MENU 120 Help popup, with its
  labels, order and separators (web/content/help-menu.json).
- Help > About... (WM_COMMAND 0x4e38 -> 4046b0 -> DoAboutDialog 40bef0) must show
  dialog 129, captioned with about.md's front-matter title ("About Petz5 Reframed"): its list box holds the original strings from 1400 on (40bf70's
  loop, which skips a missing id unless it is a multiple of ten), the version
  label reads "Version:  5.00.00" (MakeVersionString 479250 of 0x5000000) and
  the world holds still until OK. Above the original client area the window
  shows the port's About page (web/content/about.md) in a "Petz5 Reframed"
  group box, as a scrolling white box like the credits list box, whose links
  open a new tab on a click or Enter; a "Petz5 Original" group box frames the
  credits list box. The client and its controls keep the template layout. With Ctrl and
  Shift held the version label shows Shell +555 instead.
- Help > About Area... (0x4e39 -> 40c350) must show dialog 190 with the Adoption
  Center's text (DownloadArea::LoadAreaAboutText 4b09b0: the module's
  About_AdoptionCenter.txt lists string 703), its label and the area icon
  painted into the hidden static 0x4be; then, after Go To the Family Room, the
  Family Room's text (strings 733..735).
- Help > Help... (0x4e34 -> DoHelpThing 40a080 -> WinHelpA HELP_FORCEFILE on
  the root's petz5.hlp) must open the page's help viewer with the converted
  Petz5.hlp/Petz5.cnt: the Help Topics contents, a topic, a jump into another
  topic's middle (Web Menu), Back, >>, the Index and Close. The port's Help
  page (web/content/help.md) is the first Contents entry and an Index keyword,
  drawn with the fonts of the original topics. The game keeps running while
  it is open, as beside WinHelp.
- Help > How To Order... (0x4e35 -> DoIntroExitDialogs(3, true, false) 419980)
  must show the Intro module's order page; OK ends it. Help > Startup
  Screens... (0x4e36 -> DoIntroExitDialogs(2, true, false)) must walk the
  startup pages with Next to the end. Both hold the world still. The Welcome
  page (2006) must show the paragraphs of web/content/intro-page-1.md (port
  addition; the original text when it has none) in its three text Statics,
  top to bottom; tests/check_browser_intro_pages.py covers the page files.
- Every dialog (129, 190, 2000, 2006, 2007) must have its template's classic
  layout (tests/native_dialog_geometry.py).
PETZ_GAME_DIR names the original installation whose string table gives the
expected texts. The page runs in its default worker runtime; --runtime main
pins the main-thread runtime instead."""
import argparse, json, os, re, threading
from pathlib import Path
import pefile
from playwright.sync_api import sync_playwright
from petz.native_help_resources import HELP_CONTENTS_FILE, HELP_FILE, convert_help
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.check_browser_native_options import start
from tests.native_dialog_geometry import check_dialog_geometry

MODAL = "R=>R.owners.world.getShlGlobals().field550"
# The Welcome page's original text as shown, and web/content/intro-page-1.md's paragraphs (null without any).
WELCOME_SHOWN = ['DAY  NIGHT CYCLES - Spend Day and Night playing with your petz in all the scenes.',
                 'NEW LITTERZ - Dogz and Catz can now have 1-4 unique Puppyz and Kittenz.',
                 'MINI GAMES - Now you can play 5 different mini games with your Petz!']
WELCOME_FILE = "async()=>{const m=await import('/browser-intro-pages.js'),r=await fetch('/content/intro-page-1.md',{cache:'no-store'});return r.ok?m.parseIntroPage(await r.text()).texts:null;}"
TEXTS = "d=>[...d.querySelectorAll('.nd-static')].filter(e=>e.offsetParent).sort((a,b)=>parseFloat(a.style.top)-parseFloat(b.style.top)||parseFloat(a.style.left)-parseFloat(b.style.left)).map(e=>e.textContent)"
# Distinct colours of the dialog canvas inside a control's own rectangle (the window platform positions hidden controls too).
ICON = """id=>{const d=document.querySelector('[data-native-dialog-id="190"]'),canvas=d.querySelector('canvas'),node=d.querySelector(`[data-native-control-id="${id}"]`),px=v=>Number.parseFloat(v)||0;
 const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;const g=copy.getContext('2d');g.drawImage(canvas,0,0);
 const p=g.getImageData(px(node.style.left),px(node.style.top),Math.max(1,px(node.style.width)),Math.max(1,px(node.style.height))).data,colors=new Set();for(let i=0;i<p.length;i+=4)colors.add((p[i]<<16)|(p[i+1]<<8)|p[i+2]);return colors.size;}"""


def exe_strings():
    pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
    table = {}
    for kind in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        if kind.id != 6: continue
        for block in kind.directory.entries:
            entry = block.directory.entries[0].data.struct
            raw, at = pe.get_data(entry.OffsetToData, entry.Size), 0
            for i in range(16):
                n = int.from_bytes(raw[at:at + 2], 'little'); at += 2
                if n: table[(block.id - 1) * 16 + i] = raw[at:at + 2 * n].decode('utf-16le')
                at += 2 * n
    return table


def original_help_menu():
    """The Help popup of MENU 120 as menu rows: labels without '&', '-' for a separator."""
    pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
    kind = next(k for k in pe.DIRECTORY_ENTRY_RESOURCE.entries if k.id == 4)
    entry = next(e for e in kind.directory.entries if e.id == 120).directory.entries[0].data.struct
    data, at, rows, popup = pe.get_data(entry.OffsetToData, entry.Size), 4, [], None
    while at < len(data):
        flags = int.from_bytes(data[at:at + 2], 'little'); at += 2
        if not flags & 0x10: at += 2
        end = at
        while data[end:end + 2] != bytes(2): end += 2
        text = data[at:end].decode('utf-16le'); at = end + 2
        if flags & 0x10: popup = text; continue
        if popup == '&Help': rows.append(text.replace('&', '') if text else '-')
    return rows


def menu_rows(page, top='Help'):
    """The open menu's rows as shown: labels, '-' for a separator."""
    page.get_by_role('menubar').get_by_role('menuitem', name=top, exact=True).click()
    rows = page.get_by_role('menubar').get_by_role('menu').evaluate("p=>[...p.children].map(n=>n.tagName==='HR'?'-':n.textContent)")
    page.keyboard.press('Escape')
    return rows


def port_title(name):
    return (Path(__file__).parents[1] / 'web' / 'content' / name).read_text(encoding='utf-8').splitlines()[0].removeprefix('# ')


def about_rows(strings):
    rows, n = [], 0
    while True:
        id = 0x578 + n; n += 1
        if id in strings: rows.append(strings[id])
        elif id % 10 == 0: return rows


def help_menu(page, item):
    page.get_by_role('menubar').get_by_role('menuitem', name='Help', exact=True).click()
    page.get_by_role('menuitem', name=re.compile(item, re.I)).click()


def converted_help():
    game = Path(os.environ['PETZ_GAME_DIR'])
    return convert_help((game / HELP_FILE).read_bytes(), (game / HELP_CONTENTS_FILE).read_bytes())


def running(page, tick):
    before = tick(); page.wait_for_timeout(1000); return tick() - before


def viewer_topic(viewer, help, title):
    viewer.page.wait_for_function("t=>document.querySelector('[data-help-viewer=true]').getAttribute('aria-label')===t", arg=f"{help['title']}: {title}", timeout=15000)
    return viewer.get_attribute('aria-label')


# The computed font of a topic region's first text: family, size, weight and colour.
FONT = "e=>{const s=getComputedStyle(e.querySelector('span'));return [s.fontFamily,s.fontSize,s.fontWeight,s.color];}"


# The classic WinHelp look: two classic windows (topic and Help Topics) with classic close buttons, the
# Contents and Index tabs, Display / Print... (greyed) / Cancel, the book and page icons loaded (blob: images).
LOOK = """v=>{const t=v.querySelector('[data-help-topics=true]'),w=[...v.children];return {topics:t.querySelector('.nd-caption span').textContent,windows:w.map(x=>x.className),
 closes:w.map(x=>x.querySelector('.nd-caption>button').className),tabs:[...t.querySelectorAll('[role=tab]')].map(x=>x.textContent),
 buttons:[...t.querySelectorAll('.nd-push')].map(x=>x.textContent),printDisabled:[...t.querySelectorAll('.nd-push')][1].disabled,
 icons:[...t.querySelectorAll('[role=tree] img')].every(i=>i.complete&&i.naturalWidth===16),topic:w[0].querySelector('.nd-caption span').textContent};}"""


def port_topic(viewer, help, title, text=None):
    """Open the port's Help page, the first topic of the open "Petz5 Reframed" book in Help Topics Contents."""
    row = viewer.locator('[data-help-topics=true] [role=treeitem][data-help-row="Petz5 Reframed"] + [role=group] > [role=treeitem]').first
    assert row.get_attribute('data-help-row') == title, row.get_attribute('data-help-row')
    row.dblclick()
    region = lambda name: viewer.locator(f'[data-help-region={name}]')
    return {'topic': viewer_topic(viewer, help, title), 'header': region('nonScroll').evaluate(FONT), 'body': region('body').evaluate(FONT),
            'text': region('body').inner_text(), 'bullets': region('body').locator('img').count(),
            'bulletsShown': region('body').locator('img').evaluate_all('i=>i.every(x=>x.complete&&x.naturalWidth>0)'), 'previous': viewer.get_by_role('button', name='<<').is_disabled()}


def help_viewer(page, tick, help, label=r'^Help\.\.\.$'):
    help_menu(page, label)
    viewer = page.locator('[data-help-viewer=true]'); viewer.wait_for(state='visible', timeout=60000)
    panel = viewer.locator('[data-help-topics=true]'); panel.wait_for(state='visible', timeout=15000)
    title = port_title('help.md')
    books = ['Petz5 Reframed', title, 'Petz5 Original'] + [row['text'] for row in help['contents'] if row['topic'] is None]
    out = {'books': panel.locator('[role=treeitem]:visible').evaluate_all('rows=>rows.map(r=>r.dataset.helpRow)'), 'default': viewer.get_attribute('aria-label'),
           'ticksWhileOpen': running(page, tick), 'modal': native(page, MODAL)}
    assert out['books'] == books and out['default'] == f"{help['title']}: {help['topics'][help['defaultTopic']]['title']}", out
    assert out['ticksWhileOpen'] > 0 and out['modal'] == 0, out
    out['look'] = viewer.evaluate(LOOK)
    assert out['look'] == {'topics': f"Help Topics: {help['title']}", 'windows': ['nd-window nd-frame3'] * 2, 'closes': ['nd-close'] * 2, 'tabs': ['Contents', 'Index'],
                           'buttons': ['Display', 'Print...', 'Cancel'], 'printDisabled': True, 'icons': True, 'topic': help['title']}, out
    # The default topic (Welcome) under the panel gives the original heading and text fonts.
    welcome = {'header': viewer.locator('[data-help-region=nonScroll]').evaluate(FONT), 'body': viewer.locator('[data-help-region=body]').evaluate(FONT)}
    out['port'] = port_topic(viewer, help, title)
    assert [out['port']['header'], out['port']['body']] == [welcome['header'], welcome['body']] and 'Debug' in out['port']['text'], (out, welcome)
    assert out['port']['bullets'] > 0 and out['port']['bulletsShown'] and out['port']['previous'], out
    viewer.get_by_role('button', name='Help Topics').click()
    panel.get_by_role('tab', name='Index').click()
    panel.get_by_label(re.compile('first few letters')).fill(title)
    panel.get_by_role('button', name='Display').click()
    out['portIndex'] = viewer_topic(viewer, help, title)
    viewer.get_by_role('button', name='Help Topics').click()
    panel.get_by_role('tab', name='Contents').click()
    panel.locator('[data-help-row="Navigating Petz 5 Using the Menu Bar"]').dblclick()
    panel.locator('[data-help-row="Menu Bar"]').dblclick()
    out['topic'] = viewer_topic(viewer, help, 'Menu Bar')
    viewer.locator('[data-help-region=body] a', has_text='Web Menu').first.click()
    out['jump'] = viewer_topic(viewer, help, 'Options Menu')
    out['jumpScroll'] = viewer.locator('[data-help-region=body]').evaluate('e=>e.scrollTop')
    assert out['jumpScroll'] > 0, out
    viewer.get_by_role('button', name='Back').click(); out['back'] = viewer_topic(viewer, help, 'Menu Bar')
    menu_bar = next(i for i, t in enumerate(help['topics']) if t['title'] == 'Menu Bar')
    following = help['topics'][help['topics'][menu_bar]['next']]['title']
    viewer.get_by_role('button', name='>>').click(); out['next'] = viewer_topic(viewer, help, following)
    viewer.get_by_role('button', name='Help Topics').click()
    panel.get_by_role('tab', name='Index').click()
    panel.get_by_label(re.compile('first few letters')).fill('About')
    panel.get_by_role('button', name='Display').click()
    keyword = next(k for k in help['keywords'] if k['text'] == 'About')
    out['index'] = viewer_topic(viewer, help, help['topics'][keyword['topics'][0]]['title'])
    viewer.get_by_label('Close', exact=True).click(); viewer.wait_for(state='hidden', timeout=15000)
    return out


def intro_dialog(page):
    page.wait_for_function("()=>document.querySelector('[role=dialog][data-native-dialog-id]')!==null", timeout=60000)
    dialog = page.locator('[role=dialog][data-native-dialog-id]')
    return dialog, {'id': dialog.get_attribute('data-native-dialog-id'), 'title': dialog.get_attribute('aria-label')}


def intro_pages(page, tick):
    help_menu(page, r'^How To Order')
    dialog, order = intro_dialog(page)
    order.update(modal=native(page, MODAL), ticksWhileOpen=held(page, tick), layout=check_dialog_geometry(page, 2000))
    assert order['title'] == 'How To Order' and order['modal'] == 1 and order['ticksWhileOpen'] == 0, order
    dialog.get_by_role('button', name='OK', exact=True).click(); dialog.wait_for(state='detached', timeout=60000)
    help_menu(page, r'^Startup Screens')
    intro_dialog(page)  # the first page opens a task after the command (later in a loaded worker)
    pages = []
    while page.locator('[role=dialog][data-native-dialog-id]').count():
        dialog, shown = intro_dialog(page); shown['modal'] = native(page, MODAL); pages.append(shown)
        shown['layout'] = check_dialog_geometry(page, int(shown['id']))
        if shown['id'] == '2006':
            shown['texts'] = dialog.evaluate(TEXTS); edited = page.evaluate(WELCOME_FILE)
            assert shown['texts'] == ([(edited + ['', '', ''])[i] for i in range(3)] if edited else WELCOME_SHOWN), shown
        assert len(pages) < 20 and shown['modal'] == 1, pages
        shown['buttons'] = dialog.locator('button[data-native-control-id]').evaluate_all('b=>b.filter(x=>!x.disabled&&x.offsetParent).map(x=>[Number(x.dataset.nativeControlId),x.textContent])')
        # Next (10001), else Finish (10002), else the page's own OK.
        id = next((id for id in (10001, 10002, 1) if id in [b[0] for b in shown['buttons']]), None)
        assert id is not None, pages
        button = dialog.locator(f'[data-native-control-id="{id}"]')
        button.click(); page.locator(f'[data-native-dialog-id="{shown["id"]}"]').wait_for(state='detached', timeout=60000)
        page.wait_for_timeout(300)  # the next page opens one task later
    assert len(pages) >= 2 and native(page, MODAL) == 0, pages
    return {'order': order, 'startup': pages}


def held(page, tick):
    before = tick(); page.wait_for_timeout(1000); return tick() - before


# The port's About box (browser-help-content.js createBrowserAboutBox) inside dialog 129.
BOX = """d=>{const box=d.querySelector('[data-port-about]'),client=d.querySelector('canvas').parentElement,caption=d.querySelector('.nd-caption'),r=e=>e.getBoundingClientRect(),
 list=box.querySelector('[data-port-about-list]'),credits=d.querySelector('[data-native-control-id="1079"]'),groups=[...box.querySelectorAll('.nd-group')],ls=getComputedStyle(list),cs=getComputedStyle(credits),
 original=r(groups[1]),inside=(a,b)=>a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom,others=[...client.querySelectorAll(':scope>[data-native-control-id]')].filter(e=>e!==credits&&e.offsetParent);
 return {caption:d.getAttribute('aria-label'),height:Math.ceil(r(box).height),top:r(box).top-r(caption).bottom,gap:r(client).top-r(box).bottom,labels:groups.map(g=>g.querySelector('.nd-label').textContent),text:list.innerText,
  font:getComputedStyle(box).font===getComputedStyle(d).font,
  list:{classes:list.className,height:r(list).height,scrolls:list.scrollHeight>list.clientHeight,overflow:ls.overflowY,background:ls.backgroundColor,font:ls.font===cs.font,shadow:ls.boxShadow===cs.boxShadow,
   left:r(list).left-r(credits).left,right:r(list).right-r(credits).right},
  originalFrame:{around:inside(r(credits),original),clear:others.every(e=>r(e).top>=original.bottom||r(e).bottom<=original.top)},
  links:[...list.querySelectorAll('[role=link]')].map(a=>[a.textContent,a.dataset.href,getComputedStyle(a).cursor,a.tabIndex])};}"""


def about_box(dialog):
    out = dialog.evaluate(BOX)
    # Below the caption line (the client's old top), and the client starts where the box ends.
    assert out['top'] == 1 and abs(out['gap']) < 1 and out['font'] and out['labels'] == ['Petz5 Reframed', 'Petz5 Original'], out
    # A scrolling white box like the credits list box below it, lined up with it; "Petz5 Original" frames that list box only.
    assert out['list']['classes'] == 'nd-list nd-sunken nd-scroll' and out['list']['height'] == 108 and out['list']['overflow'] == 'scroll', out
    assert out['list']['background'] == 'rgb(255, 255, 255)' and out['list']['font'] and out['list']['shadow'] and abs(out['list']['left']) < 1 and abs(out['list']['right']) < 1, out
    assert out['originalFrame'] == {'around': True, 'clear': True}, out
    assert all(cursor == 'pointer' and tab == 0 and href.startswith('https://') for _, href, cursor, tab in out['links']), out
    return out


def open_link(page, link, key=False):
    """A click (or Enter on the focused link) opens the address in a new tab without an opener."""
    with page.context.expect_page(timeout=30000) as info:
        if key:
            link.focus(); page.keyboard.press('Enter')
        else:
            link.click(no_wait_after=True)  # the new tab is not this page's navigation
    popup = info.value; popup.wait_for_load_state()
    out = [popup.url, popup.evaluate('()=>window.opener===null')]
    popup.close()
    return out


SHELL_VERSION = "R=>{const w=R.owners.world,b=w.getNativeRuntimeMemory().bytes(w.getShlGlobals(),0x555,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}"


def about_build_version(page):
    """Ctrl and Shift held while About opens: 40bf70 shows Shell +555, the build's version text."""
    page.keyboard.down('Control'); page.keyboard.down('Shift')
    try:
        help_menu(page, r'^About\.\.\.$')
        dialog = page.locator('[data-native-dialog-id="129"]'); dialog.wait_for(state='visible', timeout=60000)
    finally:
        page.keyboard.up('Shift'); page.keyboard.up('Control')
    out = {'version': dialog.locator('[data-native-control-id="165"]').inner_text(), 'shell': native(page, SHELL_VERSION), 'box': dialog.locator('[data-port-about]').count()}
    assert out['version'] == f"Version:  {out['shell']}" and out['shell'] and out['box'] == 1, out
    dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=60000)
    return out


def about_area(page, tick, strings, ids, name):
    help_menu(page, r'^About Area')
    dialog = page.locator('[data-native-dialog-id="190"]'); dialog.wait_for(state='visible', timeout=60000)
    text = dialog.locator('[data-native-control-id="1212"]')
    page.wait_for_function("e=>e.value.length>0", arg=text.element_handle(), timeout=15000)
    page.wait_for_function(f'id=>({ICON})(id)>4', arg=0x4BE, timeout=15000)  # a worker's paint reaches the page canvas a little later
    out = {'title': dialog.get_attribute('aria-label'), 'text': text.input_value(), 'readOnly': text.evaluate('e=>e.readOnly'),
           'label': dialog.locator('[data-native-control-id="1213"]').inner_text(), 'iconColors': page.evaluate(ICON, 0x4BE),
           'modal': native(page, MODAL), 'ticksWhileOpen': held(page, tick), 'layout': check_dialog_geometry(page, 190)}
    expected = '\n'.join(strings[i] for i in ids)  # the textarea keeps CR LF as LF
    assert out['title'] == 'About Current Area' and out['text'] == expected and out['readOnly'], out
    assert out['label'] == f'Information about the {name} Area.' and out['iconColors'] > 4, out
    assert out['modal'] == 1 and out['ticksWhileOpen'] == 0, out
    dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=60000)
    return out


def run(browser, origin, runtime):
    strings = exe_strings()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    context.route(re.compile(r'^https://(github\.com|example\.com)/'), lambda r: r.fulfill(body='ok', content_type='text/plain'))  # the About links' tabs, offline
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        worker = any(w.url.split('?')[0].endswith('/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'startArea': native(page, AREA)}
        assert out['startArea'] == 'Adoption Center', out

        out['menu'] = menu_rows(page)
        assert out['menu'] == original_help_menu() == ['Help...', '-', 'How To Order...', 'Startup Screens...', '-', 'About Area...', 'About...'], out

        # Help > About...
        help_menu(page, r'^About\.\.\.$')
        dialog = page.locator('[data-native-dialog-id="129"]'); dialog.wait_for(state='visible', timeout=60000)
        rows = about_rows(strings)
        page.wait_for_function("n=>document.querySelectorAll('[data-native-dialog-id=\"129\"] [role=option]').length===n", arg=len(rows), timeout=15000)
        listed = dialog.locator('[role=option]').all_inner_texts()
        version = dialog.locator('[data-native-control-id="165"]').inner_text()
        out['about'] = {'title': dialog.get_attribute('aria-label'), 'rows': len(listed), 'first': listed[:2], 'last': listed[-1], 'version': version,
                        'modal': native(page, MODAL), 'ticksWhileOpen': held(page, tick), 'box': about_box(dialog)}
        out['about']['layout'] = check_dialog_geometry(page, 129, banner=out['about']['box']['height'])
        assert listed == rows and version == 'Version:  5.00.00' and out['about']['title'] == 'About Petz5 Reframed', out
        assert out['about']['box']['list']['scrolls'] and 'browser port' in out['about']['box']['text'], out
        assert [name for name, *_ in out['about']['box']['links']] == ['Source code', 'Documentation and current limitations'], out
        links = dialog.locator('[data-port-about] [role=link]')
        out['about']['clicked'] = open_link(page, links.nth(0)); out['about']['entered'] = open_link(page, links.nth(1), key=True)
        assert out['about']['clicked'] == [out['about']['box']['links'][0][1], True] and out['about']['entered'] == [out['about']['box']['links'][1][1], True], out
        assert dialog.is_visible() and native(page, MODAL) == 1, out
        assert out['about']['modal'] == 1 and out['about']['ticksWhileOpen'] == 0, out
        dialog.locator('[role=option]').nth(4).click()  # LBN_SELCHANGE reaches 40bf70, which ignores it
        out['about']['selected'] = dialog.locator('[role=option][aria-selected=true]').inner_text()
        dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=60000)
        resumed = tick(); page.wait_for_timeout(1000); out['about']['ticksAfter'] = tick() - resumed
        assert out['about']['ticksAfter'] > 0 and native(page, MODAL) == 0, out
        out['aboutBuild'] = about_build_version(page)

        # Help > About Area... in the Adoption Center, then in the Family Room.
        out['aboutAdoption'] = about_area(page, tick, strings, [703], 'Adoption Center')
        out['toFamilyRoom'] = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room'); out['toFamilyRoom'].pop('rows')
        out['aboutFamilyRoom'] = about_area(page, tick, strings, [733, 734, 735], 'Family Room')
        out['help'] = help_viewer(page, tick, converted_help())
        out['intro'] = intro_pages(page, tick)
        assert not errors and not page.evaluate(SNAPSHOT)['error'], errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
