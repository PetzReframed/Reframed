"""The game chooser, Petz 5 from the chooser and the Oddballz page, in a browser at a desktop and a phone size.

Chooser on (PETZ_GAME_CHOOSER=true, given to the server here): /games/ shows two game cards and the greyed card of
Babyz, which is not open to players yet, the three in one row on desktop and stacked on a phone, without sideways
scrolling and with every name inside its card. The greyed card is no link, has no downloads and cannot be focused.
The chooser is isolated like the game page
and without a console error. The keyboard reaches both tiles and opens one; on the phone they are tapped. The
Oddballz tile opens /oddballz/: the page shows no development status, writes its version record to
its own database (read back here from the browser's IndexedDB), and its link goes back to the chooser. With the
asset tree (resources/oddballz/; the check writes the Oddballz bundle from it into a folder of its own) the page draws
the playpen of a first start on its canvas over the space the page gives it (the stage of
tests/oddballz/check_browser_oddballz_playpen.py's rule), inside the window at both sizes, and the canvas's pixels are the ones
Node draws from the same bundle for that stage (the same SHA-256), all but the hint strip's rows at the stage's bottom,
which the page writes with the browser's own fonts (PLAYPEN); ?background=ODD_MOON draws that background; a
server without the bundle says the art is not there. Without the tree those steps are left out, and said so. The Petz 5
tile opens /petz/, where the game starts and plays as it does without the chooser
(tests.petz.check_browser_native_options.start); a query given to /games/ goes with the tile. Then, with Petz 5's real
saved data and Oddballz's in the same origin: Petz 5's reset ("all") removes Petz 5's data and leaves Oddballz's; the
Oddballz reset removes Oddballz's and leaves Petz 5's.

Chooser off (PETZ_GAME_CHOOSER=false): / redirects to /petz/, where Petz 5 starts and plays; /games/, /oddballz/ and
the chooser's files are not served. /petz5/ is not an address in either state.

--chooser-only checks both card layouts, links and navigation without starting either game.
--runtime main pins Petz 5's main-thread runtime; --server production puts the production handler (deploy/server.py:
its route filter and caching) in front of the same pages; --out DIR keeps screenshots of the chooser, the Oddballz
page (oddballz-<size>.png) and the playpen alone (playpen-<size>.png).
Needs the Petz 5 assets (build/resources/petz), as every check that starts the game does.
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import argparse, json, tempfile, threading
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from deploy.server import GameServer, production_handler
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.oddballz.check_browser_oddballz_playpen import layout, pins, tray_one_glyph
from tools.oddballz.assets.bundle import bundle
from tools.oddballz.assets.tree import TREE_ROOT
from tools.shared.publish_desktop_release import ASSETS, REPOSITORY

SIZES = {'desktop': dict(viewport={'width': 1280, 'height': 800}),
         'phone': dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)}
STATUS = json.loads((ROOT / 'web/oddballz/content/status.json').read_text(encoding='utf-8'))
# What the chooser looks like: the page, and each tile with its link, icon and name.
CHOOSER = """()=>{const box=e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];};
 return{title:document.title,lang:document.documentElement.lang,isolated:crossOriginIsolated,heading:document.querySelector('h1').textContent,background:getComputedStyle(document.body).backgroundColor,
  view:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
  tiles:[...document.querySelectorAll('a[data-game]')].map(a=>{const tile=a.querySelector('.tile'),img=a.querySelector('img'),style=getComputedStyle(tile);
   return{game:a.dataset.game,href:a.getAttribute('href'),name:a.querySelector('.name').textContent,link:box(a),card:box(a.closest('li')),tile:box(tile),icon:box(img),picture:[img.naturalWidth,img.naturalHeight,img.complete],
    background:style.backgroundColor,rendering:getComputedStyle(img).imageRendering};})};}"""
# The greyed card (li.soon) and every card's name, which must stay inside its card.
SOON = """()=>{const box=e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];};
 const card=document.querySelector('li.soon'),group=card.querySelector('[data-game]'),img=card.querySelector('img');
 return{game:group.dataset.game,disabled:group.getAttribute('aria-disabled'),focusable:card.querySelectorAll('a,button,input,select,textarea,[href],[tabindex]').length,tabIndex:group.tabIndex,
  name:card.querySelector('.name').textContent,label:card.querySelector('.soon-label').textContent,card:box(card),picture:[img.naturalWidth,img.naturalHeight,img.complete],
  filter:getComputedStyle(card.querySelector('.tile')).filter,downloads:card.querySelectorAll('.downloads').length,
  names:[...document.querySelectorAll('nav .name')].map(e=>{const r=e.getBoundingClientRect(),c=e.closest('li').getBoundingClientRect();return[e.textContent,r.left>=c.left-0.5&&r.right<=c.right+0.5];})};}"""
FOCUS = "()=>{const a=document.activeElement;return{href:a?.getAttribute('href'),ring:a?getComputedStyle(a).outlineStyle+' '+getComputedStyle(a).outlineWidth:null};}"
# The Oddballz page before its start button is pressed: no title area (no header strip, name or status line), the mark
# on the game window that its version record is kept (a failure of the saved data leaves its key instead), the way back
# (a command: File > Exit presses it) and the start button with the game's icon, as Petz 5's page has it.
SHELL = """()=>{const game=document.getElementById('oddballz-window'),start=document.querySelector('button.run-button.run-icon');
 return{title:document.title,isolated:crossOriginIsolated,titleArea:document.querySelector('header,h1,#oddballz-status,#oddballz-storage')!==null,
 milestone:document.getElementById('oddballz-milestone')?.textContent??null,storage:game.dataset.storage??null,notice:game.dataset.storageNotice??null,back:document.getElementById('oddballz-back').getAttribute('href'),
 start:start?[start.hidden,getComputedStyle(start).backgroundImage.includes('/oddballz/icons/icon-192.png')]:null,background:getComputedStyle(document.body).backgroundColor,
 scroll:[document.documentElement.scrollWidth,innerWidth]};}"""
READY = "()=>{const d=document.getElementById('oddballz-window').dataset;return d.storage==='ready'||d.storageNotice!==undefined;}"
START = 'button.run-button.run-icon'
# The playpen's canvas: its size, where it is on the page, its update count (a first start: milestone 6) and the
# SHA-256 of its pixels as the browser holds them, all read before the first await so that they belong to one update.
# The hash leaves out the hint strip (hintStrip: its rows). From its first update on, the page writes its text tips on
# that strip across the stage's bottom ("Click and drag out an Egg to play with Oddballz!" at a first start) with the
# browser's own fonts, and Node's replay makes no text tips. Node hashes the same rows (oddballz_stage_pins.mjs
# hintStrip), so the comparison holds whether the strip is shown yet or not, and only the strip goes unchecked. Its
# height is the page's rule written again (web/oddballz/text-tips.js finishOddballzTextTipsUpdate): the height of "foo"
# in the strip's font, as the page's own painter (web/oddballz/text-tips-canvas.js) measures it, and 7 rows. The font
# is 12 to 24 pixels by the stage's width (1140:2acb), MS Sans Serif up to 16 and Times New Roman above. The painter's
# measure needs no colours.
PLAYPEN = """async()=>{const canvas=document.getElementById('oddballz-playpen'),note=document.getElementById('oddballz-playpen-note'),r=canvas.getBoundingClientRect(),b=document.getElementById('oddballz-stage').getBoundingClientRect();
 const data=canvas.hidden?null:canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
 // The chooser shares this context with Petz. Pass its actual civil clock to the
 // empty-stage replay, representing the local components in the pin runner's UTC zone.
 const now=new Date(),civilTime=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate(),now.getHours(),now.getMinutes(),now.getSeconds())).toISOString();
 const look={civilTime,startupSeed:Number(canvas.dataset.startupSeed),hidden:canvas.hidden,size:[canvas.width,canvas.height],box:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],view:[innerWidth,innerHeight],background:canvas.dataset.background??null,
  label:canvas.getAttribute('aria-label'),rendering:getComputedStyle(canvas).imageRendering,note:note.textContent,noteRole:note.getAttribute('role'),sha256:null,hintStrip:null,updates:Number(canvas.dataset.updates??0),
  area:[Math.floor(b.right)-Math.ceil(b.left),Math.floor(b.bottom)-Math.ceil(b.top)],shelf:canvas.dataset.shelf??null};
 if(data){
  const {createOddballzTextCanvas}=await import('/oddballz/text-tips-canvas.js'),[w,h]=look.size,size=w<375?12:w>=800?24:12+Math.trunc((w-375)*12/425);
  look.hintStrip=createOddballzTextCanvas(document,{colours:{}}).measureTextHeight('foo',-size,size<=16?'MS Sans Serif':'Times New Roman')+7;
  look.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',data.subarray(0,(h-look.hintStrip)*w*4)))].map(b=>b.toString(16).padStart(2,'0')).join('');
 }
 return look;}"""
PLAYPEN_DONE = "()=>!document.getElementById('oddballz-playpen').hidden||document.getElementById('oddballz-playpen-note').textContent!==''"
HAS_TREE = (TREE_ROOT / 'index.json').is_file()
# Everything the origin keeps, by name, read from the browser itself; the Oddballz version record through a plain IndexedDB request.
STORED = """async()=>{const names=(await indexedDB.databases()).map(d=>d.name).sort(),keys=Object.keys(localStorage).sort(),cacheNames=(await caches.keys()).sort();
 let record=null;
 if(names.includes('oddballz.game.v1'))record=await new Promise((resolve,reject)=>{const open=indexedDB.open('oddballz.game.v1');open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{const db=open.result,get=db.transaction('records').objectStore('records').get('version');get.onsuccess=()=>{db.close();resolve(get.result??null);};get.onerror=()=>{db.close();reject(get.error);};};});
 // How many pets and pet files Petz 5 keeps (its own stores; absent before the game first ran).
 const rows=(name,store)=>names.includes(name)?new Promise((resolve,reject)=>{const open=indexedDB.open(name);open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{const db=open.result;if(!db.objectStoreNames.contains(store)){db.close();resolve(null);return;}const count=db.transaction(store).objectStore(store).count();count.onsuccess=()=>{db.close();resolve(count.result);};count.onerror=()=>{db.close();reject(count.error);};};}):null;
 return{names,keys,cacheNames,record,pets:await rows('petz-native.pet-heads.v1','heads'),petFiles:await rows('petz-native.pet-heads.v1.blobs','files')};}"""
# A stored pet, as rows of Petz 5's own two pet stores (the game made them; tests/petz/check_browser_game_reset_storage.py writes the same rows).
PET = """async()=>{const put=(name,store,row)=>new Promise((resolve,reject)=>{const open=indexedDB.open(name);open.onerror=()=>reject(open.error);
 open.onsuccess=()=>{const db=open.result,tx=db.transaction(store,'readwrite');tx.objectStore(store).put(row);tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error);};};});
 await put('petz-native.pet-heads.v1','heads',{key:'check.pet',name:'Check.pet',id:'a'.repeat(64),stat:{ctime:1,mtime:2}});
 await put('petz-native.pet-heads.v1.blobs','files',{id:'a'.repeat(64),kind:'pet',bytes:Uint8Array.of(1,2,3)});}"""
RECORD = {'id': 'version', 'format': 'oddballz-storage-v1', 'milestone': STATUS['milestone']}
oddballz = lambda names: [name for name in names if name.startswith('oddballz.')]
petz = lambda names: [name for name in names if name.startswith('petz-')]


def serve(chooser, production, oddballz_bundle_root):
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, game_chooser=chooser,
                       oddballz_bundle_root=oddballz_bundle_root)

    class Handler(production_handler(base) if production else base):
        def log_message(self, *a): pass
    server = (GameServer if production else PetzHTTPServer)(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def watched(context):
    """A new page whose script errors and console errors (a refused inline style or script is one) are collected."""
    page = context.new_page(); problems = []
    page.on('pageerror', lambda error: problems.append(str(error)))
    page.on('console', lambda message: problems.append(message.text) if message.type == 'error' else None)
    return page, problems


def playing(context, origin, runtime, path='/petz/'):
    """Petz 5 started by the shared helper at origin + path, playing and still advancing; the page is left open."""
    page, errors, poll, tick = start(context, origin, runtime, path)
    before = tick()
    poll("at=>entryModule.applicationSession.snapshot().application.tick>=at", before + 20)
    assert not errors, errors
    return page, {'title': page.title(), 'path': page.evaluate('()=>location.pathname+location.search'), 'ticks': [before, tick()],
                  'isolated': page.evaluate('()=>crossOriginIsolated'), 'chooserTiles': page.locator('a[data-game]').count()}


def chooser_on(browser, origin, runtime, size, out, folder, chooser_only=False):
    touch = size == 'phone'
    context = browser.new_context(**SIZES[size])
    try:
        page, problems = watched(context)
        if chooser_only:
            # Navigate to each real landing document, leaving its game runtime unloaded.
            for game in ('petz', 'oddballz'):
                page.route(f'**/{game}/app.js*', lambda route: route.fulfill(content_type='text/javascript',body=''))
        response = page.goto(origin + '/games/'); page.wait_for_function("()=>document.querySelectorAll('a[data-game] img').length===2&&[...document.images].every(i=>i.complete)")
        headers = response.headers
        assert (headers['cross-origin-opener-policy'], headers['cross-origin-embedder-policy']) == ('same-origin', 'require-corp'), headers
        assert "script-src 'self' 'wasm-unsafe-eval'; style-src 'self'" in headers['content-security-policy'], headers
        look = page.evaluate(CHOOSER); width = look['view'][0]
        assert look['title'] == 'Reframed' and look['heading'] == 'Choose a game' and look['lang'] == 'en' and look['isolated'] is True, look
        assert [(t['game'], t['href'], t['name']) for t in look['tiles']] == [('petz5', '/petz/', 'Petz Reframed'), ('oddballz', '/oddballz/', 'Oddballz Reframed')], look
        assert look['scroll'][0] == width, look
        soon = page.evaluate(SOON)
        assert (soon['game'], soon['disabled'], soon['focusable'], soon['tabIndex'], soon['name'], soon['label'], soon['downloads'], soon['filter'], soon['picture']) == (
            'babyz', 'true', 0, -1, 'Babyz Reframed', 'Coming soon', 0, 'grayscale(1)', [192, 192, True]), soon
        assert soon['names'] == [['Petz Reframed', True], ['Oddballz Reframed', True], ['Babyz Reframed', True]], soon
        assert page.get_by_role('group', name='Babyz Reframed Coming soon', exact=True).is_visible()
        assert look['tiles'][0]['background'] != look['tiles'][1]['background'], look
        for t in look['tiles']:
            x, y, w, h = t['tile']
            cx, cy, cw, ch = t['card']
            assert 0 <= cx and cx + cw <= width and 0 <= cy and cy + ch <= look['scroll'][1], t
            assert w > h and abs(cw - w) <= 2, t
            assert t['picture'] == [192, 192, True] and t['rendering'] == 'pixelated', t
            ix, iy, iw, ih = t['icon']
            assert abs((ix + iw / 2) - (x + w / 2)) <= 1 and abs((iy + ih / 2) - (y + h / 2)) <= 1 and abs(iw - ih) <= 1, t  # the icon in the tile's middle
            lx, ly, lw, lh = t['link']
            assert 0 <= lx and lx + lw <= width and 0 <= ly and ly + lh <= look['scroll'][1] and lw >= 44 and lh >= 44, t
        release = f'https://github.com/{REPOSITORY}/releases/latest/download/'
        hrefs = []
        for i, tile in enumerate(look['tiles']):
            card = page.locator('nav li').nth(i)
            play = card.get_by_role('link', name=f"{tile['name']} Play in browser", exact=True)
            assert play.is_visible() and play.get_attribute('href') == tile['href'], tile
            hrefs.append(tile['href'])
            for platform, file in zip(('Windows', 'macOS', 'Linux'), ASSETS[i * 3:i * 3 + 3], strict=True):
                link = card.get_by_role('link', name=f"Download {tile['name']} {platform}", exact=True)
                assert link.is_visible() and link.get_attribute('href') == release + file, file
                box = link.bounding_box()
                assert box and box['y'] >= tile['link'][1] + tile['link'][3] - 1, (tile, box)
                assert box['height'] >= 44 and 0 <= box['x'] and box['x'] + box['width'] <= width, box
                hrefs.append(release + file)
        assert page.locator('nav a').count() == len(hrefs)
        tools = page.get_by_role('region', name='Tools', exact=True)
        player = tools.get_by_role('link', name='Petz Player Open tool', exact=True)
        assert player.is_visible() and player.get_attribute('href') == '/tools/petz-player/'
        box, nav = player.bounding_box(), page.locator('nav').bounding_box()
        assert box['height'] >= 44 and box['y'] >= nav['y'] + nav['height'], box
        image_tool = tools.get_by_role('link', name='Image Maker Open tool', exact=True)
        assert image_tool.is_visible() and image_tool.get_attribute('href') == '/tools/image-maker/'
        image_box = image_tool.bounding_box()
        assert image_box['height'] >= 44 and image_box['y'] >= box['y'] + box['height'], (box, image_box)
        image_downloads = []
        for platform, file in zip(('Windows', 'macOS', 'Linux'), ASSETS[9:12], strict=True):
            link = tools.get_by_role('link', name=f'Download Image Maker {platform}', exact=True)
            assert link.is_visible() and link.get_attribute('href') == release + file, file
            dl_box = link.bounding_box()
            assert dl_box and dl_box['y'] >= image_box['y'] + image_box['height'] - 1, (image_box, dl_box)
            assert dl_box['height'] >= 44 and 0 <= dl_box['x'] and dl_box['x'] + dl_box['width'] <= width, dl_box
            image_downloads.append(release + file)
        first, second, third = (*(t['card'] for t in look['tiles']), soon['card'])
        if touch:
            assert first[1] + first[3] < second[1] and second[1] + second[3] < third[1] and first[0] == second[0] == third[0] and first[2] == second[2] == third[2], (look, soon)
        else:
            assert first[0] + first[2] < second[0] and second[0] + second[2] < third[0] and first[1] == second[1] == third[1], (look, soon)
            assert abs(first[2] - second[2]) <= 1 and abs(second[2] - third[2]) <= 1 and 0 <= first[0] and third[0] + third[2] <= width, (look, soon)
        if out: page.screenshot(path=str(out / f'chooser-{size}.png'), full_page=True)
        tiles = page.locator('a[data-game]')
        result = {'chooser': look, 'soon': soon}
        if not touch:
            focused = []
            for href in hrefs:
                page.keyboard.press('Tab')
                focus = page.evaluate(FOCUS)
                assert focus == {'href': href, 'ring': 'solid 3px'}, focus
                focused.append(focus)
            result['keyboard'] = focused
            # Tab skips the greyed card and reaches each tool and Image Maker's desktop installers in order.
            page.keyboard.press('Tab')
            assert page.evaluate(FOCUS) == {'href': '/tools/petz-player/', 'ring': 'solid 3px'}
            page.keyboard.press('Tab')
            assert page.evaluate(FOCUS) == {'href': '/tools/image-maker/', 'ring': 'solid 3px'}
            for dl_href in image_downloads:
                page.keyboard.press('Tab')
                assert page.evaluate(FOCUS) == {'href': dl_href, 'ring': 'solid 3px'}
            page.locator('#oddballz-linux').focus()
            # Return from the last installer to Oddballz and launch it with Enter.
            for _ in range(3):
                page.keyboard.press('Shift+Tab')
            with page.expect_navigation(): page.keyboard.press('Enter')
        else:
            with page.expect_navigation(): tiles.nth(1).tap()
        # The Oddballz page.
        assert page.url == origin + '/oddballz/', page.url
        linked, more = watched(context); linked.goto(origin + '/games/?runtime=main&assets=all')
        linked.wait_for_function("()=>document.querySelector('a[data-game=petz5]').getAttribute('href')==='/petz/?runtime=main&assets=all'")
        assert [a.get_attribute('href') for a in linked.locator('a[data-game]').all()] == ['/petz/?runtime=main&assets=all', '/oddballz/']
        assert linked.locator('nav a[href^=https]').evaluate_all('(links)=>links.map(a=>a.href)') == [release + file for file in ASSETS[:6]]
        assert linked.locator('section.tools a[href^=https]').evaluate_all('(links)=>links.map(a=>a.href)') == [release + file for file in ASSETS[9:12]]
        linked.close(); assert not more, more
        if chooser_only:
            page.go_back()
            with page.expect_navigation(): tiles.first.tap() if touch else tiles.first.click()
            assert page.url == origin + '/petz/' and page.title() == 'Petz Reframed', page.url
            assert not problems, problems
            return result
        assert page.evaluate("""async()=>{const wave=await import('/oddballz/sound-wave.js'),shelf=await import('/oddballz/shelf-sound.js');
          return typeof wave.createOddballzWaveDevice==='function' && typeof shelf.loadOddballzShelfWaves==='function';}""")
        page.wait_for_function(READY)
        shell = page.evaluate(SHELL)
        assert (shell['isolated'], shell['titleArea'], shell['storage'], shell['notice'], shell['back'], shell['start'],
                shell['background'], shell['milestone'], shell['scroll']) == (
            True, False, 'ready', None, '/games/', [True, True], 'rgb(247, 245, 239)', None, [SIZES[size]['viewport']['width']] * 2), shell
        if shell['start'] == [False, True]:
            page.locator(START).tap() if touch else page.locator(START).click()
        stored = page.evaluate(STORED)
        assert stored['record'] == RECORD and oddballz(stored['names']) == ['oddballz.game.v1'] and not petz(stored['names'] + stored['keys'] + stored['cacheNames']), stored
        page.wait_for_function(PLAYPEN_DONE, timeout=120000); playpen = page.evaluate(PLAYPEN); width, height = SIZES[size]['viewport']['width'], SIZES[size]['viewport']['height']
        if HAS_TREE:
            # The stage is the space the page gives the playpen (the browser window below the menu bar); its pixels above the hint strip (PLAYPEN) are
            # Node's for that stage at that update, made with the bundle's brain defaults as the page makes it (brain: tests/oddballz/oddballz_stage_pins.mjs).
            stage = list(layout(*playpen['area'])[0])
            assert (playpen['hidden'], playpen['size'], playpen['background'], playpen['note'], playpen['rendering']) == (False, stage, 'PLAIN', '', 'pixelated'), playpen
            want = pins(folder, [{'civilTime': playpen['civilTime'], 'startupSeed': playpen['startupSeed'], 'sizes': [stage], 'hintStrip': [playpen['hintStrip']], 'looks': [[0, playpen['updates']]], 'trayOneGlyph': tray_one_glyph(page), 'brain': True}])[0]['steps'][0]
            # A first start (milestone 6): the eggs in their crate, one to drag out.
            assert playpen['label'] == 'The Oddballz playpen: drag an egg out of the crate on the shelf to hatch it' and playpen['sha256'] == want['sha256'], (playpen, want)
            assert playpen['shelf'] == f"{want['shelf'][0]},{want['shelf'][1]}", (playpen, want)
            x, y, w, h = playpen['box']
            assert x >= 0 and x + w <= width and y >= 0 and y + h <= height, playpen
            after = page.evaluate(SHELL)
            assert after['scroll'] == [width] * 2 and after['start'] == [True, True], ('the playpen must not widen the page, and the start button is gone', after)
            if out: page.locator('#oddballz-playpen').screenshot(path=str(out / f'playpen-{size}.png'))
        else:
            assert playpen['hidden'] and playpen['note'] == 'The Oddballz art is not on this server.', playpen
        result['playpen'] = playpen if HAS_TREE else 'left out: no resources/oddballz/ tree'
        if out: page.screenshot(path=str(out / f'oddballz-{size}.png'))
        # More Oddballz data, through its own names: a setting and a cache.
        page.evaluate("async()=>{const {oddballzStorageName}=await import('/oddballz/storage.js');localStorage.setItem(oddballzStorageName('check'),'kept');await(await caches.open(oddballzStorageName('check.v1'))).put('/oddballz/check',new Response('kept'));}")
        # The browser page has no File > Exit (the installed game's alone): its File menu ends with Restore..., and the
        # way back is the browser's own Back.
        heading = page.locator('#oddballz-menubar [data-ui-control="menu.file"]')
        heading.tap() if touch else heading.click()
        assert page.locator('#oddballz-menubar [data-ui-command="109"]').count() == 0, 'no File > Exit in the browser'
        page.keyboard.press('Escape')
        with page.expect_navigation(): page.go_back()
        assert page.url == origin + '/games/' and page.locator('a[data-game]').count() == 2, page.url
        result['oddballz'] = shell
        assert not problems, problems
        if HAS_TREE:
            # Another background, by its name in the address (its hint strip left out as above).
            other, more = watched(context); other.goto(origin + '/oddballz/?background=ODD_MOON')
            if other.locator(START).is_visible(): other.locator(START).click()
            other.wait_for_function(PLAYPEN_DONE, timeout=120000)
            moon = other.evaluate(PLAYPEN); assert (moon['hidden'], moon['background']) == (False, 'ODD_MOON'), moon
            want = pins(folder, [{'civilTime': moon['civilTime'], 'startupSeed': moon['startupSeed'], 'sizes': [moon['size']], 'hintStrip': [moon['hintStrip']], 'background': 'ODD_MOON', 'looks': [[0, moon['updates']]], 'trayOneGlyph': tray_one_glyph(other), 'brain': True}])[0]
            assert moon['sha256'] == want['steps'][0]['sha256'] and want['background'] == 'ODD_MOON', (moon, want)
            if out: other.locator('#oddballz-playpen').screenshot(path=str(out / f'playpen-moon-{size}.png'))
            other.close(); assert not more, more
            result['playpenMoon'] = moon['sha256']
        # The Petz 5 tile.
        with page.expect_navigation(): tiles.nth(0).tap() if touch else tiles.nth(0).click()
        assert page.url == origin + '/petz/' and page.title() == 'Petz Reframed', (page.url, page.title())
        page.close()
        game, played = playing(context, origin, runtime)
        assert played['title'] == 'Petz Reframed' and played['path'] == ('/petz/?runtime=main' if runtime == 'main' else '/petz/') and played['chooserTiles'] == 0, played
        gone = game.evaluate("async()=>{const out={};for(const path of ['/petz5/','/chooser.js','/no-such-address/']){const r=await fetch(path,{cache:'no-store'});out[path]=[r.status,await r.text()];}return out;}")
        assert set(map(tuple, gone.values())) == {(404, '{"error": "Not found"}')}, gone
        assert played['isolated'] is True, played
        result['petz5'] = played
        with_game = game.evaluate(STORED)
        assert petz(with_game['keys']) and petz(with_game['names']) and with_game['record'] == RECORD, with_game  # Petz 5 saved its own data and left the record
        game.close()
        # Both games' data in one origin; each reset through the game's own code, on the browser's real storage.
        page, problems = watched(context); page.goto(origin + '/oddballz/'); page.wait_for_function(READY); page.wait_for_function(PLAYPEN_DONE, timeout=120000)
        page.evaluate(PET); before = page.evaluate(STORED)
        # A playpen that ran (above, with the asset tree) left one more key of Oddballz's: the time its backup reminder's
        # countdown starts from (web/oddballz/backup-page.js), written at the first start.
        stamp = 'oddballz.backup-reminder-started'; own = oddballz(before['keys'])
        assert [key for key in own if key != stamp] == ['oddballz.check'] and (stamp in own or not HAS_TREE), before
        assert oddballz(before['cacheNames']) == ['oddballz.check.v1'] and before['record'] == RECORD, before
        assert (before['pets'], before['petFiles']) == (1, 1), before
        page.evaluate("async()=>{const {resetBrowserGame}=await import('/petz/browser-game-reset.js');if(await resetBrowserGame({scope:'all',storage:localStorage,close:async()=>true,reload(){}})!==true)throw Error('Petz 5 reset did not run');}")
        after = page.evaluate(STORED)
        assert not [name for name in after['keys'] if name.startswith(('petz-native.application.v1:', 'petz-native.application.v1-files:'))], after
        assert (after['pets'], after['petFiles']) == (0, 0), after
        assert (oddballz(after['keys']), oddballz(after['names']), oddballz(after['cacheNames']), after['record']) == (own, ['oddballz.game.v1'], ['oddballz.check.v1'], RECORD), after
        assert page.evaluate("()=>localStorage.getItem('oddballz.check')") == 'kept'
        page.evaluate("()=>{localStorage.setItem('petz-port.frame-rate','40');localStorage.setItem('petz-native.application.v1:check','kept');}")
        page.evaluate(PET); middle = page.evaluate(STORED); assert (middle['pets'], middle['petFiles']) == (1, 1), middle
        page.evaluate("async()=>{const {resetOddballzStorage}=await import('/oddballz/storage.js');await resetOddballzStorage({storage:localStorage});}")
        end = page.evaluate(STORED)
        assert not oddballz(end['names'] + end['keys'] + end['cacheNames']) and end['record'] is None, end
        assert (petz(end['names']), petz(end['keys']), petz(end['cacheNames']), end['pets'], end['petFiles']) == (petz(middle['names']), petz(middle['keys']), petz(middle['cacheNames']), middle['pets'], middle['petFiles']), (middle, end)
        assert 'petz-port.frame-rate' in end['keys'] and 'petz-native.application.v1:check' in end['keys'], end
        # The page starts again on an empty database.
        page.reload(); page.wait_for_function(READY)
        again = page.evaluate(STORED); assert again['record'] == RECORD and page.evaluate(SHELL)['storage'] == 'ready', again
        assert not problems, problems
        result['resets'] = {'petz5Data': {'keys': len(petz(with_game['keys'])), 'databases': petz(with_game['names']), 'pets': before['pets']},
                            'afterPetz5Reset': {'oddballz': oddballz(after['names'] + after['keys'] + after['cacheNames']), 'petz5Keys': len(petz(after['keys'])), 'pets': after['pets']},
                            'afterOddballzReset': {'oddballz': oddballz(end['names'] + end['keys'] + end['cacheNames']), 'petz5': petz(end['names'] + end['keys']), 'pets': end['pets']}}
        return result
    finally:
        context.close()


def no_bundle(browser, origin):
    """A server with the chooser on and no Oddballz bundle: the page works and says the art is not there."""
    context = browser.new_context(**SIZES['desktop'])
    try:
        page = context.new_page(); errors = []; page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(origin + '/oddballz/'); page.wait_for_function(READY)
        if page.locator(START).is_visible(): page.locator(START).click()
        page.wait_for_function(PLAYPEN_DONE, timeout=120000)
        playpen, shell = page.evaluate(PLAYPEN), page.evaluate(SHELL)
        assert playpen['hidden'] and playpen['note'] == 'The Oddballz art is not on this server.' and playpen['noteRole'] == 'status', playpen
        # Said in the game window; no failure window (a server without the art is no failure).
        assert shell['storage'] == 'ready' and page.locator('dialog.petz-crash-dialog').count() == 0 and not errors, (shell, errors)
        return {'note': playpen['note']}
    finally:
        context.close()


def chooser_off(browser, origin, runtime, size):
    context = browser.new_context(**SIZES[size])
    try:
        game, played = playing(context, origin, runtime, '/')  # through the site root, which redirects to /petz/
        assert played['title'] == 'Petz Reframed' and played['path'] == ('/petz/?runtime=main' if runtime == 'main' else '/petz/') and played['chooserTiles'] == 0 and played['isolated'] is True, played
        absent = game.evaluate("async()=>{const out={};for(const path of ['/games/','/games/chooser.js','/games/chooser.css','/petz5/','/oddballz/','/oddballz/app.js','/oddballz/storage.js','/oddballz/playpen.js','/oddballz/sound-wave.js','/oddballz/shelf-sound.js','/oddballz/icons/icon-192.png','/babyz/icons/icon-192.png','/api/oddballz/bundle/manifest.json','/chooser.js','/chooser.css','/chooser.html','/no-such-address/']){const r=await fetch(path,{cache:'no-store'});out[path]=[r.status,await r.text()];}return out;}")
        assert set(map(tuple, absent.values())) == {(404, '{"error": "Not found"}')}, absent
        stored = game.evaluate(STORED); assert not oddballz(stored['names'] + stored['keys'] + stored['cacheNames']), stored
        return {'petz5': played, 'notServed': sorted(absent)}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--chooser-only', action='store_true', help='check both chooser layouts and links without starting a game')
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--server', choices=['development', 'production'], default='development')
    parser.add_argument('--out', type=Path, help='a folder for screenshots of the chooser and the Oddballz page')
    args = parser.parse_args()
    if args.out: args.out.mkdir(parents=True, exist_ok=True)
    # The Oddballz bundle, written from the asset tree into a folder of this run; the off server is given it too.
    scratch = tempfile.TemporaryDirectory(); folder = Path(scratch.name) / 'bundle'
    if HAS_TREE and not args.chooser_only: bundle(TREE_ROOT, folder)
    targets = [(True, folder)]
    if not args.chooser_only: targets.extend([(False, folder), (True, Path(scratch.name) / 'none')])
    servers = [serve(chooser, args.server == 'production', root) for chooser, root in targets]
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                result = {'runtime': args.runtime, 'server': args.server, 'on': {}, 'off': {}}
                for size in SIZES:
                    result['on'][size] = chooser_on(browser, f'http://127.0.0.1:{servers[0].server_port}', args.runtime, size, args.out, folder, args.chooser_only)
                    if not args.chooser_only:
                        result['off'][size] = chooser_off(browser, f'http://127.0.0.1:{servers[1].server_port}', args.runtime, size)
                if not args.chooser_only:
                    result['noBundle'] = no_bundle(browser, f'http://127.0.0.1:{servers[2].server_port}')
                print(json.dumps(result), flush=True)
            finally:
                browser.close()
    finally:
        for server in servers: server.shutdown(); server.server_close()
        scratch.cleanup()


if __name__ == '__main__':
    main()
