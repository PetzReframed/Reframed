"""Probe the running, prepared Oddballz image before publication."""
import argparse
import hashlib
import http.client
import json
from pathlib import Path
import re
from time import monotonic
from urllib.parse import urlsplit


BUNDLE = '/api/oddballz/bundle/'
# The original common/base ODD.bhd entry, independent of the served manifest.
HEADER_SHA = 'f70e22a0c66da7c13daa6c3519957c79d84269313872525928b91acf1c94696b'
HEADER_SIZE = 48462
# The original ODDZHELP.HLP, which the bundle's Help (the file converted for the Help viewer) names as its source.
HELP_SHA = '39a2aa23b7b84832613c93751664c23560dc79bfc9a13a3efb1d3470565694e8'
HELP_SIZE = 225146
HELP_ITEM = 'help/oddballz-help.json'
GRUB_SHA = 'ad85b81c55710250861f47aab5b891f6e9f04b607f07af7e355c9079bd5f957e'
GRUB_SIZE = 1734
BRAIN_SHA = 'c478ea3cc1a91116fc3a98960bad52bf4e08b4302b9e643f48ac0592e9f0d4ec'
BRAIN_SIZE = 5276
# Every image ships all thirteen eggs, each in its TAG's tray slot: the retail disk's seven and the six downloadable.
EGGS = {'HK': (1, 1), 'QP': (1, 2), 'AN': (1, 4), 'WA': (1, 7), 'DI': (1, 8), 'AE': (1, 9), 'LP': (1, 10),
        'NV': (1, 3), 'JE': (1, 5), 'SM': (1, 6), 'PF': (1, 11), 'DA': (1, 12), 'GZ': (2, 1)}
BROWSERS = ('chromium', 'firefox')
PHOTO_PICTURES = (('photo/camera', 234), ('photo/postcard-window', 233), ('photo/postcards/1', 230), ('photo/postcards/2', 229),
                  ('photo/postcards/3', 227), ('photo/postcards/4', 228))


def original_resources():
    return (('creature/header', 'ODD.bhd', HEADER_SIZE, HEADER_SHA),
            ('food/scripts', 'GRUB.scp', GRUB_SIZE, GRUB_SHA),
            ('brain/defaults', 'brain-defaults.bin', BRAIN_SIZE, BRAIN_SHA))


def verify_manifest(manifest):
    if manifest.get('format') != 'oddballz-bundle-v1' or type(manifest.get('stageContents')) is not int or manifest['stageContents'] != 1:
        raise ValueError('Expected the modern Oddballz playpen bundle')
    if 'downloads' in manifest:
        raise ValueError('The manifest still has the removed catalog of eggs to install')
    codes = {}
    for key in ('eggs', 'hatchable'):
        rows = manifest[key]
        codes[key] = {row['code'] for row in rows}
        if len(codes[key]) != len(rows):
            raise ValueError(f'Duplicate {key} entry')
    for row in manifest['eggs']:
        if row['code'] in EGGS and (row['tray'], row['slot']) != EGGS[row['code']]:
            raise ValueError(f'Incorrect slot for {row["code"]}')
    if codes['eggs'] != EGGS.keys() or codes['hatchable'] != EGGS.keys():
        raise ValueError(f'The image must ship and hatch all thirteen eggs: eggs {sorted(codes["eggs"])}, '
                         f'hatchable {sorted(codes["hatchable"])}')
    expected_foods = [(9, 'GRUB1', 'GR_SND'), (10, 'GRUB2', 'GR_SND'), (11, 'GRUB3', 'GR_SND'),
                      (12, 'EYE', 'EY_SND'), (13, 'EYE', 'EY_SND')]
    foods = manifest.get('foods')
    if not isinstance(foods, list) or len(foods) != len(expected_foods):
        raise ValueError('Missing or incomplete Oddballz food catalog')
    for row, expected in zip(foods, expected_foods):
        if (not isinstance(row, dict) or (row.get('type'), row.get('model'), row.get('sound')) != expected
                or not isinstance(row.get('textures'), list)
                or any(not isinstance(stem, str) or not re.fullmatch(r'[A-Z0-9_]{1,8}', stem) for stem in row['textures'])):
            raise ValueError('Incorrect Oddballz food catalog entry')
    for key, name, size, digest in original_resources():
        row = manifest['files'].get(key, {})
        if (row.get('file'), row.get('size'), row.get('sha256')) != (digest+'.bin', size, digest):
            raise ValueError(f'Manifest does not identify the original {name}')
    if manifest.get('brain') != {'file': 'brain/defaults'}:
        raise ValueError('The playpen does not select its original brain defaults')
    # The Help (tools/oddballz/assets/bundle.py): an item of its own, read when the Help opens (check reads it).
    help_row = manifest['files'].get(HELP_ITEM, {})
    if help_row.get('source') != {'disk': 'ODDZHELP.HLP'} or 'packet' in help_row or help_row.get('file') != f"{help_row.get('sha256')}.bin":
        raise ValueError('Missing the Help converted from ODDZHELP.HLP')
    script = manifest['files']['food/scripts']
    if (script.get('source') not in (
            {'module': 'common/base', 'type': 'SCP', 'name': 'GRUB', 'path': 'scripts/GRUB.json'},
            {'module': 'common/base', 'type': 'SCP', 'name': 'GRUB', 'path': 'scripts/GRUB.scp'},
        ) or script.get('resource') != {'size': GRUB_SIZE, 'sha256': GRUB_SHA}):
        raise ValueError('Incorrect original resource for GRUB.scp')
    # Each creature that hatches has the rest of its voice as one item (bundle.py); without it the creature is
    # silent for most of its everyday sounds.
    for code in sorted(EGGS):
        voice = manifest['files'].get(f'cat-waves/{code}/voice', {}).get('voice')
        if not isinstance(voice, dict) or type(voice.get('waves')) is not int or voice['waves'] < 1:
            raise ValueError(f'Missing creature voice for {code}')
    # The Photo window's pictures (tools/oddballz/assets/bundle.py PHOTO_PICTURES): each a picture item of its own, read
    # when the window opens, that names the Petz 5 program bitmap it is. Without them the window has no camera picture
    # and no Postcards.
    for key, number in PHOTO_PICTURES:
        row = manifest['files'].get(key, {})
        picture = row.get('picture')
        if ('packet' in row or not isinstance(picture, dict) or type(picture.get('size')) is not int
                or row.get('source') != {'game': 'petz', 'module': 'program', 'type': 2, 'name': number, 'path': f'bitmaps/{number}.jxl'}):
            raise ValueError(f'Missing Photo window picture {key}')


def verify_help(data):
    """The served Help: ODDZHELP.HLP of the disk converted for the Help viewer, every picture a JPEG XL package."""
    value = json.loads(data)
    pictures = value.get('bitmaps')
    if (value.get('format') != 'petz-help-v1' or value.get('source') != {'hlp': {'name': 'ODDZHELP.HLP', 'size': HELP_SIZE, 'sha256': HELP_SHA}}
            or not value.get('topics') or not isinstance(pictures, list) or any('data' in item or 'jxl' not in item for item in pictures)):
        raise ValueError('The served Help is not ODDZHELP.HLP converted with its pictures as JPEG XL')


def verify_transfer(request, path, raw_size, encoding):
    headers = {'Accept-Encoding': encoding}
    status, response, body = request(path, raw_size, headers)
    tag = '"' + hashlib.sha256(body).hexdigest() + '"'
    if (status != 200 or response.get('Content-Encoding') != encoding or not 0 < len(body) < raw_size
            or response.get('Vary') != 'Accept-Encoding' or response.get('ETag') != tag):
        raise ValueError(f'{path} did not serve its prepared {encoding} representation')
    status, _, body = request(path, raw_size, {**headers, 'If-None-Match': tag})
    if status != 304 or body:
        raise ValueError(f'{path} did not revalidate its {encoding} representation')


def verify_release_page(page, request):
    """The image's Oddballz page starts the compiled release (tools/shared/build_web_release.mjs), not source modules."""
    entry = re.search(rb'<script type="module" src="(/releases/[a-f0-9]{64}/oddballz-app\.js)"></script>', page)
    if not entry or b'"/oddballz/app.js"' in page or b'"/oddballz/style.css"' in page:
        raise ValueError('/oddballz/ does not start the compiled Oddballz release')
    path = entry[1].decode()
    status, response, body = request(path, 16 * 1024 * 1024, {'Accept-Encoding': 'br'})
    if (status != 200 or response.get('Content-Encoding') != 'br' or not body
            or response.get('Cache-Control') != 'public, max-age=31536000, immutable'):
        raise ValueError(f'{path} is not served as an immutable release file with its prepared brotli representation')


def check(mode, get, transfer=None):
    pages = [('/games/', b'data-game="oddballz"'), ('/oddballz/', b'id="oddballz-playpen"')]
    manifest = BUNDLE + 'manifest.json'
    if mode == 'disabled':
        blobs = [BUNDLE + digest + '.bin' for _, _, _, digest in original_resources()]
        for path in [*(path for path, _ in pages), manifest, *blobs]:
            status, _, _ = get(path, 65536)
            if status != 404:
                raise ValueError(f'{path} returned {status}, expected 404')
        return

    def read(path, mime, limit):
        status, content_type, body = get(path, limit)
        if (status, content_type) != (200, mime):
            raise ValueError(f'{path} returned {status} {content_type}, expected 200 {mime}')
        return body

    for path, marker in pages:
        page = read(path, 'text/html', 512 * 1024)
        if marker not in page:
            raise ValueError(f'{path} is missing its page marker')
    if transfer:
        verify_release_page(page, transfer)
    raw_manifest = read(manifest, 'application/json', 4 * 1024 * 1024)
    listed = json.loads(raw_manifest)
    verify_manifest(listed)
    if transfer:
        verify_transfer(transfer, manifest, len(raw_manifest), 'br')
        verify_transfer(transfer, BUNDLE + HEADER_SHA + '.bin', HEADER_SIZE, 'gzip')
    for _, name, size, digest in original_resources():
        data = read(BUNDLE + digest + '.bin', 'application/octet-stream', size)
        if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'Served {name} has incorrect size or SHA-256')
    help_row = listed['files'][HELP_ITEM]
    data = read(BUNDLE + help_row['file'], 'application/octet-stream', help_row['size'])
    if len(data) != help_row['size'] or hashlib.sha256(data).hexdigest() != help_row['sha256']:
        raise ValueError('Served Help has incorrect size or SHA-256')
    verify_help(data)


_STAGE_SAMPLE = """canvas => {
    const d=canvas.dataset, [sx,sy]=(d.shelf||'').split(',').map(Number);
    // SHLF EggG (107,155)..(135,192), relative to ShlfA (29,24).
    const x=sx+78, y=sy+131, w=28, h=37;
    const inBounds=Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x+w<=canvas.width&&y+h<=canvas.height;
    const colours=new Set();
    if(inBounds){
        const pixels=canvas.getContext('2d').getImageData(x,y,w,h).data;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]===255)
            colours.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
    }
    const rect=canvas.getBoundingClientRect();
    const canvasReceivesPointer=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)===canvas;
    return {updates:Number(d.updates),stage:d.stage,size:[canvas.width,canvas.height],shelf:d.shelf,canvasReceivesPointer,
            egg:d.egg,creature:d.creature,frame:d.frame,inBounds,colours:colours.size,
            note:document.querySelector('#oddballz-playpen-note').textContent};
}"""


def verify_stage(sample):
    width, height = sample['size']
    if not (sample['updates'] >= 2 and width > 0 and height > 0 and sample['stage'] == f'{width}x{height}'
            and sample['inBounds'] and sample['colours'] >= 2 and sample['note'] == '' and sample['canvasReceivesPointer']
            and all(sample.get(key) == '' for key in ('egg', 'creature', 'frame'))):
        raise ValueError(f'Unexpected initial Oddballz stage: {sample}')


# 10c0:1a22 saves the opening date when Walret is selected. Read the real
# transaction back independently; a session-only playpen can still hatch.
# The page runs the compiled release; this reader is the source module of the same commit, which the image still
# serves at its own address (a second copy of the module: it opens its own connection to the same database).
_WALRET_PROFILE = """async () => {
    const {openOddballzStorage} = await import('/oddballz/storage.js');
    const store = await openOddballzStorage();
    try {
        const {integers} = await store.readCreatureProfiles();
        const game = document.querySelector('#oddballz-window');
        const dateWords = d => [d.getDate(), d.getMonth()+1, d.getFullYear()-1900];
        return {date:[55,56,57].map(id => integers.get('1/6/'+id) ?? null),
                navigationDate:dateWords(new Date(performance.timeOrigin)), sampleDate:dateWords(new Date()),
                alert:game.dataset.storageNotice ?? null};
    } finally { store.close(); }
}"""


def verify_first_visit_saved(before, after):
    if before['date'] != [None, None, None] or before['alert'] is not None or after['alert'] is not None:
        raise ValueError(f'Unexpected Walret profile before or after the first visit: {before}, {after}')
    # The world was constructed after navigation and before the first sample.
    # A run which crosses local midnight can legitimately save either date.
    if after['date'] not in (before['navigationDate'], before['sampleDate']):
        raise ValueError(f'Missing or incorrect saved Walret visit date: {after}')


def verify_hatch(initial, picked, carried, released, hatched):
    phases = [picked, carried, released, hatched]
    ticks = [initial['updates'], picked['updates'], carried['updates'], released['updates']]
    if released != hatched:
        ticks.append(hatched['updates'])
    if any(a >= b for a, b in zip(ticks, ticks[1:])) or any(p['egg'] != 'WA' for p in phases):
        raise ValueError(f'Missing ordered Walret updates: {phases}')
    if picked['creature'] or carried['creature'] or carried['cursor'] != '1005' or released['cursor'] != '1000':
        raise ValueError(f'Walret pickup, carry or release failed: {phases[:3]}')
    width, height = initial['size']
    left, top, right, bottom = map(int, hatched['creature'].split(','))
    if (hatched['states'] != '9,32' or not hatched['frame'].isascii() or not hatched['frame'].isdigit()
            or max(0, left) >= min(width, right) or max(0, top) >= min(height, bottom)):
        raise ValueError(f'Walret failed to show a visible post-hatch pose: {hatched}')


# Changed pixels are candidates. Only the right-button transition to
# dangling identifies a Cat pickup. Try another band after a missed press.
VISIBLE_CAT_POINT = """band=>{
      const c=document.querySelector('#oddballz-playpen'),d=c.dataset;
      if(!d.creature||!d.frame||d.states.startsWith('28,'))return null;
      const [l,t,r,b]=d.creature.split(',').map(Number);
      const x0=Math.max(0,l),x1=Math.min(c.width,r),y0=Math.max(0,t),y1=Math.min(c.height,b);
      if(!(x1>x0&&y1>y0))return null;
      const w=x1-x0,h=y1-y0,p=c.getContext('2d').getImageData(x0,y0,w,h).data;
      let best=0,point=null;
      for(let y=0;y<h;y++){
        if(band>=0&&Math.floor(3*y/h)!==band)continue;
        let run=0;
        for(let x=0;x<w;x++){
          const i=4*(y*w+x),j=4*((y0+y)*c.width+x0+x);
          run=p[i]!==window.profileBackground[j]||p[i+1]!==window.profileBackground[j+1]||
            p[i+2]!==window.profileBackground[j+2]?run+1:0;
          if(run>best){best=run;point=[x0+x-Math.floor(run/2),y0+y];}
        }
      }
      return point;
    }"""


def verify_visible_carry(picked, destination, moved, states, bounds):
    if moved and states.endswith(',35') and bounds:
        left, top, right, bottom = map(int, bounds.split(','))
        direction = 1 if destination > picked[0] else -1
        if (left <= destination < right and left <= moved[0] < right and top <= moved[1] < bottom
                and direction * (moved[0] - picked[0]) >= max(1, abs(destination - picked[0]) // 2)):
            return
    raise ValueError(f'Visible Walret did not follow the held mouse: {picked}, {destination}, {moved}, {states}, {bounds}')


def carry_visible_walret(page, canvas, move, remaining):
    """Pick up a foreground pixel and check that visible ink follows the mouse."""
    def ticks(count):
        current = int(canvas.get_attribute('data-updates', timeout=remaining()))
        handle = page.wait_for_function(
            "tick => Number(document.querySelector('#oddballz-playpen').dataset.updates) >= tick",
            arg=current + count, timeout=remaining())
        handle.dispose()

    for band in (-1, 1, 0, 2, -1):
        # A missed grip must register its button release before the next press.
        ticks(2)
        point = page.evaluate(VISIBLE_CAT_POINT, band)
        if not point:
            continue
        move(*point)
        page.mouse.down(button='right')
        try:
            ticks(2)
            if not canvas.get_attribute('data-states', timeout=remaining()).endswith(',35'):
                continue
            # Stay on the floor left of the Shelf. Move far enough for the old
            # and new foreground samples to identify different playpen pixels.
            sx, _ = map(int, canvas.get_attribute('data-shelf', timeout=remaining()).split(','))
            target_x = sx // 4 if point[0] >= sx // 2 else 3 * sx // 4
            height = int(canvas.get_attribute('height', timeout=remaining()))
            move(target_x, height // 2)
            ticks(2)
            # The rectangle and its pixels must come from the same paint.
            moved, states, bounds = canvas.evaluate('canvas => [('+VISIBLE_CAT_POINT+')(-1), '
                                                   'canvas.dataset.states, canvas.dataset.creature]', timeout=remaining())
            verify_visible_carry(point, target_x, moved, states, bounds)
        finally:
            page.mouse.up(button='right')
        ticks(2)
        egg, states, released = canvas.evaluate(
            'canvas => [canvas.dataset.egg, canvas.dataset.states, ('+VISIBLE_CAT_POINT+')(-1)]',
            timeout=remaining())
        if egg != 'WA' or not released or not re.fullmatch(r'\d+,\d+', states or '') or states.endswith(',35'):
            raise ValueError(f'Walret failed to remain visible after floor release: {egg}, {states}, {released}')
        return {'pickedPixel': point, 'carriedPixel': moved, 'releasedPixel': released}
    raise ValueError('No visible Walret pixel allowed a right-button pickup')


def hatch_walret(page, canvas, initial, remaining):
    # The SHLF EggG grip and the staged desktop carry match the full-art check.
    sx, sy = map(int, initial['shelf'].split(','))
    width, height = initial['size']
    box = canvas.bounding_box(timeout=remaining())
    if not box:
        raise ValueError('The stage disappeared before the Walret pickup')
    x, y = sx + 92, sy + 149

    def move(x, y):
        if not (0 <= x < width and 0 <= y < height):
            raise ValueError(f'Walret pointer ({x}, {y}) is outside the {width}x{height} stage')
        page.mouse.move(box['x'] + (x + 0.5) * box['width'] / width,
                        box['y'] + (y + 0.5) * box['height'] / height)

    def after_input(expected):
        # Sample after dispatch, then wait for a later published paint. Each
        # carry step must reach the original pointer history before the next.
        before = int(canvas.get_attribute('data-updates', timeout=remaining()))
        return wait_for(before, expected)

    def wait_for(before, expected):
        handle = page.wait_for_function("""([before,expected])=>{
            const d=document.querySelector('#oddballz-playpen').dataset;
            if(Number(d.updates)<=before||!Object.entries(expected).every(([k,v])=>d[k]===v))return false;
            return {updates:Number(d.updates),egg:d.egg,cursor:d.cursor,states:d.states,frame:d.frame,creature:d.creature};
        }""", arg=[before, expected], timeout=remaining())
        try:
            return handle.json_value()
        finally:
            handle.dispose()

    canvas.evaluate("""canvas => {
        window.profileBackground = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    }""", timeout=remaining())
    move(x, y)
    after_input({'pointer': f'{x},{y}'})
    page.mouse.down()
    try:
        picked = after_input({'egg': 'WA'})
        for _ in range(20):
            x -= 25
            y -= 8
            move(x, y)
            carried = after_input({'pointer': f'{x},{y}', 'egg': 'WA'})
    finally:
        page.mouse.up()
    # The first neutral-cursor paint can already contain the emerging or hatched Walret.
    released = wait_for(carried['updates'], {'cursor': '1000', 'egg': 'WA'})
    hatched = released
    if released['states'] != '9,32':
        hatched = wait_for(released['updates'], {'states': '9,32', 'egg': 'WA'})
    verify_hatch(initial, picked, carried, released, hatched)
    grip = carry_visible_walret(page, canvas, move, remaining)
    return dict(picked=picked, carried=carried, released=released, hatched=hatched, grip=grip)


def pass_welcome(page, remaining):
    """The Welcome page opens over the playpen when the loading line ends, unless the deployment skips the pages before
    the game (PETZ_SKIP_PREGAME). The game window says which in data-welcome (web/oddballz/welcome-page.js); an open
    page shows Oddballz's changelog (the image carries its dated files and combines them) and is closed with its Play
    button, so the stage under it takes the pointer."""
    # Each wait is given a function, not a bare expression: the page's Content-Security-Policy has no 'unsafe-eval',
    # and an expression is evaluated again as a string at every poll after the first, which the policy refuses.
    state = page.wait_for_function("()=>document.querySelector('#oddballz-window')?.dataset.welcome",
                                   timeout=remaining()).json_value()
    if state == 'open':
        if page.locator('#oddballz-welcome-dialog [data-intro-entry]').count() < 1:
            raise ValueError('the Oddballz Welcome page shows no changelog')
        page.locator('#oddballz-welcome-play').click(timeout=remaining())
        page.wait_for_function("()=>document.querySelector('#oddballz-window')?.dataset.welcome==='closed'", timeout=remaining())
    elif state != 'skipped':
        raise ValueError(f'unexpected Oddballz Welcome page state: {state!r}')
    return state


# What a failed start leaves in the Actions log. The page keeps its own record from before its first script, because
# a browser does not hand everything to the checking program: an Error written to the console arrives as its text
# without the stack in some browsers, and a worker's failure to load, parse or run is an event on the Worker object
# of the page that made it (the picture keeper's module worker is made by the page; web/shared/browser-picture-keep.js).
_PAGE_RECORD = """(() => {
    const record = window.__oddballzCheckRecord = [];
    const note = (kind, text) => { if (record.length < 60) record.push(kind + ': ' + String(text).slice(0, 2000)); };
    const told = value => {
        if (!(value instanceof Error)) { try { return typeof value === 'string' ? value : JSON.stringify(value) ?? String(value); } catch { return String(value); } }
        const stack = String(value.stack ?? ''), head = value.name + ': ' + value.message;
        return (stack.includes(value.message) ? stack : head + '\\n' + stack) + (value.cause ? '\\ncaused by ' + told(value.cause) : '');
    };
    const where = event => event.filename ? ' at ' + event.filename + ':' + event.lineno + ':' + event.colno : '';
    for (const level of ['error', 'warn']) {
        const original = console[level];
        console[level] = function (...values) { note('console.' + level, values.map(told).join(' ')); return original.apply(this, values); };
    }
    addEventListener('error', event => note('window error', event.error ? told(event.error) + where(event)
        : (event.message || 'a ' + (event.target?.tagName ?? 'resource') + ' failed to load: ' + (event.target?.src ?? event.target?.href ?? '')) + where(event)), true);
    addEventListener('unhandledrejection', event => note('unhandled rejection', told(event.reason)));
    const Native = window.Worker;
    if (Native) window.Worker = class extends Native {
        constructor(url, options) {
            super(url, options);
            const name = String(url) + ' (' + (options?.type ?? 'classic') + ')';
            note('worker made', name);
            this.addEventListener('error', event => note('worker error', name + ': '
                + (event.message || 'no message: its script, or a module it imports, failed to load or to parse') + where(event)));
            this.addEventListener('messageerror', () => note('worker messageerror', name));
        }
    };
})()"""

_PAGE_STATE = """() => {
    const text = element => (element.innerText ?? element.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 1500);
    const shown = element => { const box = element.getBoundingClientRect(); return box.width > 0 && box.height > 0; };
    const game = document.querySelector('#oddballz-window'), canvas = document.querySelector('#oddballz-playpen');
    return {
        record: window.__oddballzCheckRecord ?? null,
        userAgent: navigator.userAgent, crossOriginIsolated: globalThis.crossOriginIsolated, readyState: document.readyState,
        game: game ? {...game.dataset} : null, canvas: canvas ? {hidden: canvas.hidden, ...canvas.dataset} : null,
        note: document.querySelector('#oddballz-playpen-note')?.textContent ?? null,
        alerts: [...document.querySelectorAll('[role=alert],[role=alertdialog],dialog[open],[role=dialog]')].filter(shown)
            .map(element => (element.id || element.className || element.tagName) + ': ' + text(element)).slice(0, 8),
        status: [...document.querySelectorAll('[role=status],[role=progressbar]')].filter(shown).map(text).filter(Boolean).slice(0, 8)};
}"""


def launch_browser(playwright, name, timeout):
    """Playwright's bundled browser of that name, headless. --disable-gpu is a Chromium switch; Firefox gets none."""
    if name not in BROWSERS:
        raise ValueError(f'Unsupported browser: {name}')
    options = {'args': ['--disable-gpu']} if name == 'chromium' else {}
    return getattr(playwright, name).launch(headless=True, timeout=timeout, **options)


def failure_report(name, url, error, seen, state, picture):
    """The lines printed when the browser start fails: what the checking program saw, then what the page recorded."""
    lines = [f'--- Oddballz {name} failure: {type(error).__name__}: {str(error)[:1500]}', f'page address: {url}']
    for title, rows in seen.items():
        lines += [f'{title} ({len(rows)}):', *('  ' + row for row in rows)]
    if state is None:
        lines.append('page state: could not be read')
    else:
        for key in ('userAgent', 'crossOriginIsolated', 'readyState', 'game', 'canvas', 'note'):
            lines.append(f'{key}: {json.dumps(state.get(key))}')
        for key, title in (('alerts', 'failure window and alerts'), ('status', 'status lines'),
                           ('record', "the page's own record")):
            rows = state.get(key) or []
            lines += [f'{title} ({len(rows)}):', *('  ' + str(row).replace('\n', '\n    ') for row in rows)]
    lines.append(f'picture: {picture}')
    return '\n'.join(lines)


def check_browser(origin, name='chromium', out=None):
    from playwright.sync_api import sync_playwright

    deadline = monotonic() + 85
    def remaining():
        return max(1, int(1000 * (deadline - monotonic())))

    seen = {'page errors': [], 'console errors and warnings': [], 'answers of 400 and over': [], 'failed requests': [],
            'workers': []}
    def report(kind, message, limit=600):
        if len(seen[kind]) < 40:
            seen[kind].append(str(message)[:limit])

    def console(message):
        if message.type in ('error', 'warning'):
            place = message.location or {}
            report('console errors and warnings',
                   f"{message.type}: {message.text} ({place.get('url', '')}:{place.get('lineNumber', '')})")

    def worker(made):
        report('workers', 'started ' + made.url)
        made.on('close', lambda closed: report('workers', 'closed ' + closed.url))

    title = name.capitalize()
    with sync_playwright() as playwright:
        browser = launch_browser(playwright, name, min(15000, remaining()))
        try:
            print(f'Oddballz browser: {title} {browser.version}', flush=True)
            page = browser.new_page(viewport={'width': 1280, 'height': 800})
            page.add_init_script(_PAGE_RECORD)
            # The 85 s budget was set for 30 ms updates: keep Game Speed's stored "timer" value (no menu row; default is 54.925 ms).
            page.add_init_script("try{localStorage.setItem('oddballz.game-speed','timer');}catch{}")
            page.on('pageerror', lambda error: report('page errors', getattr(error, 'stack', None) or error, 2000))
            page.on('console', console)
            page.on('worker', worker)
            page.on('response', lambda response: report('answers of 400 and over', f'{response.status} {response.url}') if response.status >= 400 else None)
            page.on('requestfailed', lambda request: report('failed requests', f'{request.failure} {request.method} {request.url}'))
            try:
                page.goto(origin+'/games/', wait_until='domcontentloaded', timeout=remaining())
                page.locator('a[data-game="oddballz"][href="/oddballz/"]').click(timeout=remaining())
                page.wait_for_url(origin+'/oddballz/', wait_until='domcontentloaded', timeout=remaining())
                # Oddballz auto-starts on page open; press the fallback Run button only if a deployment kept it idle.
                start_button = page.locator('button.run-button.run-icon')
                if start_button.is_visible():
                    start_button.click(timeout=remaining())
                canvas = page.locator('#oddballz-playpen')
                canvas.wait_for(state='visible', timeout=remaining())
                page.wait_for_function("()=>Number(document.querySelector('#oddballz-playpen')?.dataset.updates)>=2",
                                       timeout=remaining())
                print('Oddballz browser Welcome page:', pass_welcome(page, remaining))
                sample = canvas.evaluate(_STAGE_SAMPLE, timeout=remaining())
                verify_stage(sample)
                print('Oddballz browser stage:', json.dumps(sample))
                before = canvas.evaluate(_WALRET_PROFILE, timeout=remaining())
                hatch = hatch_walret(page, canvas, sample, remaining)
                after = canvas.evaluate(_WALRET_PROFILE, timeout=remaining())
                verify_first_visit_saved(before, after)
                print('Oddballz browser Walret hatch:', json.dumps(dict(hatch, savedVisit=after['date'])))
            except Exception as error:
                # The deadline may be spent: the picture has its own short limit, and a page that no longer answers
                # leaves what the checking program saw.
                state = picture = None
                try:
                    state = page.evaluate(_PAGE_STATE)
                except Exception as unread:
                    report('page errors', f'the page state could not be read: {unread}')
                if out is None:
                    picture = 'not kept (no --out)'
                else:
                    try:
                        out.mkdir(parents=True, exist_ok=True)
                        page.screenshot(path=str(out / 'failure.png'), timeout=5000)
                        picture = str(out / 'failure.png')
                    except Exception as unsaved:
                        picture = f'not kept: {unsaved}'
                text = failure_report(title, page.url, error, seen, state, picture)
                if out is not None:
                    try:
                        (out / 'failure.txt').write_text(text + '\n', encoding='utf-8')
                    except OSError:
                        pass
                print(text, flush=True)
                raise RuntimeError(f'{title} Oddballz startup failed at {page.url}: {str(error)[:300]}') from error
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True, help='Local HTTP image origin')
    parser.add_argument('--mode', choices=('disabled', 'enabled'), default='disabled')
    browser = parser.add_mutually_exclusive_group()
    browser.add_argument('--browser-only', action='store_true', help='Run browser gameplay against an already verified enabled image')
    browser.add_argument('--browser', action='store_true', help='Open the enabled image in a bundled headless browser (--browser-name)')
    parser.add_argument('--browser-name', choices=BROWSERS, default='chromium',
                        help='The bundled Playwright browser --browser opens (default: chromium)')
    parser.add_argument('--out', type=Path, help='Folder for failure.png and failure.txt of a failed --browser start')
    args = parser.parse_args()
    if (args.browser or args.browser_only) and args.mode != 'enabled':
        parser.error('Browser checks require --mode enabled')
    url = urlsplit(args.url)
    if url.scheme != 'http' or url.hostname not in {'localhost', '127.0.0.1', '::1'} or url.username is not None or url.path not in ('', '/') or url.query or url.fragment:
        parser.error('--url must be a local HTTP origin')

    def request(path, limit, headers):
        connection = http.client.HTTPConnection(url.hostname, url.port, timeout=8)
        try:
            connection.request('GET', path, headers=headers)
            response = connection.getresponse()
            body = response.read(limit + 1)
            if len(body) > limit:
                raise ValueError(f'{path} exceeded {limit} bytes')
            return response.status, response.headers, body
        finally:
            connection.close()

    def get(path, limit):
        status, headers, body = request(path, limit, {'Accept-Encoding': 'identity'})
        return status, headers.get_content_type(), body

    if not args.browser_only:
        check(args.mode, get, request)
    if args.browser or args.browser_only:
        check_browser(args.url.rstrip('/'), args.browser_name, args.out)
    print(f'Oddballz image probe passed ({args.mode})')


if __name__ == '__main__':
    main()
