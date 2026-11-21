"""Probe the running, prepared Oddballz image before publication."""
import argparse
import hashlib
import http.client
import json
import re
from time import monotonic
from urllib.parse import urlsplit


BUNDLE = '/api/oddballz/bundle/'
# The original common/base ODD.bhd entry, independent of the served manifest.
HEADER_SHA = 'f70e22a0c66da7c13daa6c3519957c79d84269313872525928b91acf1c94696b'
HEADER_SIZE = 48462
HELP_SHA = '39a2aa23b7b84832613c93751664c23560dc79bfc9a13a3efb1d3470565694e8'
HELP_SIZE = 225146
GRUB_SHA = 'ad85b81c55710250861f47aab5b891f6e9f04b607f07af7e355c9079bd5f957e'
GRUB_SIZE = 1734
BRAIN_SHA = 'c478ea3cc1a91116fc3a98960bad52bf4e08b4302b9e643f48ac0592e9f0d4ec'
BRAIN_SIZE = 5276
RETAIL = {'HK': (1, 1), 'QP': (1, 2), 'AN': (1, 4), 'WA': (1, 7), 'DI': (1, 8), 'AE': (1, 9), 'LP': (1, 10)}
OPTIONAL = {'NV': (1, 3), 'JE': (1, 5), 'SM': (1, 6), 'PF': (1, 11), 'DA': (1, 12), 'GZ': (2, 1)}


def original_resources():
    return (('creature/header', 'ODD.bhd', HEADER_SIZE, HEADER_SHA),
            ('help/ODDZHELP.HLP', 'ODDZHELP.HLP', HELP_SIZE, HELP_SHA),
            ('food/scripts', 'GRUB.scp', GRUB_SIZE, GRUB_SHA),
            ('brain/defaults', 'brain-defaults.bin', BRAIN_SIZE, BRAIN_SHA))


def verify_manifest(manifest, expected_optional=None):
    if manifest.get('format') != 'oddballz-bundle-v1' or type(manifest.get('stageContents')) is not int or manifest['stageContents'] != 1:
        raise ValueError('Expected the modern Oddballz playpen bundle')
    slots = RETAIL | OPTIONAL
    codes = {}
    for key in ('eggs', 'downloads', 'hatchable'):
        rows = manifest[key]
        codes[key] = {row['code'] for row in rows}
        if len(codes[key]) != len(rows):
            raise ValueError(f'Duplicate {key} entry')
        if key != 'hatchable':
            for row in rows:
                if row['code'] in slots and (row['tray'], row['slot']) != slots[row['code']]:
                    raise ValueError(f'Incorrect slot for {row["code"]}')
    installed = codes['eggs']
    if not RETAIL.keys() <= installed <= slots.keys() or codes['hatchable'] != installed or codes['downloads'] != OPTIONAL.keys() - installed:
        raise ValueError('Installed, hatchable and downloadable creatures disagree')
    included = installed & OPTIONAL.keys()
    if expected_optional is not None and included != set(expected_optional):
        raise ValueError(f'Expected optional eggs {sorted(expected_optional)}, found {sorted(included)}')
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
    if manifest['files']['help/ODDZHELP.HLP'].get('source') != {'disk':'ODDZHELP.HLP'}:
        raise ValueError('Incorrect disk source for ODDZHELP.HLP')
    script = manifest['files']['food/scripts']
    if (script.get('source') != {'module': 'common/base', 'type': 'SCP', 'name': 'GRUB', 'path': 'scripts/GRUB.scp'}
            or script.get('resource') != {'size': GRUB_SIZE, 'sha256': GRUB_SHA}):
        raise ValueError('Incorrect original resource for GRUB.scp')
    # Each creature that hatches has the rest of its voice as one item (bundle.py); without it the creature is
    # silent for most of its everyday sounds.
    for code in sorted(installed):
        voice = manifest['files'].get(f'cat-waves/{code}/voice', {}).get('voice')
        if not isinstance(voice, dict) or type(voice.get('waves')) is not int or voice['waves'] < 1:
            raise ValueError(f'Missing creature voice for {code}')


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


def check(mode, get, transfer=None, *, expected_optional=None):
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
        if marker not in read(path, 'text/html', 512 * 1024):
            raise ValueError(f'{path} is missing its page marker')
    raw_manifest = read(manifest, 'application/json', 4 * 1024 * 1024)
    verify_manifest(json.loads(raw_manifest), expected_optional)
    if transfer:
        verify_transfer(transfer, manifest, len(raw_manifest), 'br')
        verify_transfer(transfer, BUNDLE + HEADER_SHA + '.bin', HEADER_SIZE, 'gzip')
    for _, name, size, digest in original_resources():
        data = read(BUNDLE + digest + '.bin', 'application/octet-stream', size)
        if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'Served {name} has incorrect size or SHA-256')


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


def check_browser(origin):
    from playwright.sync_api import sync_playwright

    deadline = monotonic() + 85
    def remaining():
        return max(1, int(1000 * (deadline - monotonic())))

    messages = []
    def report(message):
        if len(messages) < 8:
            messages.append(str(message)[:300])

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=['--disable-gpu'], timeout=min(15000, remaining()))
        try:
            page = browser.new_page(viewport={'width': 1280, 'height': 800})
            page.on('pageerror', report)
            page.on('response', lambda response: report(f'{response.status} {response.url}') if response.status >= 400 else None)
            page.on('requestfailed', lambda request: report(f'{request.failure} {request.url}'))
            try:
                page.goto(origin+'/games/', wait_until='domcontentloaded', timeout=remaining())
                page.locator('a[data-game="oddballz"][href="/oddballz/"]').click(timeout=remaining())
                page.wait_for_url(origin+'/oddballz/', wait_until='domcontentloaded', timeout=remaining())
                # The page starts as Petz 5's does: the start button with the game's icon, pressed, loads the playpen.
                page.locator('button.run-button.run-icon').click(timeout=remaining())
                canvas = page.locator('#oddballz-playpen')
                canvas.wait_for(state='visible', timeout=remaining())
                page.wait_for_function("Number(document.querySelector('#oddballz-playpen')?.dataset.updates)>=2",
                                       timeout=remaining())
                sample = canvas.evaluate(_STAGE_SAMPLE, timeout=remaining())
                verify_stage(sample)
                print('Oddballz browser stage:', json.dumps(sample))
                before = canvas.evaluate(_WALRET_PROFILE, timeout=remaining())
                hatch = hatch_walret(page, canvas, sample, remaining)
                after = canvas.evaluate(_WALRET_PROFILE, timeout=remaining())
                verify_first_visit_saved(before, after)
                print('Oddballz browser Walret hatch:', json.dumps(dict(hatch, savedVisit=after['date'])))
            except Exception as error:
                try:
                    report(page.locator('#oddballz-playpen-note').text_content(timeout=1500))
                    report(page.locator('#oddballz-playpen').evaluate('c=>JSON.stringify(c.dataset)', timeout=1500))
                except Exception:
                    pass
                raise RuntimeError(f'Chromium Oddballz startup failed at {page.url}: {messages}') from error
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True, help='Local HTTP image origin')
    parser.add_argument('--mode', choices=('disabled', 'enabled'), default='disabled')
    parser.add_argument('--browser', action='store_true', help='Open the enabled image in bundled headless Chromium')
    parser.add_argument('--expect-optional-eggs', nargs='*', choices=sorted(OPTIONAL),
                        help='Check the exact installed optional eggs. Pass no codes for the standard retail image.')
    args = parser.parse_args()
    if args.browser and args.mode != 'enabled':
        parser.error('--browser requires --mode enabled')
    if args.expect_optional_eggs is not None and args.mode != 'enabled':
        parser.error('--expect-optional-eggs requires --mode enabled')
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

    check(args.mode, get, request, expected_optional=args.expect_optional_eggs)
    if args.browser:
        check_browser(args.url.rstrip('/'))
    print(f'Oddballz image probe passed ({args.mode})')


if __name__ == '__main__':
    main()
