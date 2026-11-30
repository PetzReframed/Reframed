"""Help menu items on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center.
- The Help menu shows the rows of the original MENU 120 Help popup, with its
  labels, order and separators, and the port's own rows where
  web/content/help-menu.json puts them (About Host only in a room with hosts).
- Help > About... (WM_COMMAND 0x4e38 -> 4046b0 -> DoAboutDialog 40bef0) must show
  dialog 129, captioned with about.md's front-matter title ("About Petz 5 Reframed"): its list box holds the original strings from 1400 on (40bf70's
  loop, which skips a missing id unless it is a multiple of ten), the version
  label reads "Version:  5.00.00" (MakeVersionString 479250 of 0x5000000) and
  the world holds still until OK. Above the original client area the window
  shows the port's About page (web/content/about.md) in a "Petz 5 Reframed"
  group box, as a scrolling white box like the credits list box, whose links
  open a new tab on a click or Enter; a "Petz 5 Original" group box frames the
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
  topic's middle (Web Menu), Back, >>, the Index, Find (a typed word's
  matching words and topics, Display), Print (Options > Print Topic... and a
  book's Print..., checked under the print medium) and Close. HELP_FORCEFILE
  shows the Help Topics dialog alone, on the tab last used. The port's own
  pages (web/content/help, in the order of its contents.json) are the first
  Contents book, each an Index keyword and found by Find, and << and >> browse
  them in that order. A port page is drawn with the original topics' styles:
  its title band (the non-scrolling region) and its note ("Note: ...") have the
  background, fonts, colour and indent of Petz Door's. The game keeps running
  while it is open, as beside WinHelp.
- Help > How To Order... (0x4e35 -> DoIntroExitDialogs(3, true, false) 419980)
  must show the Intro module's order page; OK ends it. Help > Startup
  Screens... (0x4e36 -> DoIntroExitDialogs(2, true, false)) must walk the
  startup pages with Next to the end. Both hold the world still. The Welcome
  page (2006) must show the paragraphs of web/content/intro-page-1.md and the
  newest entry from web/content/changelog/ in its text area (port addition),
  and its own three text Statics blank, never the original text;
  tests/petz/check_browser_intro_pages.py covers the page files.
- Every dialog it opens (129, 190, 2000, 2006; Startup Screens leaves out the
  gift page 2007) must have its template's classic layout
  (tests/petz/native_dialog_geometry.py).
PETZ_GAME_DIR names the original installation whose string table gives the
expected texts. The page runs in its default worker runtime; --runtime main
pins the main-thread runtime instead."""
import argparse, json, os, re, threading
from server.shared.changelog import read_changelog
from pathlib import Path
import pefile
from playwright.sync_api import sync_playwright
from server.petz.native_help_resources import HELP_CONTENTS_FILE, HELP_FILE, convert_help
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import start
from tests.petz.native_dialog_geometry import check_dialog_geometry

MODAL = "R=>R.owners.world.getShlGlobals().field550"
# The Welcome page's port layout (browser-intro-pages.js): larger than its template, every control moved, its logo
# control smaller and its row centred.
WELCOME_LAYOUT = True
# Whether a room shows Help > About Host...: browser-host-about.js available() for its host key (native-room-hosts.js).
ABOUT_HOST = "async name=>{const m=await import('/petz/native-room-hosts.js'),key=m.nativeRoomHostKey(name),room=key?m.nativeRoomHostInfo(key):null;return Boolean(room&&(room.original.length||room.modded.length));}"
# web/content/intro-page-1.md's paragraphs (null without any), and what the Welcome page's text area shows.
WELCOME = "d=>{const n=d.querySelector('[data-intro-changelog]');if(!n)return null;const own=e=>!('introEntry' in e.dataset),first=n.querySelector('[data-intro-entry]');return{rows:[...n.children].filter(own).map(e=>e.textContent),version:n.querySelector('[data-intro-date]')?.textContent??null,changes:first?[...first.querySelectorAll('[data-intro-change]')].map(e=>e.textContent):[],entries:n.querySelectorAll('[data-intro-entry]').length};}"
WELCOME_FILE = "async()=>{const m=await import('/petz/browser-intro-pages.js'),r=await fetch('/content/intro-page-1.md',{cache:'no-store'});return r.ok?m.parseIntroPage(await r.text()).texts:null;}"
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


def port_help_menu(about_host):
    """The Help menu as the page shows it (browser-application-menu-platform.js helpRows), and the labels of the port's
    own rows (those with no nativeCommand): the rows of web/content/help-menu.json in their order, a separator only
    between two shown rows, About Host only where the room has host animals, Licence... with the catalog's label."""
    content = Path(__file__).parents[2] / 'web' / 'content'; licence = json.loads((content / 'ui-en.json').read_text(encoding='utf-8'))['menu.help.licence']
    rows, port, pending = [], set(), False
    for item in json.loads((content / 'help-menu.json').read_text(encoding='utf-8'))['items']:
        if item.get('separator'): pending = bool(rows); continue
        label = licence if item.get('action') == 'licence' else item['label']
        if 'nativeCommand' not in item: port.add(label)
        if item.get('action') == 'about-host' and not about_host: continue
        if pending: rows.append('-'); pending = False
        rows.append(label)
    return rows, port


def without(rows, port):
    """Menu rows without the port's own, separators joined as the page joins them."""
    kept = []
    for row in rows:
        if row in port or row == '-' and (not kept or kept[-1] == '-'): continue
        kept.append(row)
    return kept[:-1] if kept and kept[-1] == '-' else kept


def menu_rows(page, top='Help'):
    """The open menu's rows as shown: labels, '-' for a separator."""
    page.get_by_role('menubar').get_by_role('menuitem', name=top, exact=True).click()
    rows = page.get_by_role('menubar').get_by_role('menu').evaluate("p=>[...p.children].map(n=>n.tagName==='HR'?'-':n.textContent)")
    page.keyboard.press('Escape')
    return rows


HELP_PAGES = Path(__file__).parents[2] / 'web' / 'content' / 'help'


def port_pages():
    """The port's own help pages, in the order of their Contents book."""
    return json.loads((HELP_PAGES / 'contents.json').read_text(encoding='utf-8'))['pages']


def port_title(name):
    return (HELP_PAGES / f'{name}.md').read_text(encoding='utf-8').splitlines()[0].removeprefix('# ')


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
# The topic shown: its title band (the non-scrolling region: shown, its background, its text and the font of its
# title) and its first note (the body's first text that starts with "Note:": font and colour, and its paragraph's
# indent and spacing).
BAND = """v=>{const h=v.querySelector('[data-help-region=nonScroll]'),f=e=>{const s=getComputedStyle(e);return[s.fontFamily,s.fontSize,s.fontWeight,s.color];};
 const note=[...v.querySelectorAll('[data-help-region=body] span')].find(s=>s.textContent.startsWith('Note:')),p=note?.closest('p'),m=p?getComputedStyle(p):null;
 return{shown:getComputedStyle(h).display!=='none',background:getComputedStyle(h).backgroundColor,title:h.textContent,titleFont:f(h.querySelector('span')),
  note:note?f(note):null,noteParagraph:m?[m.marginLeft,m.marginRight,m.marginTop,m.textIndent]:null};}"""


# The classic WinHelp look: two classic windows (topic and Help Topics) with classic close buttons, the
# Contents, Index and Find tabs, Display / Print... (greyed until a row is chosen) / Cancel, the book and page
# icons loaded (blob: images).
LOOK = """v=>{const t=v.querySelector('[data-help-topics=true]'),w=[...v.children];return {topics:t.querySelector('.nd-caption span').textContent,windows:w.map(x=>x.className),
 closes:w.map(x=>x.querySelector('.nd-caption>button').className),tabs:[...t.querySelectorAll('[role=tab]')].map(x=>x.textContent),
 buttons:[...t.querySelectorAll('.nd-push')].map(x=>x.textContent),printDisabled:[...t.querySelectorAll('.nd-push')][1].disabled,
 icons:[...t.querySelectorAll('[role=tree] img')].every(i=>i.complete&&i.naturalWidth===16),topic:w[0].querySelector('.nd-caption span').textContent};}"""


def port_topic(viewer, help, title, text=None):
    """Open the port's first help page, the first topic of the open "Petz 5 Reframed" book in Help Topics Contents."""
    row = viewer.locator('[data-help-topics=true] [role=treeitem][data-help-row="Petz 5 Reframed"] + [role=group] > [role=treeitem]').first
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
    titles = [port_title(name) for name in port_pages()]; title = titles[0]
    # The port's pages are the open "Petz 5 Reframed" book, in its list's order, before the original's books.
    books = ['Petz 5 Reframed', *titles, 'Petz 5 Original'] + [row['text'] for row in help['contents'] if row['topic'] is None]
    # HELP_FORCEFILE on a closed help file: the Help Topics dialog alone, on its Contents tab the first time.
    out = {'books': panel.locator('[role=treeitem]:visible').evaluate_all('rows=>rows.map(r=>r.dataset.helpRow)'), 'default': viewer.get_attribute('aria-label'),
           'topicWindow': topic_window(viewer), 'tab': selected_tab(panel), 'ticksWhileOpen': running(page, tick), 'modal': native(page, MODAL)}
    assert out['books'] == books and out['default'] == help['title'] and not out['topicWindow'] and out['tab'] == 'Contents', out
    assert out['ticksWhileOpen'] > 0 and out['modal'] == 0, out
    out['look'] = viewer.evaluate(LOOK)
    assert out['look'] == {'topics': f"Help Topics: {help['title']}", 'windows': ['nd-window nd-frame3'] * 2, 'closes': ['nd-close'] * 2, 'tabs': ['Contents', 'Index', 'Find'],
                           'buttons': ['Display', 'Print...', 'Cancel'], 'printDisabled': True, 'icons': True, 'topic': help['title']}, out
    out['port'] = port_topic(viewer, help, title)
    out['portBand'] = viewer.evaluate(BAND)
    # >> goes on to the book's next page, << back to the first.
    viewer.get_by_role('button', name='>>').click(); out['portNext'] = viewer_topic(viewer, help, titles[1])
    viewer.get_by_role('button', name='<<').click(); out['portPrevious'] = viewer_topic(viewer, help, title)
    # A port page is drawn in the original topics' styles: Petz Door's title band, note colour and note paragraph.
    viewer.get_by_role('button', name='Help Topics').click()
    contents_topic(panel, 'Navigating Petz 5 Using the Carrying Case', 'Petz Door')
    viewer_topic(viewer, help, 'Petz Door')
    out['originalBand'] = viewer.evaluate(BAND)
    same = ('shown', 'background', 'titleFont', 'note', 'noteParagraph')
    assert out['portBand']['title'] == title and out['portBand']['note'] and out['originalBand']['note'], out
    assert {k: out['portBand'][k] for k in same} == {k: out['originalBand'][k] for k in same} and out['portBand']['shown'], out
    # The default topic (Welcome) gives the original heading and text fonts.
    viewer.get_by_role('button', name='Help Topics').click()
    contents_topic(panel, 'Getting Started', help['topics'][help['defaultTopic']]['title'])
    viewer_topic(viewer, help, help['topics'][help['defaultTopic']]['title'])
    welcome = {'header': viewer.locator('[data-help-region=nonScroll]').evaluate(FONT), 'body': viewer.locator('[data-help-region=body]').evaluate(FONT)}
    assert [out['port']['header'], out['port']['body']] == [welcome['header'], welcome['body']] and 'Note:' in out['port']['text'], (out, welcome)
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
    out['find'] = help_find(page, viewer, panel, help, title)
    out['print'] = help_print(page, viewer, panel, help)
    viewer.get_by_role('button', name='Help Topics').click(); panel.get_by_role('tab', name='Find').click()
    panel.get_by_role('button', name='Cancel', exact=True).click()
    viewer.get_by_label('Close', exact=True).click(); viewer.wait_for(state='hidden', timeout=15000)
    # Opened again, the Help Topics dialog alone shows the tab last used (Find); Cancel with no topic window ends the help.
    help_menu(page, label); panel.wait_for(state='visible', timeout=15000)
    out['reopened'] = {'tab': selected_tab(panel), 'topicWindow': topic_window(viewer)}
    assert out['reopened'] == {'tab': 'Find', 'topicWindow': False}, out
    panel.get_by_role('tab', name='Contents').click()
    panel.get_by_role('button', name='Cancel', exact=True).click(); viewer.wait_for(state='hidden', timeout=15000)
    return out


def topic_window(viewer):
    return viewer.locator('[data-help-region=body]').is_visible()


def selected_tab(panel):
    return panel.locator('[role=tab][aria-selected=true]').inner_text()


def contents_topic(panel, book, row):
    panel.get_by_role('tab', name='Contents').click()
    panel.locator(f'[data-help-row="{book}"]').dblclick()
    panel.locator(f'[data-help-row="{row}"]').dblclick()


def topic_words(topic):
    """The words of a converted topic as Find indexes them (title, both regions, link texts), case-folded."""
    def runs(items):
        for r in items:
            if r['t'] == 'text': yield r['text']
            elif r['t'] == 'link': yield from runs(r['runs'])
            else: yield ' '
    text = ' '.join([topic['title'], *(' '.join(runs(p['runs'])) for p in topic['nonScroll'] + topic['body'])])
    return re.findall(r"[^\W_]+(?:['\u2019][^\W_]+)*", text.lower())


def help_find(page, viewer, panel, help, port):
    """Help Topics > Find: the word list is built on first use; typing a word lists the matching words and the
    topics containing them (the port's page among them); Display opens a found topic."""
    viewer.get_by_role('button', name='Help Topics').click()
    out = {'lastTab': selected_tab(panel)}  # Help Topics shows the tab last used
    panel.get_by_role('tab', name='Find').click()
    words, found = panel.get_by_label('Matching words'), panel.get_by_label('Topics found')
    found.wait_for(state='visible', timeout=15000)
    titled = sum(1 for t in help['topics'] if t['title']) + len(port_pages())  # the original titled topics and the port's pages
    count = panel.locator('[data-help-find-count]')
    out['all'] = count.inner_text()
    out['status'] = panel.get_by_text('All words, Begin, Auto, Pause').count()
    entry = panel.get_by_label('Type the word(s) you want to find')
    entry.press_sequentially('catnip', delay=20)
    expected = sorted(t['title'] for t in help['topics'] if t['title'] and any(w.startswith('catnip') for w in topic_words(t)))
    page.wait_for_function("n=>document.querySelector('[data-help-find-count]').textContent===n", arg=f"{len(expected)} Topic{'' if len(expected) == 1 else 's'} Found", timeout=15000)
    out['catnip'] = {'words': words.locator('[role=option]').all_inner_texts(), 'selected': words.locator('[role=option][aria-selected=true]').count(),
                     'topics': sorted(found.locator('[role=option]').all_inner_texts())}
    assert out['lastTab'] == 'Index' and out['all'] == f'{titled} Topics Found' and out['status'] == 1, out
    assert out['catnip']['topics'] == expected and expected and all(w.startswith('catnip') for w in out['catnip']['words']), (out, expected)
    assert out['catnip']['selected'] == len(out['catnip']['words']), out
    entry.fill('reframed')  # a word of the port's first page (its title) that no original topic has
    page.wait_for_function("t=>[...document.querySelectorAll('[aria-label=\"Topics found\"] [role=option]')].some(r=>r.textContent===t)", arg=port, timeout=15000)
    out['port'] = found.locator('[role=option]').all_inner_texts()
    entry.fill('catnip')
    first = found.locator('[role=option]').first
    out['opened'] = first.inner_text(); first.click()
    panel.get_by_role('button', name='Display').click()
    out['shown'] = viewer_topic(viewer, help, out['opened'])
    return out


# Print state under the print medium: the print area's display, the topics in it, every other body child hidden.
PRINTED = """()=>{const p=document.querySelector('body>[data-help-print]');return {display:getComputedStyle(p).display,printing:document.documentElement.dataset.helpPrinting??null,
 topics:[...p.querySelectorAll('[data-help-print-topic]')].map(t=>Number(t.dataset.helpPrintTopic)),
 othersShown:[...document.body.children].filter(e=>e!==p&&getComputedStyle(e).display!=='none').map(e=>e.tagName+(e.id?'#'+e.id:'')),
 font:(s=>[s.fontFamily,s.fontSize,s.fontWeight,s.color])(getComputedStyle(p.querySelector('span'))),breaks:[...p.querySelectorAll('[data-help-print-topic]')].map(t=>getComputedStyle(t).breakBefore)};}"""


def help_print(page, viewer, panel, help):
    """Options > Print Topic... and Help Topics > Print... (a book) call the browser's print; the print stylesheet
    shows only the printed topics. window.print is replaced so that headless runs record the call."""
    page.evaluate("()=>{window.__helpPrints=[];window.print=()=>window.__helpPrints.push([...document.querySelectorAll('body>[data-help-print] [data-help-print-topic]')].map(t=>Number(t.dataset.helpPrintTopic)));}")
    shown = int(viewer.get_attribute('data-help-topic'))
    header = viewer.locator('[data-help-region=nonScroll]').evaluate(FONT)
    viewer.get_by_role('button', name='Options', exact=True).click()
    menu = viewer.get_by_role('menu', name='Options')
    out = {'menu': menu.get_by_role('menuitem').all_text_contents(), 'enabled': menu.locator('[role=menuitem]:not([aria-disabled])').all_text_contents()}
    menu.get_by_role('menuitem', name='Print Topic...').click()
    out['calls'] = page.evaluate('()=>window.__helpPrints')
    page.emulate_media(media='print')
    out['topic'] = page.evaluate(PRINTED)
    page.evaluate("()=>dispatchEvent(new Event('afterprint'))")
    out['after'] = page.evaluate("()=>({display:getComputedStyle(document.querySelector('body>[data-help-print]')).display,printing:document.documentElement.dataset.helpPrinting??null,gameShown:[...document.body.children].some(e=>!e.dataset.helpPrint&&getComputedStyle(e).display!=='none')})")
    page.emulate_media(media='screen')
    out['screen'] = page.evaluate("()=>getComputedStyle(document.querySelector('body>[data-help-print]')).display")
    assert out['menu'] == ['Annotate...', 'Copy', 'Print Topic...', 'Font\u25b6', 'Keep Help on Top\u25b6', 'Use System Colors'] and out['enabled'] == ['Print Topic...'], out
    assert out['calls'] == [[shown]] and out['topic']['topics'] == [shown] and out['topic']['display'] == 'block' and out['topic']['printing'] == 'true', out
    assert out['topic']['othersShown'] == [] and out['topic']['font'] == header, (out, header)
    assert out['after'] == {'display': 'none', 'printing': None, 'gameShown': True} and out['screen'] == 'none', out
    # Help Topics > Contents: a book prints every topic in it, each from a new page.
    book = 'Getting Started'
    rows = help['contents']; start = next(i for i, r in enumerate(rows) if r['text'] == book and r['topic'] is None)
    expected = []
    for r in rows[start + 1:]:
        if r['level'] <= rows[start]['level']: break
        if r['topic'] is not None: expected.append(r['topic'])
    viewer.get_by_role('button', name='Help Topics').click()
    panel.get_by_role('tab', name='Contents').click()
    panel.locator(f'[data-help-row="{book}"]').click()
    panel.get_by_role('button', name='Print...').click()
    out['book'] = page.evaluate('()=>window.__helpPrints.at(-1)')
    page.emulate_media(media='print'); out['bookBreaks'] = page.evaluate(PRINTED)['breaks']; page.evaluate("()=>dispatchEvent(new Event('afterprint'))"); page.emulate_media(media='screen')
    assert out['book'] == expected and out['bookBreaks'] == ['auto'] + ['page'] * (len(expected) - 1), (out, expected)
    panel.get_by_role('button', name='Cancel', exact=True).click()
    return out


def intro_dialog(page):
    page.wait_for_function("()=>document.querySelector('[role=dialog][data-native-dialog-id]')!==null", timeout=60000)
    dialog = page.locator('[role=dialog][data-native-dialog-id]')
    return dialog, {'id': dialog.get_attribute('data-native-dialog-id'), 'title': dialog.get_attribute('aria-label')}


def intro_pages(page, tick):
    help_menu(page, r'^How To Order')
    dialog, order = intro_dialog(page)
    order.update(modal=native(page, MODAL), ticksWhileOpen=held(page, tick), layout=check_dialog_geometry(page, 2000))
    assert order['title'] == 'How To Order' and order['modal'] == 1 and order['ticksWhileOpen'] > 0, order
    dialog.get_by_role('button', name='OK', exact=True).click(); dialog.wait_for(state='detached', timeout=60000)
    help_menu(page, r'^Startup Screens')
    intro_dialog(page)  # the first page opens a task after the command (later in a loaded worker)
    pages = []
    while page.locator('[role=dialog][data-native-dialog-id]').count():
        dialog, shown = intro_dialog(page); shown['modal'] = native(page, MODAL); pages.append(shown)
        shown['layout'] = check_dialog_geometry(page, int(shown['id']), WELCOME_LAYOUT if shown['id'] == '2006' else ())
        if shown['id'] == '2006':
            shown['texts'] = dialog.evaluate(TEXTS); edited = page.evaluate(WELCOME_FILE); shown['welcome'] = dialog.evaluate(WELCOME)
            assert shown['texts'] == ['', '', ''] and shown['welcome']['rows'] == (edited or []) and shown['welcome']['version'][:10] == read_changelog()[0]['date'], shown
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


# A DialogBox modal loop still dispatches WM_TIMER (403a00 -> 404310): after the DlgGlobals +34
# countdown tick the world keeps updating behind How To Order, About and About Area, which run
# from the menu (4046b0), outside 402f30.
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
    assert out['top'] == 1 and abs(out['gap']) < 1 and out['font'] and out['labels'] == ['Petz 5 Reframed', 'Petz 5 Original'], out
    # A scrolling white box like the credits list box below it, lined up with it; "Petz 5 Original" frames that list box only.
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
    assert out['modal'] == 1 and out['ticksWhileOpen'] > 0, out
    dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=60000)
    return out


def run(browser, origin, runtime):
    strings = exe_strings()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    context.route(re.compile(r'^https://(github\.com|example\.com)/'), lambda r: r.fulfill(body='ok', content_type='text/plain'))  # the About links' tabs, offline
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'startArea': native(page, AREA)}
        assert out['startArea'] == 'Adoption Center', out

        out['menu'] = menu_rows(page)
        # The original MENU 120 rows in their order with their separators, and the port's rows where
        # web/content/help-menu.json puts them (read from it: a new port row there needs no change here).
        expected, port = port_help_menu(page.evaluate(ABOUT_HOST, out['startArea']))
        assert out['menu'] == expected, (out, expected)
        assert without(out['menu'], port) == original_help_menu() == ['Help...', '-', 'How To Order...', 'Startup Screens...', '-', 'About Area...', 'About...'], out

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
        assert listed == rows and version == 'Version:  5.00.00' and out['about']['title'] == 'About Petz 5 Reframed', out
        assert out['about']['box']['list']['scrolls'] and 'browser port' in out['about']['box']['text'], out
        assert [name for name, *_ in out['about']['box']['links']] == ['Source code', 'Documentation and current limitations'], out
        links = dialog.locator('[data-port-about] [role=link]')
        out['about']['clicked'] = open_link(page, links.nth(0)); out['about']['entered'] = open_link(page, links.nth(1), key=True)
        assert out['about']['clicked'] == [out['about']['box']['links'][0][1], True] and out['about']['entered'] == [out['about']['box']['links'][1][1], True], out
        assert dialog.is_visible() and native(page, MODAL) == 1, out
        assert out['about']['modal'] == 1 and out['about']['ticksWhileOpen'] > 0, out
        dialog.locator('[role=option]').nth(4).click()  # LBN_SELCHANGE reaches 40bf70, which ignores it
        out['about']['selected'] = dialog.locator('[role=option][aria-selected=true]').inner_text()
        # A double-click: the first press selects and sends LBN_SELCHANGE; the second is WM_LBUTTONDBLCLK (LISTBOX has
        # CS_DBLCLKS), which sends LBN_DBLCLK and selects nothing more. 40bf70 ignores both.
        dialog.locator('[role=option]').nth(6).dblclick()
        out['about']['doubled'] = dialog.locator('[role=option][aria-selected=true]').all_inner_texts()
        assert out['about']['doubled'] == [listed[6]] and dialog.is_visible(), out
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
