"""Help menu items on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center.
- Help > Original Petz 5 About... (WM_COMMAND 0x4e38 -> 4046b0 -> DoAboutDialog 40bef0) must show
  dialog 129: its list box holds the original strings from 1400 on (40bf70's
  loop, which skips a missing id unless it is a multiple of ten), the version
  label reads "Version:  5.00.00" (MakeVersionString 479250 of 0x5000000) and
  the world holds still until OK.
- Help > About Area... (0x4e39 -> 40c350) must show dialog 190 with the Adoption
  Center's text (DownloadArea::LoadAreaAboutText 4b09b0: the module's
  About_AdoptionCenter.txt lists string 703), its label and the area icon
  painted into the hidden static 0x4be; then, after Go To the Family Room, the
  Family Room's text (strings 733..735).
- Help > Original Petz 5 Help... (0x4e34 -> DoHelpThing 40a080 -> WinHelpA HELP_FORCEFILE on
  the root's petz5.hlp) must open the page's help viewer with the converted
  Petz5.hlp/Petz5.cnt: the Help Topics contents, a topic, a jump into another
  topic's middle (Web Menu), Back, >>, the Index and Close. The game keeps
  running while it is open, as beside WinHelp.
- Help > How To Order... (0x4e35 -> DoIntroExitDialogs(3, true, false) 419980)
  must show the Intro module's order page; OK ends it. Help > Startup
  Screens... (0x4e36 -> DoIntroExitDialogs(2, true, false)) must walk the
  startup pages with Next to the end. Both hold the world still. The server
  serves a test intro-welcome.txt (port addition): the Welcome page (2006) must
  show its paragraphs in its three text Statics, top to bottom.
- Every dialog (129, 190, 2000, 2006, 2007) must have its template's classic
  layout (tests/native_dialog_geometry.py).
PETZ_GAME_DIR names the original installation whose string table gives the
expected texts. The page runs in its default worker runtime; --runtime main
pins the main-thread runtime instead."""
import argparse, json, os, re, tempfile, threading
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
# intro-welcome.txt as served: lines of a paragraph join; a fourth paragraph has no Static.
WELCOME = 'Custom first & paragraph\n  continues here.\r\n\r\nCustom second\n\n\nCustom third\n\nNot shown\n'
WELCOME_SHOWN = ['Custom first & paragraph continues here.', 'Custom second', 'Custom third']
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


def help_viewer(page, tick, help):
    help_menu(page, r'^Original Petz 5 Help\.\.\.')
    viewer = page.locator('[data-help-viewer=true]'); viewer.wait_for(state='visible', timeout=60000)
    panel = viewer.locator('[data-help-topics=true]'); panel.wait_for(state='visible', timeout=15000)
    books = [row['text'] for row in help['contents'] if row['topic'] is None]
    out = {'books': panel.locator('[role=treeitem]:visible').evaluate_all('rows=>rows.map(r=>r.dataset.helpRow)'), 'default': viewer.get_attribute('aria-label'),
           'ticksWhileOpen': running(page, tick), 'modal': native(page, MODAL)}
    assert out['books'] == books and out['default'] == f"{help['title']}: {help['topics'][help['defaultTopic']]['title']}", out
    assert out['ticksWhileOpen'] > 0 and out['modal'] == 0, out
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
    pages = []
    while page.locator('[role=dialog][data-native-dialog-id]').count():
        dialog, shown = intro_dialog(page); shown['modal'] = native(page, MODAL); pages.append(shown)
        shown['layout'] = check_dialog_geometry(page, int(shown['id']))
        if shown['id'] == '2006':
            shown['texts'] = dialog.evaluate(TEXTS)
            assert shown['texts'] == WELCOME_SHOWN, shown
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
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        worker = any(w.url.split('?')[0].endswith('/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'startArea': native(page, AREA)}
        assert out['startArea'] == 'Adoption Center', out

        # Help > About...
        help_menu(page, r'^Original Petz 5 About\.\.\.')
        dialog = page.locator('[data-native-dialog-id="129"]'); dialog.wait_for(state='visible', timeout=60000)
        rows = about_rows(strings)
        page.wait_for_function("n=>document.querySelectorAll('[data-native-dialog-id=\"129\"] [role=option]').length===n", arg=len(rows), timeout=15000)
        listed = dialog.locator('[role=option]').all_inner_texts()
        version = dialog.locator('[data-native-control-id="165"]').inner_text()
        out['about'] = {'title': dialog.get_attribute('aria-label'), 'rows': len(listed), 'first': listed[:2], 'last': listed[-1], 'version': version,
                        'modal': native(page, MODAL), 'ticksWhileOpen': held(page, tick), 'layout': check_dialog_geometry(page, 129)}
        assert listed == rows and version == 'Version:  5.00.00' and out['about']['title'] == 'About Petz 5', out
        assert out['about']['modal'] == 1 and out['about']['ticksWhileOpen'] == 0, out
        dialog.locator('[role=option]').nth(4).click()  # LBN_SELCHANGE reaches 40bf70, which ignores it
        out['about']['selected'] = dialog.locator('[role=option][aria-selected=true]').inner_text()
        dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=60000)
        resumed = tick(); page.wait_for_timeout(1000); out['about']['ticksAfter'] = tick() - resumed
        assert out['about']['ticksAfter'] > 0 and native(page, MODAL) == 0, out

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
    welcome = Path(tempfile.mkdtemp()) / 'intro-welcome.txt'
    welcome.write_text(WELCOME, encoding='utf-8')
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, intro_welcome_path=welcome)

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
