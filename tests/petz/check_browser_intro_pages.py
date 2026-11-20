"""Editable Intro pages and the How to Order key on the production page (port additions).

The page reads web/content/intro-page-<n>.md (1 Welcome to Petz 5, dialog
2006; 2 the gift page, 2007; 3 How To Order, 2000) and their images in
web/content/images when it loads. A page takes its caption from the front
matter title, its text Statics from the paragraphs and its pictures from the
image lines, after WM_INITDIALOG. The Welcome page's own texts never show: its
paragraphs and the newest entry from web/content/changelog/ fill its text
area (VERSION <v> - <summary>). No page shows Help; Done reads Play. Each case loads the page, presses Run and
walks the opening pages 2006 and 2007; where How to Order is available it also
opens page 3 from 2006 and closes it with OK.
1. edited: all three files served with test text, pages 1 and 2 with a test
   image: the edited captions, texts and pictures show (a small picture at its
   size in the middle of the picture control; a wide one shrunk to the
   control's width, keeping its aspect ratio); all four Welcome paragraphs
   show in its text area, above the dated history.
2. blank and missing: pages 1 and 3 answer 404; page 2 has a blank title, no
   paragraphs and an image that answers 404; PETZ_UI_DISABLED=intro.how_to_order.
   The original captions, texts and pictures show (the Welcome page's texts
   blank, with its dated history), the missing image is
   reported with a console warning, and How to Order is visible but disabled:
   a script click opens nothing.
3. shipped: the files as they are in web/content; each page shows its file's
   caption and texts, else the original; page 3 ships as the original order
   page, so it must equal the template.
4. hidden: the shipped files with PETZ_UI_HIDDEN=intro.how_to_order: How to
   Order is hidden on both pages and a script click opens nothing.
Every page keeps its template's classic layout (tests/petz/native_dialog_geometry.py).
The test files are given to the page through a browser route; web/content is
not changed. The page runs in its default worker runtime; --runtime main pins
the main-thread runtime instead. PETZ_GAME_DIR names the original
installation whose templates give the original texts."""
import argparse, json, re, struct, threading, zlib
from server.shared.changelog import read_changelog
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_dialog_geometry import check_dialog_geometry, template

WELCOME = "d=>{const n=d.querySelector('[data-intro-changelog]');if(!n)return null;const own=e=>!('introEntry' in e.dataset),first=n.querySelector('[data-intro-entry]');return{rows:[...n.children].filter(own).map(e=>e.textContent),version:n.querySelector('[data-intro-date]')?.textContent??null,changes:first?[...first.querySelectorAll('[data-intro-change]')].map(e=>e.textContent):[],entries:n.querySelectorAll('[data-intro-entry]').length};}"
TEXTS = "d=>[...d.querySelectorAll('.nd-static')].filter(e=>e.offsetParent).sort((a,b)=>parseFloat(a.style.top)-parseFloat(b.style.top)||parseFloat(a.style.left)-parseFloat(b.style.left)).map(e=>e.textContent)"
# The dialog canvas inside picture control 6000: its size, distinct colours and the box of pixels near a colour.
PICTURE = """([id,rgb])=>{const d=document.querySelector(`[role=dialog][data-native-dialog-id="${id}"]`),canvas=d.querySelector('canvas'),node=d.querySelector('[data-native-control-id="6000"]'),px=v=>Number.parseFloat(v)||0;
 const x=px(node.style.left),y=px(node.style.top),w=px(node.style.width),h=px(node.style.height),copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;const g=copy.getContext('2d');g.drawImage(canvas,0,0);
 const p=g.getImageData(x,y,w,h).data,colors=new Set();let box=null;for(let i=0;i<p.length;i+=4){colors.add((p[i]<<16)|(p[i+1]<<8)|p[i+2]);if(rgb&&[0,1,2].every(k=>Math.abs(p[i+k]-rgb[k])<=8)){const cx=(i/4)%w,cy=Math.floor(i/4/w);box=box?[Math.min(box[0],cx),Math.min(box[1],cy),Math.max(box[2],cx+1),Math.max(box[3],cy+1)]:[cx,cy,cx+1,cy+1];}}
 return{control:[w,h],colors:colors.size,box};}"""
# The Welcome page's port layout (browser-intro-pages.js): larger than its template, every control moved, its logo
# control smaller and its row centred.
WELCOME_LAYOUT = True
FILES = "async()=>{const m=await import('/petz/browser-intro-pages.js'),out={};for(const [n,id] of Object.entries(m.INTRO_PAGES)){const r=await fetch('/content/'+m.introPageFile(n),{cache:'no-store'});out[id]=r.ok?m.parseIntroPage(await r.text()):null;}return out;}"


def png(width, height, rgb):
    row = b'\0' + bytes(rgb) * width
    chunk = lambda kind, data: struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(row * height)) + chunk(b'IEND', b'')


RED, BLUE = (255, 0, 0), (0, 0, 255)
EDITED_FILES = {
    'intro-page-1.md': '---\r\ntitle: Custom & welcome caption\r\n---\r\n\r\n![logo](images/test-red.png)\r\nCustom first & line\r\n  continues here.\r\n\r\nCustom second\n\n\nCustom third\n\nNot shown\n',
    'intro-page-2.md': '---\ntitle: "Custom gift caption"\n---\nGift line one\n\n![both boxes](images/test-blue.png)\n\nGift line two\n',
    'intro-page-3.md': '---\ntitle: Custom order caption\n---\nOrder line\\\ntwo\n\nOrder second\n',
    'images/test-red.png': png(120, 60, RED),
    'images/test-blue.png': png(1000, 200, BLUE),
}
EDITED = {2006: ('Custom & welcome caption', ['', '', '']),
          2007: ('Custom gift caption', ['Gift line one', 'Gift line two']),
          2000: ('Custom order caption', ['Order line\ntwo', 'Order second', '', '', ''])}
BLANK_FILES = {'intro-page-1.md': None, 'intro-page-2.md': '---\ntitle:   \n---\n\n![box](images/missing-box.png)\n \n',
               'images/missing-box.png': None, 'intro-page-3.md': None}


def original(id):
    # Visible text Statics top to bottom; without SS_NOPREFIX "&" is a hidden mnemonic prefix.
    t = template(id)
    rows = sorted((c for c in t['controls'] if c['class'] == 130 and c['style'] & 0x10000000 and c['style'] & 31 in (0, 1, 2, 11, 12)), key=lambda c: (c['rect'][1], c['rect'][0]))
    return t['title'], [c['text'] if c['style'] & 0x80 else re.sub(r'&(&?)', r'\1', c['text']) for c in rows]


def walk(browser, origin, runtime, files, order):
    context = browser.new_context(viewport={'width': 1280, 'height': 900})
    try:
        def serve(body):
            kind = 'image/png' if isinstance(body, bytes) else 'text/markdown; charset=utf-8'
            return lambda route: route.fulfill(status=404, body='') if body is None else route.fulfill(
                status=200, body=body if isinstance(body, bytes) else body.encode('utf-8'), headers={'Content-Type': kind, 'Cache-Control': 'no-store'})
        for name, body in files.items():
            context.route('**/content/' + name, serve(body))
        page = context.new_page(); errors = []; warnings = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('console', lambda m: warnings.append(m.text) if m.type == 'warning' else None)
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.get_by_role('button', name='Run', exact=True).click()
        shown = {'files': page.evaluate(FILES)}

        def read(id):
            dialog = page.locator(f'[role=dialog][data-native-dialog-id="{id}"]')
            dialog.wait_for(timeout=300000); page.wait_for_timeout(500)  # its first WM_PAINT
            done = dialog.locator('[data-native-control-id="10002"]')
            out = {'title': dialog.get_attribute('aria-label'), 'caption': dialog.locator('.nd-caption span').first.text_content(),
                   'texts': dialog.evaluate(TEXTS), 'layout': check_dialog_geometry(page, id, WELCOME_LAYOUT if id == 2006 else ()),
                   'help': dialog.locator('[data-native-control-id="9"]').is_visible(), 'play': done.text_content() if done.count() else None}
            if id == 2006:
                out['welcome'] = dialog.evaluate(WELCOME)
            if id != 2000:
                button = dialog.locator('[data-native-control-id="2000"]')
                out['order'] = {'visible': button.is_visible(), 'disabled': button.is_disabled()}
                out['picture'] = {name: page.evaluate(PICTURE, [id, list(rgb)]) for name, rgb in (('red', RED), ('blue', BLUE))}
            shown[id] = out
            return dialog, out

        dialog, first = read(2006)
        button = dialog.locator('[data-native-control-id="2000"]')
        if order == 'open':
            button.click(); nested, _ = read(2000)
            nested.get_by_role('button', name='OK', exact=True).click(); nested.wait_for(state='detached', timeout=60000)
        else:
            button.evaluate('b=>b.click()')  # a script click; a disabled control ignores it
            page.wait_for_timeout(1500)
            first['orderOpened'] = page.locator('[data-native-dialog-id="2000"]').count() > 0
        dialog.locator('[data-native-control-id="10001"]').click(); dialog.wait_for(state='detached', timeout=60000)
        dialog, second = read(2007)
        if order != 'open':
            dialog.locator('[data-native-control-id="2000"]').evaluate('b=>b.click()'); page.wait_for_timeout(1500)
            second['orderOpened'] = page.locator('[data-native-dialog-id="2000"]').count() > 0
        shown['warnings'] = [w for w in warnings if 'intro-page' in w]
        assert not errors, errors
        return shown
    finally:
        context.close()


def expect(shown, pages, order):
    for id, (title, texts) in pages.items():
        assert shown[id]['title'] == title and shown[id]['caption'] == title and shown[id]['texts'] == texts, (id, shown[id], title, texts)
        assert not shown[id]['help'] and shown[id]['play'] == (None if id == 2000 else 'Play'), (id, shown[id])
        if id == 2006:
            assert shown[id]['welcome'] and shown[id]['welcome']['version'][:10] == read_changelog()[0]['date'], shown[id]
        if id != 2000:
            assert shown[id]['order'] == order and not shown[id].get('orderOpened'), (id, shown[id])


def original_picture(shown, id):
    # The original bitmap: many colours, none of the test colours.
    p = shown[id]['picture']
    assert p['red']['colors'] > 1000 and p['red']['box'] is None and p['blue']['box'] is None, (id, p)


def from_files(shown):
    # The shipped files: each page shows its file's title and paragraphs, else the original.
    out = {}
    for id in (2006, 2007, 2000):
        title, texts = original(id); page = shown['files'].get(str(id))
        if page:
            title = page['title'] or title
            texts = [page['texts'][i] if i < len(page['texts']) else '' for i in range(len(texts))] if page['texts'] else texts
        out[id] = (title, [''] * len(texts) if id == 2006 else texts)  # the Welcome page's own texts never show
    return out


def run(browser, runtime, serve):
    out = {}; origin = serve()
    out['edited'] = walk(browser, origin, runtime, EDITED_FILES, 'open')
    expect(out['edited'], EDITED, {'visible': True, 'disabled': False})
    assert out['edited'][2006]['welcome']['rows'] == ['Custom first & line continues here.', 'Custom second', 'Custom third', 'Not shown'], out['edited'][2006]
    red, blue = out['edited'][2006]['picture']['red'], out['edited'][2007]['picture']['blue']
    (w, h), box = red['control'], red['box']
    assert box and [box[2] - box[0], box[3] - box[1]] == [120, 60] and abs((box[0] + box[2]) - w) <= 1 and abs((box[1] + box[3]) - h) <= 1, red
    (w, h), box = blue['control'], blue['box']
    assert box and box[2] - box[0] == w - 4 and box[3] - box[1] == round(200 * (w - 4) / 1000) and abs((box[1] + box[3]) - h) <= 1, blue
    origin = serve(disabled=['intro.how_to_order'])
    out['blank'] = walk(browser, origin, runtime, BLANK_FILES, 'script')
    expect(out['blank'], {2006: (original(2006)[0], ['', '', '']), 2007: original(2007)}, {'visible': True, 'disabled': True})
    assert out['blank'][2006]['welcome']['rows'] == [], out['blank'][2006]
    original_picture(out['blank'], 2006); original_picture(out['blank'], 2007)
    assert any('cannot show images/missing-box.png' in w for w in out['blank']['warnings']), out['blank']['warnings']
    origin = serve()
    out['shipped'] = walk(browser, origin, runtime, {}, 'open')
    expect(out['shipped'], from_files(out['shipped']), {'visible': True, 'disabled': False})
    assert out['shipped'][2000]['title'] == original(2000)[0] and out['shipped'][2000]['texts'] == original(2000)[1], out['shipped'][2000]
    origin = serve(hidden=['intro.how_to_order'])
    out['hidden'] = walk(browser, origin, runtime, {}, 'script')
    expect(out['hidden'], {id: from_files(out['hidden'])[id] for id in (2006, 2007)}, {'visible': False, 'disabled': True})
    origin = serve()
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    assets = load_project_assets(); servers = []

    # The server takes its settings when its handler is made, so each set of settings gets a server of its own.
    def serve(hidden=(), disabled=()):
        base = handler_for(assets, runtime_config={'hidden': list(hidden), 'disabled': list(disabled), 'skipPregame': False})

        class Handler(base):
            def log_message(self, *a): pass

        server = PetzHTTPServer(('127.0.0.1', 0), Handler); servers.append(server)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        return f'http://127.0.0.1:{server.server_port}'

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps({'runtime': args.runtime, **run(browser, args.runtime, serve)}), flush=True)
            finally:
                browser.close()
    finally:
        for server in servers:
            server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
