"""The Oddballz playpen filling the page, in a browser, at several window sizes and while the window changes size, and
the hands: an egg taken out of the crate with the pointer, carried, let go, hatching, its creature out.

With the game chooser on and the Oddballz bundle written from the asset tree (resources/oddballz/) into a folder of this
run, /oddballz/ is opened at a desktop size (1280 by 800), a small window (400 by 320), a phone upright (390 by 844) and
sideways (844 by 390). The page's clock is Playwright's: it runs while the page loads and is paused once the playpen is
drawn, so that what is looked at belongs to one update (the canvas's data-updates). At each size: the stage is the
playpen box's size by the rule of web/oddballz/playpen.js (oddballzStageLayout: one stage pixel per CSS pixel, at least
375 by 300, scaled down to fit a smaller box), the canvas holds exactly that many pixels and is shown at the layout's
size in the middle of the box, sharp, the page does not scroll, and the canvas's bytes are the ones Node draws from the
same bundle for that stage at that update (tests/oddballz/oddballz_stage_pins.mjs). A first start shows the eggs in their crate
and no creature (milestone 6). On the desktop (with the mouse) and the phone upright (with one finger, touch pointer
events) the clock is then run on one update at a time while the pointer takes Walret's egg (slot 7) out of the crate,
carries it 20 updates down and left and lets it go; then until the egg hatches and the creature is out. Every input is
logged with the update count it came after and the stage place the page read (data-pointer). Phone sideways, where the
shelf sits low enough for it, Quadrapus's egg (slot 2) is taken out with a finger, carried up over the funnel and let
go there: the funnel opens, the egg falls into it and is back in its slot. Node replays the same
inputs at the same updates and each canvas looked at is again Node's, as are the egg out, the states and the cursor
(data-cursor). Then the desktop window is made smaller and larger while the clock is paused: the stage follows the box,
the shelf is not placed again but kept inside by its top strip, and every picture is again Node's. The server runs
without the Petz 5 assets; the check needs only the asset tree and Node.js.
Options > General Options... and Help > About..., windows laid out from the original templates, are resized by their
size grip (window_grips): their bottom buttons keep their distance from the bottom edge, About's credits list takes
the added height, and everything else stays where the template puts it.

--server production puts the production handler (deploy/server.py) in front; --out DIR keeps screenshots
(fill-<size>.png, fill-resize-<n>.png, hands-<size>-<moment>.png: egg-out, carried, dropped, hatching, out, later, and
funnel-<moment>.png: carried, falling, returned).
--include-food exercises the desktop Grub Jar and LightSwitch and hatches Dynaroo and Honker on a food-enabled bundle,
then each of the six added eggs (Grinnz, Norvil, Snowbo, 102, Skorch, Jester) from its original tray slot: every
food-enabled bundle holds all thirteen.
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import argparse, json, math, os, shutil, struct, subprocess, tempfile, threading, time
from base64 import b64decode, b64encode
from hashlib import sha256
import wave
from types import SimpleNamespace
from unittest.mock import patch
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the check (server/shared/runtime_config.py)
from tests.shared.browser_gallery_replacement import verify_replaced_thumbnail
from deploy.check_oddballz_image import VISIBLE_CAT_POINT
from deploy.server import GameServer, production_handler
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, handler_for
from tools.oddballz.assets.bundle import PHOTO_TREE, bundle
from tools.oddballz.assets.tree import TREE_ROOT
from tools.petz.assets.kinds._graphics import png
from server.oddballz import ballz as original_ballz

SIZES = {'desktop': dict(viewport={'width': 1280, 'height': 800}),
         'small': dict(viewport={'width': 400, 'height': 320}),
         'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True),
         'phone-sideways': dict(viewport={'width': 844, 'height': 390}, device_scale_factor=3, is_mobile=True, has_touch=True)}
LEGACY_CIVIL_TIME = '2026-11-18T12:05:00Z'
# The desktop window made smaller, larger, then smaller than the smallest stage while the page runs.
RESIZES = [(900, 600), (1500, 950), (420, 330)]
# The hands: where slot 7 ("EggG") is from the shelf's corner (SHLF's EggG (107,155)-(135,192) less ShlfA's corner
# (29,24)), and each carrying update's move (stage pixels): the mouse 25 left and 8 up, a finger 5 left and 12 up.
SLOT7 = (78 + 14, 131 + 18)
# Over the funnel (1150:2752: from the shelf's left to 187 short of its right, from 200 above its top to 10 below), from
# the shelf's corner.
OVER_FUNNEL = (60, 5)
CARRY = {'desktop': (-25, -8), 'phone': (-5, -12)}
# What the page shows: the box, the canvas (its pixels, its place, what it says it holds) and the page's scroll size,
# all read before the first await, so that they belong to one update.
LOOK = """async()=>{const canvas=document.getElementById('oddballz-playpen'),box=document.getElementById('oddballz-stage'),note=document.getElementById('oddballz-playpen-note');
 const r=canvas.getBoundingClientRect(),b=box.getBoundingClientRect(),data=canvas.hidden?null:canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,d=canvas.dataset;
 const phone=document.querySelector('[data-phone-controls]'),mode=phone&&!phone.hidden?phone.querySelector('[data-phone-room-mode]'):null,bar=mode?phone.getBoundingClientRect():null;
 const look={phoneMode:mode?(mode.getAttribute('aria-pressed')==='true'?'native':'fit'):null,phoneBar:bar?[bar.left,bar.top,bar.width,bar.height]:null,startupSeed:Number(d.startupSeed),hidden:canvas.hidden,note:note.textContent,size:[canvas.width,canvas.height],stage:d.stage??null,zoom:d.zoom??null,shelf:d.shelf??null,creature:d.creature||null,background:d.background??null,
  updates:d.updates===undefined?null:Number(d.updates),frame:d.frame?Number(d.frame):null,egg:d.egg||null,states:d.states??null,cursor:d.cursor??null,pointer:d.pointer??null,label:canvas.getAttribute('aria-label'),
  box:[Math.floor(b.right)-Math.ceil(b.left),Math.floor(b.bottom)-Math.ceil(b.top)],boxRect:[b.left,b.top,b.width,b.height],rect:[r.left,r.top,r.width,r.height],rendering:getComputedStyle(canvas).imageRendering,
  view:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],status:(document.querySelector('header,h1,#oddballz-status,#oddballz-storage')?'title area':'')+(document.getElementById('oddballz-milestone')?.textContent??''),sha256:null};
 if(data)look.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(v=>v.toString(16).padStart(2,'0')).join('');
 return look;}"""
DRAWN = "()=>!document.getElementById('oddballz-playpen').hidden||document.getElementById('oddballz-playpen-note').textContent!==''"
UPDATES = "()=>Number(document.getElementById('oddballz-playpen').dataset.updates)"
DATA = "()=>({...document.getElementById('oddballz-playpen').dataset})"
# The scenarios on a paused clock count their updates in the 30 ms the program's timer asks for: Game Speed's "timer"
# value (stored only, no menu row), kept before the page starts (the default is the original's 54.925 ms: web/oddballz/game-speed.js).
TIMER_SPEED = "try{localStorage.setItem('oddballz.game-speed','timer');}catch{}"
# Chromium's touch input creates an active pointer that the canvas can capture.
# Playwright's touchscreen helper supports taps only.
def send_touch(session, kind, x, y):
    points = [] if kind == 'touchEnd' else [dict(x=x, y=y, id=1)]
    session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))

# The page has taken a new window size: the canvas holds the stage the box now gives (the rule written again, on the
# whole CSS pixels inside the box).
SETTLED = """([w,h])=>{const r=document.getElementById('oddballz-stage').getBoundingClientRect(),W=Math.floor(r.right)-Math.ceil(r.left),H=Math.floor(r.bottom)-Math.ceil(r.top),z=Math.max(1,Math.min(Math.floor(W/1280),Math.floor(H/960)));
 const mode=document.querySelector('[data-phone-controls]:not([hidden]) [data-phone-room-mode]'),fit=mode?.getAttribute('aria-pressed')==='false';
 return innerWidth===w&&innerHeight===h&&document.getElementById('oddballz-playpen').dataset.stage===(fit?'640x480':Math.max(375,Math.floor(W/z))+'x'+Math.max(300,Math.floor(H/z))); }"""


def item_file(manifest, key):
    """The bundle file an item travels in: its own, or its packet's (tools/oddballz/assets/bundle.py _pack)."""
    row = manifest['files'][key]
    return row['file'] if 'file' in row else manifest['packets'][row['packet']]['file']


def packed_item(manifest, key, data):
    """An item that travels as it is (no picture or sound package), from its bundle file's bytes: the file itself, or
    the item's range of its packet's byte file, cut from the literal bytes of the packet's form
    (web/shared/browser-packet-form.js) and checked against the item's size and SHA-256."""
    row = manifest['files'][key]
    if 'packet' not in row:
        return data
    offset, size, packet = row['offset'], row['size'], manifest['packets'][row['packet']]
    if 'bytes' in packet:
        assert data[:4] == b'PZJF' and data[4] in (1, 2), key
        places, packages = struct.unpack_from('<II', data, 8)
        before = 0
        for at in range(16, 16 + 12 * places, 12):
            start, length, _ = struct.unpack_from('<III', data, at)
            assert start + length <= offset or start >= offset + size, key
            if start < offset:
                before += length
        offset += 16 + 12 * places + packages * (5 if data[4] == 2 else 4) - before
    item = data[offset:offset + size]
    assert (len(item), sha256(item).hexdigest()) == (size, row['sha256']), key
    return item


def shelf_frame_middle(folder, name):
    """Read the authored frame's centre relative to ShlfA from the exported SHLF table."""
    manifest = json.loads((folder / 'manifest.json').read_text(encoding='utf-8')); table = packed_item(manifest, 'filmstrips/SHLF.flh', (folder / item_file(manifest, 'filmstrips/SHLF.flh')).read_bytes())
    frames = {}
    for index in range(struct.unpack_from('<H', table, 4)[0]):
        offset = 12 + 40 * index
        frame_name = table[offset + 16:offset + 32].split(b'\0', 1)[0].decode('latin-1')
        if frame_name not in frames:
            frames[frame_name] = struct.unpack_from('<4h', table, offset)
    l, t, r, bottom = frames[name]; base = frames['ShlfA']
    return (l + r) // 2 - base[0], (t + bottom) // 2 - base[1]


def layout(width, height):
    """The rule of web/oddballz/playpen.js oddballzStageLayout, written again: (stage, zoom, CSS width, CSS height)."""
    w, h = max(0, math.floor(width)), max(0, math.floor(height))
    zoom = max(1, min(w // 1280, h // 960))
    stage = (max(375, w // zoom), max(300, h // zoom))
    scale = min(zoom, w / stage[0], h / stage[1])
    return stage, zoom, min(w, stage[0] * scale), min(h, stage[1] * scale)


def tray_one_glyph(page):
    """Rasterize the host's dialog font in an empty canvas, independently of the playpen."""
    return page.evaluate("""()=>{
      const c=document.createElement('canvas'); c.width=c.height=40;
      const g=c.getContext('2d'); g.font='10px "MS Sans Serif", "Microsoft Sans Serif", Arial, sans-serif';
      const ascent=g.measureText('1').fontBoundingBoxAscent;
      if(!Number.isFinite(ascent))g.textBaseline='top';
      g.fillStyle='white';g.fillText('1',0,Number.isFinite(ascent)?ascent:0);
      const data=g.getImageData(0,0,40,40).data, ink=[];
      for(let p=0;p<1600;p++)if(data[4*p+3]>=128)ink.push(p);
      if(!ink.length)throw Error('The host font has no visible tray-one glyph');
      return ink;
    }""")


def pins(folder, runs):
    """Node's stages for runs of sizes, inputs and looks (tests/oddballz/oddballz_stage_pins.mjs)."""
    node = shutil.which('node') or str(Path(os.environ.get('ProgramFiles', r'C:\Program Files')) / 'nodejs' / 'node.exe')
    runs = [{'civilTime': LEGACY_CIVIL_TIME, **run} for run in runs]
    done = subprocess.run([node, str(ROOT / 'tests' / 'oddballz' / 'oddballz_stage_pins.mjs'), str(folder), json.dumps(runs)], cwd=ROOT, capture_output=True, text=True, timeout=900,
                          env={**os.environ, 'NODE_OPTIONS': '--max-old-space-size=4096'})
    assert done.returncode == 0, done.stdout + done.stderr
    return json.loads(done.stdout)


def serve(root, folder, production):
    with patch('server.shared.server.report_build_id', return_value='check-build'):
        base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures', font_packet_path=root / 'fonts.json',
                           # skipPregame: the Welcome page (web/oddballz/welcome-page.js) is not opened over the stage these checks press.
                           application_bundle_root=root / 'bundle', voice_root=root / 'voice', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, game_chooser=True,
                           # Five creatures out at most (ODDBALLZ_MAX_CREATURES): the scope "Several creatures out" takes a sixth egg and expects it refused.
                           crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'), oddballz_bundle_root=folder, oddballz_max_creatures=5)

    class Handler(production_handler(base) if production else base):
        def log_message(self, *a): pass
    server = (GameServer if production else PetzHTTPServer)(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def paused(page):
    """Pause the page's (Playwright) clock where it is now: no timer and no animation frame runs until it is run on."""
    try:
        # An ISO string: Playwright's Python API reads a number as Unix seconds, not the page's milliseconds.
        page.clock.pause_at(page.evaluate('()=>new Date(Date.now()+1).toISOString()'))
    except Exception as error:
        if 'Cannot fast-forward to the past' not in str(error):
            raise
        # Playwright freezes the clock before rejecting a target that passed in transit.
        page.clock.pause_at(page.evaluate('()=>new Date().toISOString()'))


def settle(page, size, timeout=30):
    """Wait, without the page's own timers (the clock is paused), until the page has taken the window size."""
    end = time.monotonic() + timeout
    while not page.evaluate(SETTLED, size):
        assert time.monotonic() < end, f'the page did not take the size {size}'
        time.sleep(0.05)


def one_update(page):
    """Run the paused clock on until exactly one more update has run (a page frame runs at most two)."""
    before = page.evaluate(UPDATES)
    # A native update needs 30 ms. Allow three ticks of virtual time for the first animation frame.
    for _ in range(12):
        page.clock.run_for(8)
        current = page.evaluate(UPDATES)
        if current != before:
            assert current == before + 1, 'more than one update in a frame'
            return
    raise AssertionError(('playpen update stopped', before, page.evaluate(DATA)))


def page_state(page):
    """For a failure's message: what the page publishes, the open dialogs and whether a menu is open."""
    return dict(data=page.evaluate(DATA), menu=menu_open(page),
                dialogs=page.evaluate("()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id)"))


def touch_arrived(page, look, contact, timeout=2):
    """Wait until the page's pointer is where a touch contact (CSS place) was sent. The browser hands touch input to
    the page on its own time, not when the command returns; an update run before that would not see it."""
    left, top, css_w, css_h = look['rect']; width, height = look['size']
    want = f"{math.floor((contact['x'] - left) * width / css_w)},{math.floor((contact['y'] - top) * height / css_h)}"
    end = time.monotonic() + timeout
    while page.evaluate(DATA).get('pointer') != want:
        if time.monotonic() >= end:
            return False
        time.sleep(0.01)
    return True


START = 'button.run-button.run-icon'


def enter(page):
    """Press the page's start button (the game's icon on a key, as on Petz 5's page): the playpen loads after it.
    A touch-only page (the page's own test for it, app.js touchOnly) is entered with a finger: a mouse press there
    would leave a mouse pointer resting where the playpen comes up, and the hand's art is fetched for a mouse."""
    start = page.locator(START)
    if page.evaluate("()=>matchMedia('(any-pointer: coarse)').matches&&!matchMedia('(any-pointer: fine)').matches"): start.tap()
    else: start.click()


def shown(look, name):
    """The canvas is the stage the box gives (the browser window below the menu bar: the page's game area fills the
    window), shown at the layout's size in the middle of the box's whole pixels, starting on a whole
    pixel of the window; nothing scrolls."""
    stage, zoom, css_width, css_height = layout(*look['box'])
    if look.get('phoneMode') == 'fit':
        stage, zoom = (640, 480), 1
        scale = min(look['box'][0] / 640, look['box'][1] / 480)
        css_width, css_height = 640 * scale, 480 * scale
    centered = (lambda value: value) if look.get('phoneMode') else math.floor
    # The page has no title area and shows no development status.
    assert not look['hidden'] and look['note'] == '' and look['status'] == '', (name, look)
    assert look['size'] == list(stage) and look['stage'] == f'{stage[0]}x{stage[1]}' and look['zoom'] == str(zoom), (name, look, stage, zoom)
    bx, by, bw, bh = look['boxRect']; x, y, w, h = look['rect']; unit = 1 / 64 + 1e-6  # the browser lays out in 1/64 CSS pixel
    assert abs(w - css_width) < unit and abs(h - css_height) < unit, (name, look, css_width, css_height)
    assert abs(x - (math.ceil(bx) + centered((look['box'][0] - css_width) / 2))) < unit and abs(y - (math.ceil(by) + centered((look['box'][1] - css_height) / 2))) < unit, (name, look)
    assert x >= bx - unit and y >= by - unit and x + w <= bx + bw + unit and y + h <= by + bh + unit, (name, look)
    # The box is the whole window but for the menu bar's row on its top edge.
    bottom = look['phoneBar'][1] if look.get('phoneBar') else look['view'][1]
    assert bx == 0 and abs(bw - look['view'][0]) < unit and abs(by + bh - bottom) < unit and 0 < by < 48, (name, look)
    if look.get('phoneBar'):
        px, py, pw, ph = look['phoneBar']
        assert px >= 0 and px + pw <= look['view'][0] + unit and py + ph <= look['view'][1] + unit, (name, look)
    assert look['rendering'] == 'pixelated' and look['scroll'] == look['view'], (name, look)
    return stage


def playpen_client_point(look, x, y):
    left, top, css_w, css_h = look['rect']
    width, height = look['size']
    return left + (x + 0.5) * css_w / width, top + (y + 0.5) * css_h / height


def hands(page, name, inputs, looks, out):
    """Take Walret's egg out, carry it, let it go, and run on until it has hatched and the creature is out. Each input
    is logged after the update count it follows; looks are taken at the moments the docstring names."""
    first = page.evaluate(LOOK); sx, sy = map(int, first['shelf'].split(','))
    place = [sx + SLOT7[0], sy + SLOT7[1]]
    session = page.context.new_cdp_session(page) if name != 'desktop' else None

    def client(x, y): return playpen_client_point(first, x, y)
    def give(what, x=None, y=None):
        n = page.evaluate(UPDATES)
        if name == 'desktop':
            if what == 'move': page.mouse.move(*client(x, y))
            elif what == 'leftDown': page.mouse.down()
            elif what == 'leftUp': page.mouse.up()
        else:
            kind = {'move': 'touchMove', 'leftDown': 'touchStart', 'leftUp': 'touchEnd'}[what]
            send_touch(session, kind, *client(x, y))
            if what == 'move':
                # The browser hands a touch move to the page on its own time, not when the command returns: read the
                # page's pointer once the move is there. (A first move inside the browser's touch slop may not come.)
                end = time.monotonic() + 2
                while page.evaluate(DATA).get('pointer') != f'{x},{y}' and time.monotonic() < end:
                    time.sleep(0.01)
        data = page.evaluate(DATA)
        if what == 'move': x, y = map(int, data['pointer'].split(',')); inputs.append([n, 'move', x, y])
        elif name != 'desktop' and what == 'leftDown': x, y = map(int, data['pointer'].split(',')); inputs.append([n, 'move', x, y]); inputs.append([n, what])
        else: inputs.append([n, what])
        return x, y

    def look(moment):
        seen = page.evaluate(LOOK); shown(seen, f'{name} {moment}'); looks.append(dict(seen, what=moment))
        if out: page.screenshot(path=str(out / f'hands-{name}-{moment}.png'))
        return seen

    # The mouse comes to the slot and presses; a finger touches down on it (its move comes with the press).
    if name == 'desktop': x, y = give('move', *place); one_update(page)
    else: x, y = place; one_update(page)
    give('leftDown', x, y); one_update(page)
    egg = look('egg-out'); assert egg['egg'] == 'WA' and egg['cursor'] == '1000', egg
    # Each move goes to its own place from where the egg was taken, whatever the page had read of the one before
    # (read back too early, a finger's move was repeated and the egg was let go short, over the funnel).
    dx, dy = CARRY[name]; sx0, sy0 = x, y
    for i in range(20):
        x, y = give('move', sx0 + dx * (i + 1), sy0 + dy * (i + 1)); one_update(page)
        if i == 9: look('carried')
    assert (x, y) == (sx0 + 20 * dx, sy0 + 20 * dy), ('the carry ended elsewhere', (x, y), (sx0, sy0), page.evaluate(DATA))
    assert page.evaluate(DATA)['cursor'] == '1005', page.evaluate(DATA)
    give('leftUp', x, y); one_update(page)
    for _ in range(5): one_update(page)
    dropped = look('dropped'); assert dropped['cursor'] == '1000' and dropped['egg'] == 'WA', dropped
    # Kept for a failure: each change of what the page publishes while the egg lies out, with its update.
    waited = []
    for _ in range(6000):
        data = page.evaluate(DATA)
        if data['states'] == '28,83': break
        row = [data['states'], data.get('egg') or '', data.get('creature') or '', data.get('cursor') or '', data.get('pointer') or '', data.get('stage') or '', data.get('shelf') or '']
        if not waited or waited[-1][1:] != row:
            waited.append([data.get('updates'), *row])
        page.clock.run_for(30)
    else:
        raise AssertionError(('the egg did not hatch', dict(
            dropped=[dropped[key] for key in ('updates', 'states', 'egg', 'creature', 'cursor', 'pointer', 'size', 'shelf')],
            changes=waited[:40], last=waited[-1], end=page.evaluate(DATA),
            dialogs=page.evaluate("()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id)"))))
    one_update(page); one_update(page); look('hatching')
    # Cue zero puts the egg away and enters lazyWatch (1178:152e) on the remaining birth script.
    for _ in range(600):
        if page.evaluate(DATA)['states'] == '9,32': break
        one_update(page)
    out_look = look('out'); assert out_look['creature'] and out_look['states'] == '9,32' and out_look['egg'] == 'WA', out_look
    page.clock.run_for(1500); look('later')


def funnel(page, folder, inputs, looks, out):
    """Quadrapus's egg (slot 2) out with a finger, carried up over the funnel and let go without a move: it falls in
    and is back in its slot (1158:0608, 1150:1cf4)."""
    first = page.evaluate(LOOK); left, top = first['rect'][0], first['rect'][1]; sx, sy = map(int, first['shelf'].split(','))
    bx, by = shelf_frame_middle(folder, 'EggB'); x, y = sx + bx, sy + by; tx, ty = sx + OVER_FUNNEL[0], sy + OVER_FUNNEL[1]
    # The press of the start button made the sound output and woke it (app.js mountOddballzPlaypen, gesture): one
    # context, running before the first drag without another press, so the opening plays while the egg is held.
    assert page.evaluate('()=>window.shelfAudio.contexts.length') == 1
    for _ in range(12):
        if page.evaluate("()=>window.shelfAudio.contexts[0]?.state==='running'"): break
        one_update(page)
    assert page.evaluate("()=>window.shelfAudio.contexts[0]?.state==='running'")
    # Sound has run since the first update: what started before this drag is not the funnel's.
    started_before = page.evaluate('()=>window.shelfAudio.started.length')

    session = page.context.new_cdp_session(page)
    def touch(kind, x, y):
        n = page.evaluate(UPDATES)
        send_touch(session, {'pointerdown': 'touchStart', 'pointermove': 'touchMove', 'pointerup': 'touchEnd'}[kind], left + x + 0.5, top + y + 0.5)
        if kind == 'pointermove':  # as in hands(): the page gets a touch move on the browser's own time
            end = time.monotonic() + 2
            while page.evaluate(DATA).get('pointer') != f'{x},{y}' and time.monotonic() < end:
                time.sleep(0.01)
        px, py = map(int, page.evaluate(DATA)['pointer'].split(','))
        inputs.append([n, 'move', px, py])
        if kind == 'pointerdown': inputs.append([n, 'leftDown'])
        if kind == 'pointerup': inputs.append([n, 'leftUp'])

    def look(moment):
        seen = page.evaluate(LOOK); shown(seen, f'funnel {moment}'); looks.append(dict(seen, what='funnel-' + moment))
        if out: page.screenshot(path=str(out / f'funnel-{moment}.png'))
        return seen

    touch('pointerdown', x, y); one_update(page)
    assert page.evaluate(DATA)['egg'] == 'QP', page.evaluate(DATA)
    for i in range(1, 9):
        touch('pointermove', x + (tx - x) * i // 8, y + (ty - y) * i // 8); one_update(page)
    one_update(page); look('carried')
    # Wait through the native open cue's admission deadline while the egg is held.
    for _ in range(40): one_update(page)
    touch('pointerup', tx, ty); one_update(page); one_update(page); look('falling')
    for _ in range(100):
        if not page.evaluate(DATA)['egg']: break
        one_update(page)
    back = look('returned'); assert back['egg'] is None and back['states'] == '28,84', back
    def expected(stem):
        return pickup_wave_signature(TREE_ROOT / 'sounds/base/sounds' / (stem + '.wav'))
    heard = page.evaluate('()=>Promise.all(window.shelfAudio.started)')[started_before:]
    assert heard and heard[0] == expected('EC_OPEN1') and heard[-1] == expected('EC_CLOS1'), heard
    assert heard[1:-1] and all(row == expected('EC_SUCK1') for row in heard[1:-1]), heard


# Read the two verified strips directly on the existing paused page. The immediate
# decoder needs neither animation ticks nor another worker to produce the oracle.
SWITCH_ART = """async ([sx,sy,width,height])=>{
 const {openOddballzBundle}=await import('/oddballz/bundle.js');
 const {readOddballzPalette,oddballzColourLookup,readOddballzBitmapFrame}=await import('/oddballz/art.js');
 const {unpackBrowserPictureNow}=await import('/shared/browser-picture-keep.js');
 const {loadBrowserPictureJxl}=await import('/shared/browser-picture-jxl.js');
 await loadBrowserPictureJxl();
 const bundle=await openOddballzBundle({unpack:unpackBrowserPictureNow});
 const [strip,plain,palette]=await Promise.all([bundle.filmstrip('filmstrips/SHLF'),
   bundle.file('playpens/PLAIN.bmp'),bundle.file('palette')]);
 const rgb=readOddballzPalette(palette),colours=oddballzColourLookup(rgb),base=strip.named('ShlfA');
 const colour=i=>rgb[i*3]*65536+rgb[i*3+1]*256+rgb[i*3+2];
 const index=(f,x,y)=>f.pixels[(f.height-1-y)*f.stride+x];
 const dark=colour(colours.lookup[0]),clear=colours.index(253),tile=readOddballzBitmapFrame(plain,rgb,colours);
 function frame(name){
   const f=strip.named(name),x=sx+f.left-base.left,y=sy+f.top-base.top;
   if(x<0||y<0||x+f.width>width||y+f.height>height||f.width*f.height>4096)
     throw Error('Unexpected switch bounds '+name);
   const mask=Array.from({length:f.width*f.height},(_,i)=>{
     const value=index(f,i%f.width,Math.floor(i/f.width));
     return value===clear?null:colour(value);
   });
   return {rect:[x,y,f.width,f.height],middle:[x+(f.width>>1),y+(f.height>>1)],mask};
 }
 // The plain grey tile repeats from (0,0). Select a nonblack pixel well above
 // the Grub, the bottom tutorial and the Shelf without consulting the public canvas.
 for(let y=0;y<Math.min(128,tile.height,sy);y++)for(let x=0;x<Math.min(128,tile.width,sx);x++){
   const value=colour(index(tile,x,y));
   if(value!==dark){
     // Popup Help uses Windows Menu and WindowFrame through the original palette lookup.
     const popupColors=[0xf0,0x64].map(v=>colour(colours.lookup[((v&240)<<4)|(v&240)|(v>>4)]));
     return {on:frame('SwchA'),off:frame('SwchB'),point:[x,y],tile:value,dark,popupColors};
   }
 }
 throw Error('No independent lit grey pixel outside the Shelf');
}"""

SWITCH_PIXELS = """({rect,point})=>{
 const ctx=document.getElementById('oddballz-playpen').getContext('2d');
 const rgb=(data,i)=>data[i]*65536+data[i+1]*256+data[i+2];
 const data=ctx.getImageData(...rect).data;
 return {pixels:Array.from({length:data.length/4},(_,i)=>rgb(data,4*i)),
         background:rgb(ctx.getImageData(...point,1,1).data,0)};
}"""


def verify_switch_pixels(mask, observed, background, dark=None):
    assert observed['background'] == background, 'unexpected playpen background at the grey control pixel'
    assert len(observed['pixels']) == len(mask) and None in mask, 'incomplete authored switch mask'
    assert any(value is not None and value != 0 for value in mask), 'no visible authored switch pixels'
    for i, (source, actual) in enumerate(zip(mask, observed['pixels'])):
        if source is not None or dark is not None:
            assert actual == (dark if source is None else source), ('switch pixel', i, source, actual)


def capture_failure(page, out, scenario, error):
    if out is None or page is None:
        return
    try:
        if not page.is_closed():
            page.screenshot(path=str(out / f'{scenario}-failure.png'), timeout=5000)
    except Exception as capture_error:
        error.add_note(f'{scenario} failure screenshot unavailable: {capture_error}')


def verify_about_credits(rendered, strings):
    # AboutDlgProc reads from 1400 until the first empty string, retaining indentation and spacer rows.
    expected = [strings[str(i)] for i in range(1400, 1511)]
    assert expected[0] == 'Oddballz was Created by' and expected[-1] == '*No animals were harmed in the making of this product.*'
    assert not strings.get('1511') and all(expected)
    rows = rendered.split('\n')
    assert len(rows) == len(expected), ('About credit row count', len(rows), len(expected))
    for i, (actual, authored) in enumerate(zip(rows, expected), start=1400):
        assert actual == authored, ('About RT_STRING', i, actual, authored)
    return {'rows': len(rows), 'first': rows[0], 'last': rows[-1]}


# The page's menu bar is Petz Reframed's shared one (app.js bindOddballzMenubar): its headings are the bar's buttons, an
# open menu is a child of the bar, and a row carries its original MENU 1000 command number (the port's File additions
# 61601 File Manager, 61600 Picture Gallery). The commands' own buttons are never shown.
def menu_heading(page, name):
    return page.locator(f'#oddballz-menubar > button[data-ui-control="menu.{name}"]')


def menu_row(page, command):
    return page.locator(f'#oddballz-menubar [role=menu] [data-ui-command="{command}"]')


def menu_open(page):
    return page.locator('#oddballz-menubar > [role=menu]').count() > 0


def choose_menu_command(page, name, command):
    """Open a heading's menu and choose a row with the keyboard, as a focused Enter does."""
    menu_heading(page, name).press('Enter')
    menu_row(page, command).press('Enter')


def general_option(page, box, checked=None):
    """A box of General Options (app.js bindOddballzGeneralOptions): the window opened by its command (the button
    Options > General Options... presses, so that a paused clock does not matter), a click on the box when it is to
    change (it applies at once), and the window's X, which closes it and keeps the change.
    Answers whether the box is ticked."""
    page.evaluate("()=>document.getElementById('oddballz-general').click()")
    dialog = page.locator('#odd-general-dialog'); dialog.wait_for(state='visible', timeout=10000)
    control = page.locator('#' + box)
    if checked is not None and control.is_checked() != checked: control.click()
    state = control.is_checked()
    dialog.locator('.nd-close').click(); dialog.wait_for(state='hidden', timeout=10000)
    return state


def open_playpen_about(page, manifest, origin):
    menu = page.locator('#oddballz-menubar')
    menu_heading(page, 'help').click(timeout=5000)
    about = menu.get_by_role('menuitem', name='About...', exact=True)
    expected = {origin + '/api/oddballz/bundle/' + manifest['files'][f'about/strings/{i}']['file'] for i in range(88, 96)}
    received = set()
    def response(reply):
        if reply.ok and reply.url in expected:
            received.add(reply.url)
    page.on('response', response)
    try:
        about.click(timeout=5000)
        dialog = page.get_by_role('dialog', name='About Oddballz', exact=True)
        credits = dialog.locator('#oddballz-about-credits').filter(has_text='Oddballz was Created by')
        credits.wait_for(state='visible', timeout=10000)
        report = verify_about_credits(credits.text_content(), json.loads((TREE_ROOT / 'program/strings.json').read_text(encoding='utf-8')))
        assert received == expected, ('missing About resource responses', expected - received)
        dialog.locator('#oddballz-about-ok:focus').wait_for(state='visible', timeout=5000)
        page.keyboard.press('Escape')
        dialog.wait_for(state='hidden', timeout=5000)
        menu.locator('button[data-ui-control="menu.help"]:focus').wait_for(state='visible', timeout=5000)
        assert not menu_open(page)
        return report
    finally:
        page.remove_listener('response', response)


# The Help (web/oddballz/help.js): the Help viewer both games share on Oddballz's own original help, converted
# (help/oddballz-help.json in the bundle). Its layer is open while its data-help-open is "true"; its aria-label names
# the help and the topic its window shows.
HELP_OPEN = "()=>document.querySelector('[data-help-viewer=true]')?.dataset.helpOpen==='true'"
HELP_CLOSED = "()=>document.querySelector('[data-help-viewer=true]')?.dataset.helpOpen!=='true'"
HELP_TOPIC = "t=>document.querySelector('[data-help-viewer=true]')?.getAttribute('aria-label')===t"
DIAGRAM_SHA256 = """async img=>{
    await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
    const context=canvas.getContext('2d');context.drawImage(img,0,0);
    const hash=await crypto.subtle.digest('SHA-256',context.getImageData(0,0,canvas.width,canvas.height).data);
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}"""


def help_open(page, title):
    """The Help's layer once it shows the topic of that title."""
    page.wait_for_function(HELP_OPEN, timeout=10000)
    page.wait_for_function(HELP_TOPIC, arg='Oddballz Help: ' + title, timeout=10000)
    return page.locator('[data-help-viewer=true]')


def help_index(viewer, word, title):
    """Help Topics, its Index, the word typed and Display: the topic of that title (a keyword of one topic)."""
    viewer.get_by_role('button', name='Help Topics', exact=True).click(timeout=5000)
    panel = viewer.locator('[data-help-topics=true]')
    panel.get_by_role('tab', name='Index', exact=True).click(timeout=5000)
    panel.get_by_label('Type the first few letters of the word you are looking for').fill(word)
    panel.get_by_role('button', name='Display', exact=True).click(timeout=5000)
    viewer.page.wait_for_function(HELP_TOPIC, arg='Oddballz Help: ' + title, timeout=10000)


def help_contents(viewer, book, row, title):
    """Help Topics, its Contents, a book of the original help opened and one of its rows: the topic of that title."""
    viewer.get_by_role('button', name='Help Topics', exact=True).click(timeout=5000)
    panel = viewer.locator('[data-help-topics=true]')
    panel.get_by_role('tab', name='Contents', exact=True).click(timeout=5000)
    panel.locator(f'[data-help-row="{book}"]').dblclick(timeout=5000)
    panel.locator(f'[data-help-row="{row}"]').dblclick(timeout=5000)
    viewer.page.wait_for_function(HELP_TOPIC, arg='Oddballz Help: ' + title, timeout=10000)


def open_playpen_manual(page, manifest, origin):
    menu = page.locator('#oddballz-menubar')
    trigger = menu_row(page, 108)
    if not trigger.is_visible():
        menu_heading(page, 'help').click(timeout=5000)
    url = origin + '/api/oddballz/bundle/' + manifest['files']['help/oddballz-help.json']['file']
    with page.expect_response(lambda response: response.url == url, timeout=10000) as loaded:
        trigger.click(timeout=5000)
    assert loaded.value.ok, ('Help response', loaded.value.status)
    # HELP_CONTENTS, the original's request: the topic window on the contents topic, with the keyboard.
    viewer = help_open(page, 'Oddballz Online Help')
    assert viewer.get_by_role('button', name='Help Topics', exact=True).evaluate('b=>b===document.activeElement')
    # Help Topics: Oddballz's own book, then the original help's books, made from its own Contents topic; its size grip.
    viewer.get_by_role('button', name='Help Topics', exact=True).click(timeout=5000)
    panel = viewer.locator('[data-help-topics=true]')
    panel.wait_for(state='visible', timeout=5000)
    books = panel.locator('[role=treeitem][aria-expanded]').evaluate_all('rows=>rows.map(r=>r.dataset.helpRow)')
    assert books == ['Oddballz Reframed', 'Oddballz Original', 'I. Introduction to Oddballz', 'II. Oddballz & their Environment',
                     'III. Your Oddballz Petz', 'IV. Other Important Facts & Figures'], books
    pages = panel.locator('[role=treeitem][data-help-row="Oddballz Reframed"] + [role=group] > [role=treeitem]').evaluate_all('rows=>rows.map(r=>r.dataset.helpRow)')
    assert pages[0] == 'Welcome to Oddballz Reframed' and len(pages) == 8, pages
    assert panel.locator('[data-window-grip=true]').count() == 1
    panel.get_by_role('button', name='Cancel', exact=True).click(timeout=5000)
    help_index(viewer, 'Toy Options', 'Toy Options')
    help_contents(viewer, 'III. Your Oddballz Petz', 'Feeding', 'Feeding')
    body = viewer.locator('[data-help-region=body]')
    definition = body.locator('a[data-help-link=popup]', has_text='Liqui-Food').first
    definition.press('Enter', timeout=5000)
    popup = viewer.locator('[data-help-popup=true]')
    popup.wait_for(state='visible', timeout=5000)
    assert popup.get_attribute('aria-label') == 'Liqui-Food'
    assert 'Liqui-Food gives your' in popup.inner_text()
    tick = page.evaluate(UPDATES)
    page.wait_for_function("tick=>Number(document.querySelector('#oddballz-playpen').dataset.updates)>tick", arg=tick, timeout=5000)
    page.keyboard.press('Escape')
    popup.wait_for(state='detached', timeout=5000)
    assert definition.evaluate('a=>a===document.activeElement')
    assert page.evaluate(HELP_OPEN), 'Escape closed the definition only'
    body.locator('a[data-help-link=jump]', has_text='train your Oddballz').first.press('Enter', timeout=5000)
    page.wait_for_function(HELP_TOPIC, arg='Oddballz Help: Training', timeout=10000)
    help_contents(viewer, 'II. Oddballz & their Environment', 'Toy Module & Oddballz Incubator', 'Oddballz Incubator & Toy Module')
    diagram = body.locator('[data-help-picture=true] img[width="447"]')
    diagram.wait_for(state='visible', timeout=5000)
    digest = diagram.evaluate(DIAGRAM_SHA256)
    assert digest == '4c7707b0e0b33e3aa997bf95779f53684d6ffc9c1dfa86dde1378e5ee31a259c', ('original |bm4', digest)
    tab_title = 'Minimize/Maximize Incubator Only'
    tab = body.locator(f'a[data-help-link=popup][aria-label="{tab_title}"]')
    tab.scroll_into_view_if_needed(timeout=5000)
    # The centre of the authored 9 by 44 hotspot, on the drawn diagram.
    point = diagram.evaluate("""img=>{
        const r=img.getBoundingClientRect(),x=r.left+106.5*r.width/447,y=r.top+205*r.height/391;
        return {x,y,label:document.elementFromPoint(x,y)?.getAttribute('aria-label')};
    }""")
    assert point['label'] == tab_title, ('illustrated incubator tab under pointer', point)
    page.mouse.click(point['x'], point['y'])
    popup.wait_for(state='visible', timeout=5000)
    assert popup.get_attribute('aria-label') == tab_title
    assert 'Click on this tab button to hide your Oddballz Incubator.' in popup.inner_text()
    page.keyboard.press('Escape')
    popup.wait_for(state='detached', timeout=5000)
    assert tab.evaluate('a=>a===document.activeElement')
    page.keyboard.press('Escape')
    page.wait_for_function(HELP_CLOSED, timeout=5000)
    menu.locator('button[data-ui-control="menu.help"]:focus').wait_for(state='visible', timeout=5000)
    assert not menu_open(page)
    return {'books': books, 'pages': pages, 'definition': 'Liqui-Food', 'linkedTopic': 'Training', 'diagramSha256': digest, 'diagramPopup': tab_title}


def open_playpen_startup_screens(page):
    menu = page.locator('#oddballz-menubar')
    menu_heading(page, 'help').click(timeout=5000)
    menu.get_by_role('menuitem', name='Startup Screens...', exact=True).click(timeout=5000)
    dialog = page.locator('#oddballz-startup-dialog')
    dialog.get_by_role('heading', name='Welcome to Oddballz', exact=True).wait_for(state='visible', timeout=10000)
    dialog.get_by_role('button', name='Next', exact=True).click(timeout=5000)
    characters = dialog.get_by_role('heading', name='Oddballz Characters', exact=True)
    characters.wait_for(state='visible', timeout=10000)
    image = dialog.get_by_role('img', name='Oddballz Characters', exact=True)
    dimensions = image.evaluate('async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}')
    assert dimensions == [462, 300], ('original RT_BITMAP 2100', dimensions)
    # No dialog stops the playpen. The caller has let the page's clock run (as for About and the
    # manual), so updates come on the browser's own time: with the walkthrough open and not modal, the count goes on.
    # (Counting exactly one update from a count read before Next was wrong: every update of the page turn ran between.)
    assert dialog.evaluate("d=>d.open&&!d.matches(':modal')"), ('the walkthrough is not a window over the game', page_state(page))
    tick = page.evaluate(UPDATES)
    try:
        page.wait_for_function("""tick=>{const d=document.getElementById('oddballz-startup-dialog');
          if(!d.open)throw Error('the walkthrough closed');
          return Number(document.getElementById('oddballz-playpen').dataset.updates)>tick;}""", arg=tick, timeout=5000)
    except Exception as error:
        raise AssertionError(('The playpen stopped behind the startup walkthrough', tick, page_state(page), str(error))) from error
    behind = page.evaluate(UPDATES) - tick
    dialog.get_by_role('button', name='Done', exact=True).click(timeout=5000)
    dialog.wait_for(state='hidden', timeout=5000)
    menu.locator('button[data-ui-control="menu.help"]:focus').wait_for(state='visible', timeout=5000)
    return {'page':'Oddballz Characters', 'imageDimensions':dimensions, 'updatesBehindWalkthrough':behind}


def modern_grub(browser, origin, folder, manifest, out):
    """Drive the visible grab through the normal page, checking moving pixels and original requests."""
    context = browser.new_context(**SIZES['desktop'])
    context.add_init_script(TIMER_SPEED)
    page = None
    try:
        page = context.new_page()
        problems, received = [], set()
        page.on('pageerror', lambda error: problems.append(str(error)))
        page.on('console', lambda message: problems.append(message.text) if message.type == 'error' else None)
        texture_keys = {f'textures/{stem}.bmp' for food in manifest['foods'] if food['type'] in (9, 10, 11)
                        for stem in food['textures']}
        assert texture_keys, 'the Grub models must have authored textures'
        required = {item_file(manifest, key) for key in texture_keys | {
            'filmstrips/SHLF.flh', 'filmstrips/SHLF.flm', 'tips/565', 'tips/566', 'sounds/EC_IRSO1',
            'egg-info/strings/582', 'popup/strings/583', 'popup/strings/588', 'popup/strings/589'}}
        painter_modules = {origin + '/oddballz/text-tips-canvas.js', origin + '/shared/browser-palette-platform.js'}
        loaded_modules = set()
        def response(reply):
            if reply.ok and reply.url in painter_modules: loaded_modules.add(reply.url)
            if reply.ok and reply.url.startswith(origin + '/api/oddballz/bundle/'):
                filename = reply.url.rsplit('/', 1)[-1]
                if filename in required: received.add(filename)
        page.on('response', response)
        page.clock.install()
        page.goto(origin + '/oddballz/'); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        first = page.evaluate(LOOK)
        shown(first, 'modern desktop')
        notice = page.locator('#oddballz-bundle-status')
        assert notice.evaluate('node => node.hidden && !node.textContent'), 'Unexpected limited-bundle notice on the modern stage'
        assert received == required, ('missing Shelf or Grub texture responses', required - received)
        assert loaded_modules == painter_modules, ('missing TextTips module response', painter_modules - loaded_modules)
        assert first['egg'] is None and first['creature'] is None and first['states'] == '28,84', first
        width, height = first['size']
        left, top, css_w, css_h = first['rect']
        sx, sy = map(int, first['shelf'].split(','))
        jx, jy = shelf_frame_middle(folder, 'GJarA')
        points = [(width // 6, height // 2), (width // 3, height // 2), (width // 2, height // 4)]
        def move(point):
            x, y = point
            page.mouse.move(left + (x + 0.5) * css_w / width, top + (y + 0.5) * css_h / height)
            assert page.evaluate(DATA)['pointer'] == f'{x},{y}'
        def tick():
            start = page.evaluate(UPDATES)
            for _ in range(60):
                page.clock.run_for(8)
                if page.evaluate(UPDATES) > start: break
            assert page.evaluate(UPDATES) == start + 1, ('modern playpen update', problems)
        def patches():
            return page.evaluate("""async points=>{
              const ctx=document.getElementById('oddballz-playpen').getContext('2d');
              return Promise.all(points.map(async ([x,y])=>{
                const data=ctx.getImageData(x-64,y-64,128,128).data;
                return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
              }));
            }""", points)
        def tip_pixels():
            # The native strip is at the bottom. Exclude the Shelf, Jar and moving Grub.
            return page.evaluate("""async()=>{
              const canvas=document.getElementById('oddballz-playpen'),w=canvas.width,h=canvas.height;
              const data=canvas.getContext('2d').getImageData(w>>2,h-24,w>>1,24).data;
              return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
            }""")
        # The first paint can precede the first timer. Establish the tutorial and the fully opened Jar before comparison.
        while page.evaluate(UPDATES) < 4: tick()
        baseline = patches()
        tutorial_pixels = tip_pixels()
        move((sx + jx, sy + jy))
        tick()
        page.mouse.down()
        tick()
        move(points[0])
        tick()
        at_first = patches()
        assert at_first[0] != baseline[0] and at_first[1:] == baseline[1:], ('first held Grub position', at_first, baseline)
        move(points[1])
        tick()
        at_second = patches()
        assert at_second[0] == baseline[0] and at_second[1] != baseline[1] and at_second[2] == baseline[2], ('Grub follows hand', at_second, baseline)
        assert tip_pixels() != tutorial_pixels, 'the Grub pickup did not change the visible tutorial text'
        for _ in range(8):
            if page.evaluate(DATA)['cursor'] == '1004': break
            tick()
        assert page.evaluate(DATA)['cursor'] == '1004', 'the Grub pickup did not show the holding hand'
        if out: page.screenshot(path=str(out / 'grub-held.png'))
        page.mouse.up()
        tick()
        move(points[2])
        tick()
        assert patches()[2] == baseline[2], 'a released Grub continued following the pointer'
        for _ in range(8):
            if page.evaluate(DATA)['cursor'] == '1000': break
            tick()
        data = page.evaluate(DATA)
        assert data['cursor'] == '1000', 'the Grub release did not restore the pointing hand'
        assert not data['egg'] and not data['creature'] and data['states'] == '28,84', data
        art = page.evaluate(SWITCH_ART, [sx, sy, width, height])

        def check_switch(lights):
            frame = art['on' if lights else 'off']
            observed = page.evaluate(SWITCH_PIXELS, dict(rect=frame['rect'], point=art['point']))
            verify_switch_pixels(frame['mask'], observed, art['tile'] if lights else art['dark'],
                                 None if lights else art['dark'])

        check_switch(True)
        move(art['on']['middle'])
        page.mouse.down()
        tick()
        check_switch(False)
        tick()
        check_switch(False)
        page.mouse.up()
        tick()
        move(art['off']['middle'])
        page.mouse.down()
        tick()
        check_switch(True)
        page.mouse.up()
        tick()
        relit_at = page.evaluate(UPDATES)
        page.clock.resume()
        about = open_playpen_about(page, manifest, origin)
        manual = open_playpen_manual(page, manifest, origin)
        startup = open_playpen_startup_screens(page)
        paused(page)
        stage = page.evaluate(LOOK)
        left, top, css_w, css_h = stage['rect']
        sx, sy = map(int, stage['shelf'].split(','))
        def shelf_button(name):
            dx, dy = shelf_frame_middle(folder, name)
            return sx + dx, sy + dy
        camera = shelf_button('Shlf_Button4A')
        label_width, label_height = page.evaluate("""()=>{
          const ctx=document.createElement('canvas').getContext('2d');
          ctx.font='10px "MS Sans Serif"';
          const m=ctx.measureText('Take Picture');
          return [Math.ceil(m.width),Math.ceil((m.fontBoundingBoxAscent??m.actualBoundingBoxAscent)+
                                              (m.fontBoundingBoxDescent??m.actualBoundingBoxDescent))];
        }""")
        rect = [camera[0]-label_width//2-5, camera[1]+40-label_height//2-3, label_width+10, label_height+6]
        assert 0 <= rect[0] <= width - rect[2] and 0 <= rect[1] <= height - rect[3], ('camera popup bounds', rect)
        def popup_box():
            # Check the entire native frame and the menu-coloured interior.
            # The glyph coverage can vary with the browser's actual font raster.
            pixels = page.evaluate(SWITCH_PIXELS, {'rect': rect, 'point': camera})['pixels']
            w, h = rect[2:]
            fill, frame = art['popupColors']
            border = pixels[:w]+pixels[-w:]+pixels[::w]+pixels[w-1::w]
            inside = [pixels[y*w+x] for y in range(1,h-1) for x in range(1,w-1)]
            return all(p == frame for p in border) and len(inside)//2 < inside.count(fill) < len(inside)
        move(camera)
        tick()
        assert not popup_box(), 'Camera label already visible before pressing the right button'
        page.mouse.down(button='right')
        tick()
        assert popup_box(), ('Missing native Take Picture label under the pointer', rect, art['popupColors'])
        move(points[0])
        page.mouse.up(button='right')
        tick()
        assert not popup_box(), ('Camera popup remained over the shelf after release', rect)

        move(shelf_button('Shlf_Button0A'))
        tick()
        page.mouse.down()
        tick()
        page.mouse.up()
        tick()
        viewer = help_open(page, 'Oddballz Online Help')
        assert viewer.get_by_role('button', name='Help Topics', exact=True).evaluate('b=>b===document.activeElement')
        page.keyboard.press('Escape')
        page.wait_for_function(HELP_CLOSED, timeout=5000)
        assert not problems, problems
        return {'updates': data['updates'], 'heldPatch': at_second[1], 'verifiedArtFiles': len(received),
                'relitAt': relit_at, 'about': about, 'manual': manual, 'startupScreens': startup,
                'shelfCameraPopup':rect, 'shelfHelpTopic':'Oddballz Online Help'}
    except Exception as error:
        capture_failure(page, out, 'grub-jar', error)
        raise
    finally:
        context.close()


# In a second document, replay the recorded pointer inputs on the same exported
# stage. Compare the public canvas's actual creature crop to the indexed surface.
# Compare each pose with its textures disabled, then with Dynaroo's two added
# balls hidden or Honker's body hidden to measure its visible contribution.
HATCH_ORACLE = """async ({code,width,height,inputs,moments,times,materials,startupSeed,trace={}})=>{
 if(!Number.isInteger(startupSeed)||startupSeed<0||startupSeed>0xffff)throw Error('A hatch replay needs its original startup seed');
 const {measureHatchMaterials,hatchBaseFrameRecord}=await import('/__hatch_materials__.mjs');
 const {oddballzPoseState}=await import('/oddballz/creature.js');
 const loaders=await import('/oddballz/bundle.js'),stage=await import('/oddballz/playpen.js');
 const sound=await import('/oddballz/shelf-sound.js'),{createOddballzTextCanvas}=await import('/oddballz/text-tips-canvas.js');
 const {drawOddballzWorld}=await import('/oddballz/world.js');
 const {createOddballzRandom}=await import('/oddballz/raster.js');
 const {copyOddballzDrawState}=await import('/oddballz/draw.js');
 const bundle=await loaders.openOddballzBundle(),scene=await loaders.loadOddballzPlaypen(bundle);
 if(bundle.manifest.brain!==undefined)scene.brainDefaults=await loaders.loadOddballzBrainDefaults(bundle);
 Object.assign(scene,await loaders.loadOddballzHatching(bundle,scene,startupSeed));
 const [shelf,food,tipStrings,eggTipTables,waves,popupStrings]=await Promise.all([loaders.loadOddballzShelfResources(bundle,scene),
  loaders.loadOddballzFood(bundle,scene),loaders.loadOddballzTextTips(bundle),loaders.loadOddballzEggTipTables(bundle),
  sound.loadOddballzShelfWaves(bundle),loaders.loadOddballzPopupStrings(bundle)]);
 scene.stageContents={shelf,food,tipStrings,popupStrings};scene.eggTipTables=eggTipTables;
 scene.textPlatform=createOddballzTextCanvas(document,scene);scene.measureTextHeight=scene.textPlatform.measureTextHeight;
 scene.createShelfSound=random=>sound.createOddballzShelfSound(waves,sound.createOddballzPlaypenWaveOutput(window),random);
 let now=times[0];Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
 const game=stage.createOddballzPlaypen(scene,{width,height}),surface=stage.createOddballzSurface(width,height),observed=[];
 if(game.world.resolveSprite(29)?.type!==29)throw Error('Hatch reference requires the original Snow owner');
 const control=stage.createOddballzSurface(width,height);
 game.draw(surface);
 for(let next=1;next<=moments.at(-1).update;next++){
  for(const [at,action,x,y] of inputs)if(at===next-1){
   if(action==='move')game.pointer.moveTo(x,y);else game.pointer[action]();
  }
  const paintTime=times[next];
  if(!Number.isFinite(paintTime)||paintTime<now)throw Error('Missing or out-of-order public paint time for update '+next);
  now=paintTime;game.update();
  const moment=moments.find(m=>m.update===next);
  // Snapshot before the normal paint. The Cat and world share a method-bearing
  // random stream; each counterfactual gets its own stream at that same state.
  const before=moment?copyOddballzDrawState(game.being.drawState,createOddballzRandom(game.world.random.state)):null;
  // Type 31 consumes pending and publishes drawn during paint. Each alternate
  // draw must see the same pending label as the unmodified reference surface.
  const popupBefore=moment&&game.world.shelfPopup?{...game.world.shelfPopup}:null;
  const whiskerPhase=game.world.whiskerPhase;game.draw(surface);
  // What the page published after this update (app.js paint): name the first update at which the replay leaves it.
  const published=trace[next];
  if(published){
   const w=game.world,at=game.creature,replayed=[w.cat.gs.state+','+w.cat.sm.state,at?[at.left,at.top,at.right,at.bottom].join(','):'',
    at?String(game.being.state[0]):'',w.crate.out.length?w.egg.code:''];
   if(replayed.join('|')!==published.join('|'))throw Error('Hatch replay first leaves the public stage at update '+next+
    ' (states, creature, frame, egg): public '+JSON.stringify(published)+', replay '+JSON.stringify(replayed)+
    ', previous public '+JSON.stringify(trace[next-1]??null)+', replay random state '+w.random.state);
  }
  if(!moment)continue;
  const c=game.being,r=game.creature;
  if(game.world.cat.code!==code||!r||[r.left,r.top,r.right,r.bottom].join(',')!==moment.rect||c.state[0]!==moment.frame)
   throw Error('Hatch replay disagrees with public geometry at update '+next);
  const [x,y,w,h]=moment.crop,patch=stage.createOddballzSurface(w,h);
  for(let row=0;row<h;row++)patch.pixels.set(surface.pixels.subarray((y+row)*width+x,(y+row)*width+x+w),row*w);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',stage.oddballzSurfaceRgba(patch,scene.rgb))),
   b=>b.toString(16).padStart(2,'0')).join('');
  if(!c.ballz.materialsReady)throw Error('Hatched creature lacks its material setup');
  if(code==='HK'&&(c.model.whiskers.map(({start,end})=>start+'-'+end).join(',')!=='30-57,30-58,30-59,31-60,31-61,31-62'||
     !c.model.whiskers.every(({start})=>c.model.drawOmitted[start]===1)))throw Error('Unexpected Honker whisker anchors');
  if(code==='DI'&&(c.ballz.balls!==67||c.ballz.added!==96||c.model.added[94].group!==0||c.model.added[95].group!==0))
   throw Error('Unexpected Dynaroo added-ball geometry or material setup');
  const differentPixels=(omit,materialTextures=c.ballz.materialTextures)=>{
   const ballz={...c.ballz,shown:c.ballz.shown.slice(),materialTextures};
   if(omit&&code==='DI'){ballz.shown[94]=0;ballz.shown[95]=0;}
   const world=game.world,random=createOddballzRandom(before.random.state);
   const cat={...world.cat,being:{...c,ballz,drawState:copyOddballzDrawState(before,random)}};
   if(omit&&code==='HK')cat.shown=0;
   const shelfPopup=popupBefore?{...popupBefore}:world.shelfPopup;
   const list=world.list.map(owner=>owner===world.cat?cat:owner===world.shelfPopup?shelfPopup:owner);
   drawOddballzWorld({...world,cat,random,whiskerPhase,shelfPopup,list},null,control);
   let different=0;
   for(let row=y;row<y+h;row++)for(let column=x;column<x+w;column++){
    const at=row*width+column,a=surface.pixels[at]*3,b=control.pixels[at]*3,rgb=scene.rgb;
    if(rgb[a]!==rgb[b]||rgb[a+1]!==rgb[b+1]||rgb[a+2]!==rgb[b+2])different++;
   }
   return different;
  };
  if(differentPixels(false)!==0)throw Error('Unmodified control disagrees with the normal render');
  const {scale,axes,ballScale,pan,tilt,roll,head}=oddballzPoseState(c.state);
  const sourceRecord=await hatchBaseFrameRecord(c,scene.animations);
  observed.push({update:next,frame:c.state[0],pose:{scale,axes,ballScale,pan,tilt,roll,head},
   sourceRecord,
   hash,[code==='HK'?'bodyPixels':'addedPixels']:differentPixels(true),
   ...measureHatchMaterials(c.ballz.materialTextures,materials,masked=>differentPixels(false,masked))});
 }
 return observed;
}"""


def write_hatch_crop(out, slug, moment, rgba):
    """Keep the stage-resolution public crop alongside its update and frame."""
    width, height = moment['crop'][2:]
    if width <= 0 or height <= 0 or len(rgba) != width * height * 4 or sha256(rgba).hexdigest() != moment['hash']:
        raise ValueError('Hatch crop pixels do not match the recorded dimensions and hash.')
    name = f"{slug}-update-{moment['update']}-frame-{moment['frame']}.png"
    (out / name).write_bytes(png(width, height, rgba))
    return name


def verify_hatch_frame_sources(root, moments, observed):
    """Identify each DI/HK base pose in the original shared BHD and BDT resources."""
    header_path = Path('common/base/animations/ODD.bhd')
    header = original_ballz.header((root / header_path).read_bytes())
    clips, references = {}, []
    for moment, row in zip(moments, observed, strict=True):
        frame = moment['frame']
        if frame != row['frame'] or not 0 <= frame < header['frames']:
            raise ValueError(f'Invalid public hatch frame {frame}')
        first = 0
        for bank, offsets in enumerate(header['animations']):
            if frame < first + len(offsets):
                break
            first += len(offsets)
        if bank not in clips:
            candidates = [Path('common', module, 'animations', f'ODD{bank}.bdt') for module in ('base', 'retail')]
            path = next((candidate for candidate in candidates if (root / candidate).is_file()), None)
            if path is None:
                raise FileNotFoundError(f'Original animation ODD{bank}.bdt is missing from {root}')
            data = (root / path).read_bytes()
            original_ballz.frames(data, offsets, header['balls'])
            clips[bank] = path, data
        path, data = clips[bank]
        local = frame - first
        start = offsets[local]
        end = offsets[local + 1] if local + 1 < len(offsets) else len(data)
        record = dict(bank=bank, local=local, offset=start, size=end-start, frameSha256=sha256(data[start:end]).hexdigest())
        if record != row['sourceRecord']:
            raise ValueError(f'Original {path} frame {local} differs at update {moment["update"]}: {record} vs {row["sourceRecord"]}')
        references.append(dict(update=moment['update'], frame=frame, header=header_path.as_posix(), clip=path.as_posix(), **record))
    return references


def verify_hatch_render(moments, observed, feature):
    assert moments and len(observed) == len(moments), 'missing hatch render observations'
    assert len({m['frame'] for m in moments}) >= 2, 'Hatched creature never advanced its visible animation'
    assert all(a['update'] < b['update'] for a, b in zip(moments, moments[1:])), 'repeated hatch update'
    for moment, row in zip(moments, observed):
        assert (row['update'], row['frame']) == (moment['update'], moment['frame']), ('replay pose label mismatch', moment, row)
        left, top, right, bottom = map(int, moment['rect'].split(','))
        stage_w, stage_h = moment['stage']
        x, y = max(0, left), max(0, top)
        width, height = min(right, stage_w) - x, min(bottom, stage_h) - y
        assert width > 0 and height > 0 and moment['crop'] == [x, y, width, height], ('incorrect clipped hatch crop', moment)
        assert row['hash'] == moment['hash'], ('public hatch pixels differed from indexed replay', moment, row)
        area = width * height
        assert all(0 <= row[k] <= area for k in (feature, 'texturePixels')), ('invalid visible pixel count', moment, row)
    assert len({m['hash'] for m in moments}) >= 2, 'Public hatch pixels stayed frozen across animation frames'
    visible = max(row[feature] for row in observed)
    textures = max(row['texturePixels'] for row in observed)
    assert visible and textures, ('missing visible authored pixels', feature, observed)
    return visible, textures


def pickup_wave_signature(path):
    """The rate and samples the playpen's mixer plays of a Wave file. The HMI sample loader (11c8:057e, decompiled.c
    109930 to 109948; web/oddballz/shelf-sound.js loadSample) starts at file offset 0x2c and takes the DWORD at 0x28
    less 0x2c bytes, held to the file size less 0x36: a file with one 44-byte header loses its last 44 samples."""
    with wave.open(str(path), 'rb') as clip:
        assert (clip.getsampwidth(), clip.getnchannels()) == (1, 1), path
        rate = clip.getframerate()
    data = Path(path).read_bytes()
    length = min((struct.unpack_from('<I', data, 0x28)[0] - 0x2c) & 0xffffffff, len(data) - 0x36)
    assert 0 < length <= len(data) - 0x2c, (path, length)
    return [rate, sha256(data[0x2c:0x2c + length]).hexdigest()]


def verify_pickup_waves(heard, voices, pull):
    assert len(heard) == 2 and heard[0] in voices and heard[1] == pull, ('egg voice then shelf pull', heard)


def walret_touch_points(look, primary):
    """Map a playpen pixel and a neighboring second finger into CSS viewport coordinates."""
    width, height = look['size']
    left, _, css_w, _ = look['rect']
    x, y = primary
    assert 0 <= x < width and 0 <= y < height, (primary, look['size'])
    cx, cy = playpen_client_point(look, x, y)
    offset = min(20, css_w / 4)
    other_x = cx + offset if cx < left + css_w / 2 else cx - offset
    return [dict(id=1, x=cx, y=cy), dict(id=2, x=other_x, y=cy)]


def verify_info_tap(before, events, after, book):
    assert before == after, ('playpen advanced during touchscreen.tap', before, after)
    assert events == [['pointerdown','touch',True,before],['pointerup','touch',True,before]], events
    assert book['open'] and book['ready'] and book['identityHidden'], book
    assert ' '.join(book['title'].split()) == 'Info on: All Oddballz', book
    assert book['breed'] == 'All Oddballz', book


def phone_toy_options(page, ball_middle):
    look = page.evaluate(LOOK)
    sx, sy = map(int, look['shelf'].split(','))
    primary, other = walret_touch_points(look, (sx + ball_middle[0], sy + ball_middle[1]))
    page.evaluate("""points=>{
      const c=document.querySelector('#oddballz-playpen');
      if(points.some(p=>document.elementFromPoint(p.x,p.y)!==c))throw Error('Shelf ball is outside the exposed canvas');
      window.shelfContacts=[];
      const record=e=>window.shelfContacts.push([e.type,e.isPrimary,e.pointerId,e.isTrusted,e.pointerType]);
      for(const type of ['pointerdown','pointerup','pointercancel'])c.addEventListener(type,record,{capture:true});
      window.stopShelfContacts=()=>{for(const type of ['pointerdown','pointerup','pointercancel'])c.removeEventListener(type,record,true);};
    }""", [primary, other])
    dialog = page.locator('#oddballz-toy-dialog')
    assert not dialog.is_visible()
    session = page.context.new_cdp_session(page)
    try:
        # Chromium's default CreateWebTouchEvents and Puppeteer's CdpTouchHandle.end
        # release a named contact with touchEnd([point]); touchEnd([]) releases all.
        start = time.time()
        second = dict(other, id=3)
        for i, (kind, contact) in enumerate([('touchStart', primary), ('touchStart', other), ('touchEnd', other),
                                             ('touchStart', second), ('touchEnd', second)]):
            session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=[contact], timestamp=start+i*.035))
        events = page.evaluate('()=>window.shelfContacts')
        assert [(e[0], e[1], e[3], e[4]) for e in events] == [
            (kind, first, True, 'touch') for kind, first in [('pointerdown', True), ('pointerdown', False),
            ('pointerup', False), ('pointerdown', False), ('pointerup', False)]], events
        assert events[1][2] == events[2][2] and events[3][2] == events[4][2], events
        assert page.evaluate(UPDATES) == look['updates']
        for _ in range(12):
            page.clock.run_for(30)
            if dialog.is_visible():
                break
        assert dialog.is_visible(), ('secondary double tap did not open Toy Options', page.evaluate(DATA), events)
    finally:
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        session.detach()
        page.evaluate('()=>window.stopShelfContacts()')
    dialog.locator('#toy-cancel').scroll_into_view_if_needed()
    cancel = dialog.locator('#toy-cancel').bounding_box()
    assert cancel
    page.touchscreen.tap(cancel['x']+cancel['width']/2, cancel['y']+cancel['height']/2)
    page.clock.run_for(400)
    dialog.wait_for(state='hidden', timeout=10000)

    def open_from_options():
        choose_menu_command(page, 'options', 112)
        dialog.wait_for(state='visible', timeout=10000)

    open_from_options()
    follow = dialog.locator('#toy-follow')
    assert follow.input_value() == '0', 'fresh Robo Pogo should follow the cursor'
    follow.select_option('2')
    dialog.locator('button[type=submit]').press('Enter')
    dialog.wait_for(state='hidden', timeout=10000)
    read_follow = """async()=>{
      const {openOddballzStorage}=await import('/oddballz/storage.js'),store=await openOddballzStorage();
      try{return (await store.readCreatureProfiles()).toyOptions.get(108)??null;}
      finally{store.close();}
    }"""
    deadline = time.monotonic() + 10
    while (saved := page.evaluate(read_follow)) != 2:
        if time.monotonic() >= deadline:
            raise AssertionError(('Robo Pogo follow mode did not commit', saved))
        time.sleep(.05)
    page.clock.resume()
    page.reload(); enter(page)
    page.wait_for_function(DRAWN, timeout=120000)
    paused(page)
    open_from_options()
    restored = follow.input_value()
    assert restored == '2', ('reopened Robo Pogo should follow Nobody', restored)
    dialog.locator('#toy-cancel').press('Enter')
    dialog.wait_for(state='hidden', timeout=10000)
    assert not menu_open(page), 'choosing Toy Options closes the Options menu'
    return {'saved':saved, 'restored':int(restored)}


def phone_empty_camera_notice(page, look, middle):
    sx, sy = map(int, look['shelf'].split(','))
    point = playpen_client_point(look, sx + middle[0], sy + middle[1])
    assert page.evaluate("""([x,y])=>document.elementFromPoint(x,y)===document.querySelector('#oddballz-playpen')""", point), point
    page.touchscreen.tap(*point)
    notice = page.locator('#odd-camera-notice')
    for _ in range(12):
        page.clock.run_for(30)
        if notice.is_visible():
            break
    assert notice.evaluate("d=>d.open && !d.matches(':modal')"), 'empty Incubator must open the in-game camera notice, as a window over the running game'
    assert notice.locator('#odd-camera-notice-text').inner_text() == "You can't photograph Oddballz until you remove one from the Incubator."
    assert not page.locator('#odd-photo-dialog').is_visible()
    ok = notice.get_by_role('button', name='OK', exact=True)
    point = ok.evaluate("""el=>{
      const d=el.closest('dialog').getBoundingClientRect(),r=el.getBoundingClientRect(),v=visualViewport;
      const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
      if(d.left<v.offsetLeft || d.top<v.offsetTop || d.right>v.offsetLeft+v.width || d.bottom>v.offsetTop+v.height ||
         !el.contains(document.elementFromPoint(x,y))) throw Error('Camera notice or OK outside the phone viewport');
      return [x,y];
    }""")
    page.touchscreen.tap(*point)
    page.clock.run_for(400)
    notice.wait_for(state='hidden', timeout=10000)
    one_update(page)


def phone_info_tap(browser, origin, middle, cursor_file, label, out=None, ball_middle=None, camera_middle=None):
    context = browser.new_context(**SIZES['phone'], locale='en-US', timezone_id='UTC')
    context.add_init_script(TIMER_SPEED)
    page = None
    try:
        page = context.new_page()
        cursor_url = origin + '/api/oddballz/bundle/' + cursor_file
        cursor_requests = []
        page.on('request', lambda request: cursor_requests.append(request.url) if request.url == cursor_url else None)
        control_key = 'menu.help.how_to_order'
        order_policy = 'disabled' if 'WebKit' in label else 'hidden'

        def restrict_order(route):
            config = route.fetch().json()
            config[order_policy] = [*config[order_policy], control_key]
            route.fulfill(json=config)

        page.route(origin + '/api/runtime-config', restrict_order)
        page.clock.install(time='2026-11-18T12:05:00Z')
        page.goto(origin + '/oddballz/'); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        order = page.locator('#oddballz-order')
        page.wait_for_function("key=>document.getElementById('oddballz-order').dataset.uiControl===key", arg=control_key)
        assert order.evaluate('el=>[el.hidden,el.disabled]') == [order_policy == 'hidden', True], order_policy
        page.keyboard.press('Alt+h')
        help_menu = page.locator('#oddballz-menubar')
        assert help_menu.evaluate("bar=>Boolean(bar.querySelector(':scope > [role=menu]')) && bar.contains(document.activeElement)"), order_policy
        page.keyboard.press('o')
        assert not page.locator('#oddballz-order-dialog').evaluate('dialog=>dialog.open'), order_policy
        page.keyboard.press('Escape')
        assert not menu_open(page), order_policy
        paused(page)
        one_update(page)
        look = page.evaluate(LOOK)
        assert not look['hidden'] and not look['note'] and look['states'] == '28,84', look
        assert look['egg'] is None and look['creature'] is None, look
        if camera_middle is not None:
            phone_empty_camera_notice(page, look, camera_middle)
            look = page.evaluate(LOOK)
            assert look['egg'] is None and look['creature'] is None, look
        sx, sy = map(int, look['shelf'].split(','))
        point = playpen_client_point(look, sx + middle[0], sy + middle[1])
        page.evaluate("""([x,y])=>{
          const c=document.querySelector('#oddballz-playpen');
          const name=e=>e?e.tagName+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().replace(/\\s+/g,'.'):''):'nothing';
          const open=document.querySelector('dialog[open]'),at=document.elementFromPoint(x,y);
          // A touch context: Chromium reports its touch points; Playwright's WebKit has touch events with maxTouchPoints 0
          // (seen in a hosted run), so either sign counts. The tap below must then arrive as pointer type "touch".
          if(!(navigator.maxTouchPoints || 'ontouchstart' in window) || open || at!==c)
            throw Error('The full-crate Info button must be exposed in a fresh touch playpen: touch points '+navigator.maxTouchPoints
              +', open dialog '+name(open)+', at ('+x+','+y+') '+name(at)+', its ancestors '+[...function*(e){for(e=e?.parentElement;e;e=e.parentElement)yield name(e);}(at)].join(' < ')
              +', view '+innerWidth+'x'+innerHeight+', canvas '+JSON.stringify(c?.getBoundingClientRect()));
          window.infoTapEvents=[];
          for(const type of ['pointerdown','pointerup'])c.addEventListener(type,e=>{
            window.infoTapEvents.push([type,e.pointerType,e.isTrusted,Number(c.dataset.updates)]);
          },{once:true,capture:true});
        }""", point)
        page.touchscreen.tap(*point)
        after = page.evaluate(UPDATES)
        events = page.evaluate('()=>window.infoTapEvents')
        dialog = page.locator('#egg-info-dialog')
        for _ in range(12):
            page.clock.run_for(30)
            if dialog.evaluate('d=>d.open'):
                break
        dialog.locator('#egg-info-fields').wait_for(state='visible', timeout=10000)
        book = dialog.evaluate("""d=>({open:d.open,ready:!d.querySelector('#egg-info-fields').hidden,
          identityHidden:d.querySelector('#egg-info-identity').hidden,title:d.querySelector('#egg-info-title').textContent,
          breed:d.querySelector('#egg-info-breed').textContent})""")
        verify_info_tap(look['updates'], events, after, book)
        cancel = dialog.locator('#egg-info-cancel').bounding_box()
        assert cancel, book
        page.touchscreen.tap(cancel['x']+cancel['width']/2, cancel['y']+cancel['height']/2)
        page.clock.run_for(400)  # Allow a browser's delayed HTML button click.
        dialog.wait_for(state='hidden', timeout=10000)
        one_update(page)
        assert not page.evaluate(DATA).get('egg')
        toy_options = phone_toy_options(page, ball_middle) if ball_middle is not None else None
        menus = phone_menu_geometry(page)
        assert page.evaluate("matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches"), label
        assert not cursor_requests, ('Touch-only playpen requested hand cursor images', cursor_requests)
        return {'browser':label,'title':book['title'],'closed':True,'menus':menus,'orderPolicy':order_policy,
                'cursorRequests':len(cursor_requests), 'secondaryTapToyOptions':True if toy_options else None,
                'roboPogoFollowReload':toy_options,'emptyCameraNotice':camera_middle is not None}
    except Exception as error:
        capture_failure(page, out, 'info-tap-'+label.split()[0].lower(), error)
        raise
    finally:
        context.close()


def phone_menu_geometry(page):
    """Inspect the real menus in portrait and with limited vertical space, without repainting a toy."""
    def tap_control(control, above_help=False):
        point = control.evaluate("""(el, aboveHelp) => {
          el.scrollIntoView({block:'nearest',behavior:'instant'});
          const rect = el.getBoundingClientRect();
          const x = Math.floor((rect.left + rect.right)/2), y = Math.floor((rect.top + rect.bottom)/2);
          const hit=document.elementFromPoint(x,y);
          return {x,y, viewport:[innerWidth,innerHeight], hit:hit?.id || hit?.tagName, exposed:rect.width > 0 && rect.height > 0 && x >= 0 && y >= 0 &&
            x < innerWidth && y < innerHeight && el.contains(hit),
            overlapsHelp:aboveHelp && document.elementsFromPoint(x,y).some(e=>e.matches('[data-help-viewer] .nd-window'))};
        }""", above_help)
        assert point['exposed'] and (not above_help or point['overlapsHelp']), (control, point)
        page.touchscreen.tap(point['x'], point['y'])
        page.clock.run_for(400)  # Deliver the native disclosure click on browsers with a touch delay.
        return point

    # The bar is the shared one: a tap on a heading opens its menu (again, if it is open); a tap outside closes it.
    def tap_heading(name):
        point = tap_control(menu_heading(page, name))
        assert menu_open(page), (name, point)

    def close_menu():
        # A press on the playpen with a menu open only dismisses the menu. The playpen fills the window under the bar,
        # so in a small window an open menu can lie over its middle: press a place of it that shows.
        point = page.evaluate("""()=>{
          const c=document.getElementById('oddballz-playpen'),box=document.getElementById('oddballz-stage'),r=box.getBoundingClientRect();
          for(let row=7;row>=0;row--)for(let column=7;column>=0;column--){
            const x=Math.floor(r.left+(column+.5)*r.width/8),y=Math.floor(r.top+(row+.5)*r.height/8);
            if(x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&[c,box].includes(document.elementFromPoint(x,y)))return {x,y};
          }
          return null;
        }""")
        assert point, ('an open menu leaves no place of the playpen to press', page_state(page))
        page.touchscreen.tap(point['x'], point['y'])
        page.clock.run_for(400)
        assert not menu_open(page), ('a press on the playpen did not dismiss the menu', point, page_state(page))

    results = []
    for width, height in [(390, 844), (320, 240)]:
        page.set_viewport_size({'width': width, 'height': height})
        result = {}
        # Each menu's last row: Restore... (Exit, after it, is the installed game's only), Restore Original Colors >
        # Locopop, About (MENU 1000 commands, and the port's Restore... 61605).
        for name, last in [('file', 61605), ('options', 116), ('help', 107)]:
            tap_heading(name)
            menu = page.locator('#oddballz-menubar > [role=menu]')
            if name == 'options':
                # Reveal the submenu's row using only the dropdown's own scroll area; it opens in place.
                menu.evaluate('list=>list.scrollTop=list.scrollHeight')
                tap_control(menu.locator(':scope > [aria-haspopup=menu]:not([data-port-command])'))
            reach = """(list, last) => {
            const bar = document.getElementById('oddballz-menubar').getBoundingClientRect();
            const button = list.querySelector(`[data-ui-command="${last}"]`);
            list.scrollTop = list.scrollHeight; button.scrollIntoView({block:'nearest'});
            const rect = button.getBoundingClientRect(), panel = list.getBoundingClientRect();
            return {open:list.isConnected, below:panel.top >= bar.bottom - 1, room:innerHeight - bar.bottom,
              inside:panel.left >= 0 && panel.right <= innerWidth + 1 && panel.bottom <= innerHeight + 1,
              reachable:rect.width > 0 && rect.height > 0 && rect.top >= panel.top - 1 && rect.bottom <= panel.bottom + 1 &&
                document.elementFromPoint((rect.left + rect.right)/2, (rect.top + rect.bottom)/2) === button,
              scroll:list.scrollTop};
            }"""
            state = menu.evaluate(reach, last)
            assert all(state[key] for key in ('open','below','inside','reachable')), (width,height,name,state)
            result[name] = state
            close_menu()
        tap_heading('options')
        assert page.locator('#oddballz-menubar [data-port-command="game-speed"]').count() == 0
        tap_control(menu_row(page, 111))
        slider = page.locator('#odd-general-speed')
        tap_control(slider)
        slider.press('Home')
        assert slider.get_attribute('aria-valuetext') == 'Pause'
        slider.press('ArrowRight')
        assert slider.get_attribute('aria-valuetext') == '0.5×'
        opacity = page.locator('#odd-general-opacity')
        assert opacity.input_value() == '100'
        tap_control(opacity)
        opacity.press('Home')
        assert opacity.get_attribute('aria-valuetext') == '0%'
        opacity.press('ArrowRight')
        assert page.evaluate("localStorage.getItem('oddballz.creature-opacity')") == '1'
        tap_control(page.locator('#odd-general-cancel'))
        assert page.evaluate("localStorage.getItem('oddballz.creature-opacity')") == '100'
        assert page.evaluate("localStorage.getItem('oddballz.game-speed')") == 'timer'
        tap_heading('help')
        tap_control(menu_row(page, 108))
        # The Help lies under the menus and under a window opened after it: the page's order of its windows.
        viewer = help_open(page, 'Oddballz Online Help')
        tap_heading('options')
        result['cleanupAboveHelp'] = tap_control(menu_row(page, 106), above_help=True)
        assert page.locator('#oddballz-cleanup-dialog').evaluate("d=>d.open && !d.matches(':modal')")
        tap_control(page.locator('#oddballz-cleanup-cancel'))
        assert page.evaluate(HELP_OPEN)
        tap_control(viewer.locator('.nd-caption .nd-close').first)  # the topic window's X: Help has no Close button
        page.wait_for_function(HELP_CLOSED, timeout=5000)
        results.append(result)
    return results


def verify_phone_funnel_handoff(released, prompted):
    if released != [1, True] or prompted != [1, False]:
        raise AssertionError(('primary finger ownership at funnel release and Name prompt', released, prompted))


# Read through a separate database connection after the stage saves.
# The transaction must have committed before its rows become visible here.
WALRET_STORED_PROFILE = """async()=>{
  const {openOddballzStorage}=await import('/oddballz/storage.js'),store=await openOddballzStorage();
  try{
    const {integers,learned,paint,eggNames}=await store.readCreatureProfiles(),b=learned.get('WA');
    const tricks=[];
    if(b){
      const rows=new DataView(b.events.buffer,b.events.byteOffset,b.events.byteLength);
      for(const event of [25,30,35])for(const offset of [2,8,14]){
        const at=event*20+offset;tricks.push([event,rows.getInt16(at,true),rows.getInt16(at+2,true)]);
      }
    }
    return {age:integers.get('1/6/20')??null,day:integers.get('1/6/55')??null,
      firstTime:integers.get('1/6/99')??null,name:eggNames?.get('1/6')??null,
      brain:b?[b.events.length,b.responses.length,b.groups.length]:null,paint:!!paint.get('WA'),tricks};
  }finally{store.close();}
}"""


def verify_phone_walret_second_hatch(stored, home, held, hatching, active, saved):
    for record, age, day in [(stored, 1, 18), (saved, 7, 19)]:
        if (record['age'], record['day'], record['firstTime'], record['name'], record['brain']) != (
                age, day, 0, None, [3960, 716, 600]):
            raise AssertionError(('phone Walret slot 1/6 profile', age, day, record))
    if (home['states'] != '28,84' or home['egg'] or home['creature']
            or (held['egg'], held['states']) != ('WA', '28,84') or held['creature']
            or (hatching['egg'], hatching['states']) != ('WA', '28,83')
            or active['egg'] != 'WA' or active['states'].startswith('28,') or not active['creature']
            or not active.get('visiblePoint')):
        raise AssertionError(('phone Walret second hatch', home, held, hatching, active))


def verify_phone_zott_return(stroke, held, remaining, home, after, fingers):
    assert stroke['egg'] == 'AN' and stroke['creature'] and stroke['states'] == '6,48', stroke
    assert held['egg'] == 'AN' and held['creature'] and held['states'].endswith(',35'), held
    assert remaining == [1, True] and fingers == 1, (remaining, fingers)
    for observed in (home, after):
        assert observed['states'] == '28,84' and not observed['egg'] and not observed['creature'], observed


def verify_phone_zott_name(slots, name):
    # Both eggs are on tray 1. The native profile uses zero-based slot numbers.
    expected = {'1/3': [name, 0, 19], '1/6': [None, 0, 18]}
    assert slots == expected, ('Zott first return and Walret previous visit', slots, expected)


def phone_zott_return(page, dispatch, look, middle):
    # The page was paused at its first drawing (update 0). As a player's would, the finger comes once the playpen
    # runs: two updates, then the shelf's place is read again (every other pickup of this check follows an update).
    one_update(page); one_update(page)
    look = page.evaluate(LOOK)
    assert look['states'] == '28,84' and not look['egg'] and not look['creature'], ('reopened playpen before Zott', page_state(page))
    sx, sy = map(int, look['shelf'].split(','))
    def contacts(x, y):
        return walret_touch_points(look, (x, y))
    slot = contacts(sx + middle[0], sy + middle[1])[:1]
    dispatch('touchStart', slot)
    arrived = touch_arrived(page, look, slot[0])
    one_update(page)
    assert page.evaluate(DATA).get('egg') == 'AN', ('the original Zott slot must supply the held egg',
        dict(arrived=arrived, slot=slot, middle=middle, look=[look[key] for key in ('updates', 'shelf', 'size', 'rect', 'pointer')], **page_state(page)))
    dx, dy = CARRY['phone']
    end = (SLOT7[0] + 20*dx, SLOT7[1] + 20*dy)
    for part in range(1, 21):
        x = sx + middle[0] + (end[0]-middle[0])*part/20
        y = sy + middle[1] + (end[1]-middle[1])*part/20
        moved = contacts(round(x), round(y))[:1]
        dispatch('touchMove', moved)
        arrived = touch_arrived(page, look, moved[0])
        one_update(page)
    assert arrived, ('the last move of the Zott carry did not reach the page', moved, page_state(page))
    one_update(page)
    dispatch('touchEnd', [])
    for _ in range(500):
        one_update(page)
        point = page.evaluate(VISIBLE_CAT_POINT, -1)
        if point:
            break
    else:
        raise AssertionError(('Zott did not visibly hatch', page_state(page)))
    pair = contacts(*point)
    dispatch('touchStart', pair[:1])
    for tick in range(120):
        one_update(page)
        stroke = page.evaluate(DATA)
        if stroke['states'] == '6,48':
            break
        point = page.evaluate(VISIBLE_CAT_POINT, (-1, 1, 0, 2)[tick % 4])
        if point:
            pair = contacts(*point)
            dispatch('touchMove', pair[:1])
    else:
        raise AssertionError(('one continuous finger did not reach active Zott petting', stroke))
    point = page.evaluate(VISIBLE_CAT_POINT, -1)
    assert point, (stroke, page_state(page))
    pair = contacts(*point)
    dispatch('touchMove', pair[:1])
    touch_arrived(page, look, pair[0])
    dispatch('touchStart', pair[1:])
    one_update(page)
    one_update(page)
    held = page.evaluate(DATA)
    assert held['states'].endswith(',35'), ('two fingers did not lift Zott', page_state(page))
    primary = contacts(sx + 40, max(0, sy - 80))[0]
    dispatch('touchMove', [primary, pair[1]])
    touch_arrived(page, look, primary)
    one_update(page)
    one_update(page)
    dispatch('touchEnd', [pair[1]])
    remaining = page.evaluate('()=>window.funnelContacts()')
    for _ in range(300):
        one_update(page)
        home = page.evaluate(DATA)
        if home['states'] == '28,84' and not home['egg'] and not home['creature']:
            break
    else:
        raise AssertionError(('Zott did not return under the remaining finger', page_state(page)))
    page.clock.run_for(64)
    naming = page.locator('#egg-name-dialog')
    naming.wait_for(state='visible', timeout=10000)
    verify_phone_funnel_handoff(remaining, page.evaluate('()=>window.funnelContacts()'))
    # Use keyboard OK so the primary finger remains down throughout naming.
    name = 'Phone Zott'
    field = naming.locator('#egg-name-input')
    assert field.input_value() == ''
    field.fill(name)
    field.press('Enter')
    naming.wait_for(state='hidden', timeout=10000)
    slots = page.evaluate("""async()=>{
      const {openOddballzStorage}=await import('/oddballz/storage.js'),store=await openOddballzStorage();
      try {
        const {eggNames,integers}=await store.readCreatureProfiles();
        return Object.fromEntries(['1/3','1/6'].map(slot=>[slot,[eggNames?.get(slot)??null,
          integers.get(slot+'/99')??null,integers.get(slot+'/55')??null]]));
      } finally {store.close();}
    }""")
    verify_phone_zott_name(slots, name)
    # Sweep that same primary over the returned slot before lifting it.
    dispatch('touchMove', slot)
    one_update(page)
    one_update(page)
    after = page.evaluate(DATA)
    verify_phone_zott_return(stroke, held, remaining, home, after, page.evaluate('()=>window.funnelContacts()[0]'))
    dispatch('touchEnd', [])
    return dict(stroke=stroke['states'], carried=held['states'], fingersAfterRelease=remaining[0],
                returned=after['states'], savedSlots=slots)


def phone_long_hold_lift(page, dispatch, look):
    """One finger held still on the hatched creature becomes the right button and lifts it (app.js
    ODDBALLZ_TOUCH_HOLD_MS, 500 ms of the page's clock; an update is 30 ms here). The finger then carries it a little
    way from the Shelf and lets it go on the floor. No second contact is sent."""
    states = []
    for band in (-1, 1, 0, 2, -1):
        point = page.evaluate(VISIBLE_CAT_POINT, band)
        if not point:
            one_update(page)
            continue
        contact = walret_touch_points(look, tuple(point))[:1]
        dispatch('touchStart', contact)
        touch_arrived(page, look, contact[0])
        for ticks in range(1, 31):
            one_update(page)
            states.append(page.evaluate(DATA)['states'])
            if states[-1].endswith(',35'):
                break
        if states[-1].endswith(',35'):
            break
        # The creature walked out from under the still finger before the hold time: try where it is now.
        dispatch('touchEnd', [])
        one_update(page); one_update(page)
    else:
        raise AssertionError(('a long hold with one finger did not lift Walret', states, page_state(page)))
    # A press alone must not lift: the hold time is about seventeen 30 ms updates.
    assert ticks >= 12, ('one finger lifted Walret before the hold time', ticks, states)
    assert page.evaluate('()=>window.funnelContacts()')[0] == 1, 'the lift used a single contact'
    x, y = point
    carried = (max(0, x - 24), y)
    moved = walret_touch_points(look, carried)[:1]
    dispatch('touchMove', moved)
    arrived = touch_arrived(page, look, moved[0])
    one_update(page); one_update(page)
    held = page.evaluate(DATA)
    assert arrived and held['states'].endswith(',35'), ('the lifted Walret did not stay with the moving finger', carried, held)
    dispatch('touchEnd', [])
    for _ in range(300):
        one_update(page)
        loose = page.evaluate(DATA)
        if not loose['states'].endswith((',35', ',36')) and page.evaluate(VISIBLE_CAT_POINT, -1):
            break
    else:
        raise AssertionError(('Walret was not let go when the single finger lifted', page_state(page)))
    assert loose['egg'] == 'WA' and loose['creature'], loose
    return dict(updatesHeld=ticks, liftedState=held['states'], releasedState=loose['states'])


def phone_walret_return(browser, origin, out, zott_middle):
    """Hatch Walret using one finger and return it to the funnel using two real touch contacts."""
    context = browser.new_context(**SIZES['phone'], timezone_id='UTC')
    context.add_init_script(TIMER_SPEED)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        page.clock.install(time='2026-11-18T12:05:00Z')
        page.goto(origin + '/oddballz/'); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        first = page.evaluate(LOOK)
        shown(first, 'phone before hatching Walret')
        page.evaluate("""()=>{const canvas=document.querySelector('#oddballz-playpen');
          window.profileBackground=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;}""")
        hands(page, 'phone', [], [], None)
        session = context.new_cdp_session(page)
        contacts_script = """()=>{
          const c=document.querySelector('#oddballz-playpen');
          let primary=null, fingers=0;
          c.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch'&&e.isPrimary)primary=e.pointerId;});
          for(const kind of ['touchstart','touchend','touchcancel'])
            document.addEventListener(kind,e=>{if(e.isTrusted)fingers=e.touches.length;},{capture:true,passive:true});
          window.funnelContacts=()=>[fingers,primary!==null&&c.hasPointerCapture(primary)];
        }"""
        page.evaluate(contacts_script)

        def dispatch(kind, points):
            session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))

        long_hold = phone_long_hold_lift(page, dispatch, first)
        for band in (-1, 1, 0, 2, -1):
            point = page.evaluate(VISIBLE_CAT_POINT, band)
            if point:
                contacts = walret_touch_points(first, point)
                dispatch('touchStart', contacts[:1])
                one_update(page)
                dispatch('touchStart', contacts[1:])
                one_update(page)
                one_update(page)
                if page.evaluate(DATA)['states'].endswith(',35'):
                    break
                dispatch('touchEnd', [])
            one_update(page)
        else:
            raise AssertionError(('two-finger grab missed Walret', page_state(page)))
        sx, sy = map(int, page.evaluate(DATA)['shelf'].split(','))
        target = (sx + 40, max(0, sy - 80))
        primary, _ = walret_touch_points(first, target)
        dispatch('touchMove', [primary, contacts[1]])
        touch_arrived(page, first, primary)  # the place is checked below, after the updates
        one_update(page)
        one_update(page)
        held = page.evaluate(DATA)
        assert held['states'].endswith(',35') and held['egg'] == 'WA', held
        actual = tuple(map(int, held['pointer'].split(',')))
        assert all(abs(a - b) <= 1 for a, b in zip(actual, target)), (actual, target)
        # Lift only the secondary contact. On an actual phone this releases
        # the right hand while the first finger is still on the stage.
        dispatch('touchEnd', [contacts[1]])
        released = page.evaluate('()=>window.funnelContacts()')
        for _ in range(300):
            data = page.evaluate(DATA)
            if data['states'] == '28,84' and not data['egg'] and not data['creature']:
                break
            one_update(page)
        else:
            raise AssertionError(('Walret stayed out after releasing over the funnel', page_state(page)))
        naming = page.locator('#egg-name-dialog')
        naming.wait_for(state='visible', timeout=10000)
        verify_phone_funnel_handoff(released, page.evaluate('()=>window.funnelContacts()'))
        if out:
            page.screenshot(path=str(out / 'phone-walret-first-return.png'))
        dispatch('touchEnd', [])
        cancel = naming.locator('#egg-name-cancel').bounding_box()
        assert cancel, 'the Name dialog must expose Cancel on the phone'
        page.touchscreen.tap(cancel['x'] + cancel['width']/2, cancel['y'] + cancel['height']/2)
        naming.wait_for(state='hidden', timeout=10000)
        one_update(page)
        x, y = playpen_client_point(first, sx + SLOT7[0], sy + SLOT7[1])
        dispatch('touchStart', [dict(id=3, x=x, y=y)])
        try:
            for _ in range(12):
                one_update(page)
                recalled = page.evaluate(DATA)
                if recalled['egg'] == 'WA' and recalled['states'] == '28,84' and not recalled['creature']:
                    break
            else:
                raise AssertionError(('fresh touch missed the returned egg', page_state(page)))
        finally:
            dispatch('touchEnd', [])
        page.clock.resume()
        page.clock.set_system_time('2026-11-19T12:05:00Z')
        # A day later the backup reminder is due (its countdown carries on while the game is closed) and would open
        # over the playpen a minute into this start: its Options row is off for the rest of this step.
        page.evaluate("()=>localStorage.setItem('oddballz.backup-reminders','false')")
        page.reload(); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        home = page.evaluate(LOOK)
        shown(home, 'reopened phone before second hatch')
        page.evaluate("""()=>{const c=document.querySelector('#oddballz-playpen');
          window.profileBackground=c.getContext('2d').getImageData(0,0,c.width,c.height).data;}""")
        stored = page.evaluate(WALRET_STORED_PROFILE)
        page.evaluate(contacts_script)
        zott = phone_zott_return(page, dispatch, home, zott_middle)
        # The shelf's place as it is now, not as it was at the reopened page's first drawing.
        now = page.evaluate(LOOK)
        sx, sy = map(int, now['shelf'].split(','))
        start = (sx + SLOT7[0], sy + SLOT7[1])
        dx, dy = CARRY['phone']
        def finger(kind, x, y):
            cx, cy = playpen_client_point(now, x, y)
            send_touch(session, kind, cx, cy)
            return touch_arrived(page, now, dict(x=cx, y=cy))
        finger('touchStart', *start)
        try:
            one_update(page)
            second_held = page.evaluate(DATA)
            assert second_held.get('egg') == 'WA', ('the second pickup missed the returned Walret egg', start, page_state(page))
            for distance in range(1, 21):
                arrived = finger('touchMove', start[0]+dx*distance, start[1]+dy*distance)
                one_update(page)
            assert arrived, ('the second carry did not reach the page', page_state(page))
        finally:
            send_touch(session, 'touchEnd', *playpen_client_point(now, start[0]+20*dx, start[1]+20*dy))
        hatching = None
        for _ in range(800):
            one_update(page)
            active = page.evaluate(DATA)
            if active['states'] == '28,83' and hatching is None:
                hatching = active
            if hatching and active['egg'] == 'WA' and active['creature'] and not active['states'].startswith('28,'):
                active['visiblePoint'] = page.evaluate(VISIBLE_CAT_POINT, -1)
                if active['visiblePoint']:
                    break
        else:
            raise AssertionError(('touch-recalled Walret did not emerge', hatching, page_state(page)))
        if out:
            page.screenshot(path=str(out / 'phone-walret-second-hatch.png'))
        # Leaving the playpen checkpoints the live age. Read the committed
        # slot from the chooser on the same origin without loading a third room.
        # For a failure only: what the leaving page did with Walret's slot row. localStorage is written at once and
        # is read from the chooser on the same origin.
        page.evaluate("""()=>{
          const log=entry=>{try{const rows=JSON.parse(localStorage.getItem('oddballzLeaveLog')||'[]');rows.push(entry);
            localStorage.setItem('oddballzLeaveLog',JSON.stringify(rows));}catch{}};
          localStorage.removeItem('oddballzLeaveLog');
          const age=row=>row?.values?.find?.(pair=>pair[0]===20)?.[1]??null;
          const put=IDBObjectStore.prototype.put,get=IDBObjectStore.prototype.get;
          IDBObjectStore.prototype.put=function(row,...rest){
            if(row?.id==='slider/1/6')log(['put',age(row),document.visibilityState]);
            return put.call(this,row,...rest);
          };
          IDBObjectStore.prototype.get=function(key,...rest){
            const request=get.call(this,key,...rest);
            if(key==='slider/1/6'){log(['get']);request.addEventListener('success',()=>log(['got',age(request.result)]));
              this.transaction.addEventListener('complete',()=>log(['complete']));this.transaction.addEventListener('abort',()=>log(['abort']));}
            return request;
          };
          addEventListener('pagehide',event=>log(['pagehide',event.persisted]),true);
          document.addEventListener('visibilitychange',()=>log(['visibility',document.visibilityState]),true);
        }""")
        page.clock.resume()
        page.goto(origin + '/games/', wait_until='domcontentloaded')
        deadline = time.monotonic() + 10
        while True:
            saved = page.evaluate(WALRET_STORED_PROFILE)
            if (saved['age'], saved['day']) == (7, 19):
                break
            if time.monotonic() >= deadline:
                raise AssertionError(('phone second visit did not commit Walret age', stored, saved,
                    dict(leaving=page.evaluate("()=>JSON.parse(localStorage.getItem('oddballzLeaveLog')||'[]')"), active=active, hatching=hatching)))
            time.sleep(.05)
        verify_phone_walret_second_hatch(stored, home, second_held, hatching, active, saved)
        assert not errors, errors
        return dict(egg='WA', longHold=long_hold, heldState=held['states'], dropPoint=actual, firstReturnPrompt=True, recalledEgg=recalled['egg'], zott=zott,
                    secondVisit=dict(slot='1/6', savedAge=stored['age'], returnedAge=saved['age'],
                                     day=saved['day'], creature=active['creature'], state=active['states'],
                                     visiblePoint=active['visiblePoint']))
    except Exception as error:
        capture_failure(page, out, 'phone-walret-return', error)
        raise
    finally:
        context.close()


def return_visible_creature(page, move, tick, funnel_point, code):
    for band in (-1, 1, 0, 2, -1):
        point = page.evaluate(VISIBLE_CAT_POINT, band)
        if point:
            move(*point)
            tick()
            page.mouse.down(button='right')
            tick()
            held = page.evaluate(DATA)
            if held['egg'] == code and held['states'].endswith(',35'):
                break
            page.mouse.up(button='right')
        tick()
    else:
        raise AssertionError(('could not pick up visible ' + code, page.evaluate(DATA)))
    move(*funnel_point)
    tick()
    page.mouse.up(button='right')
    for _ in range(300):
        home = page.evaluate(DATA)
        if home['states'] == '28,84' and not home['creature'] and not home['egg']:
            assert page.title() == 'Oddballz Playpen'
            # Nothing is left in the playpen: no creature drawn and no egg out.
            assert not home.get('creatures') and not home.get('out'), (code + ' went home but something is still out', home)
            return {'held': held['states'], 'returned': home['states']}
        tick()
    raise AssertionError((code + ' did not return through the funnel', page.evaluate(DATA)))


def recall_stock_egg(page, move, tick, slot, funnel_point, code, breed, name, before_recall=None):
    """Return a visible creature, name it on its first return, and recall its egg."""
    def observe(predicate, description, limit):
        for _ in range(limit):
            data = page.evaluate(DATA)
            if predicate(data):
                return data
            tick()
        raise AssertionError((description, page.evaluate(DATA)))

    assert page.title() == f'"{breed}" Breed Oddballz'
    return_visible_creature(page, move, tick, funnel_point, code)
    naming = page.locator('#egg-name-dialog')
    naming.wait_for(state='visible', timeout=10000)
    field = naming.locator('#egg-name-input')
    assert field.input_value() == ''
    field.fill(name)
    field.press('Enter')
    naming.wait_for(state='hidden', timeout=10000)
    if before_recall:
        before_recall()

    move(*slot)
    tick()
    page.mouse.down()
    observe(lambda d: d['egg'] == code and d['states'] == '28,84', 'named ' + code + ' egg pickup', 12)
    assert page.title() == f'"{name}" the {breed}'
    move(500, 360)
    tick()
    tick()
    page.mouse.up()
    if code == 'HK':
        observe(lambda d: d['states'] == '28,83', 'recalled Honker starts to hatch', 500)
    seen = observe(lambda d: d['egg'] == code and bool(d['creature']) and not d['states'].startswith('28,'),
                   'recalled ' + code + ' emerges', 500)
    # The egg taken out a second time gives one creature: one drawn, one egg out.
    assert len(seen['creatures'].split()) == 1 and len(seen['out'].split()) == 1, ('one ' + code + ' after its second hatch', seen)
    # A second successful grab requires a pickable ball on the visible model.
    return_visible_creature(page, move, tick, funnel_point, code)
    assert not naming.is_visible(), code + ' prompted for a first-return name twice'
    return {'namedOnFirstReturn': True, 'recalledCreatureBounds': seen['creature'], 'funnelReturns': 2}


SLOT_ONE_PROFILES = """async()=>{
 const {openOddballzStorage}=await import('/oddballz/storage.js'),store=await openOddballzStorage();
 try{
  const {integers,learned,paint,eggNames}=await store.readCreatureProfiles();
  async function digest(bytes){
   const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   return Array.from(sum,x=>x.toString(16).padStart(2,'0')).join('');
  }
  async function slot(code,tray){
   const key=tray+'/0',brain=learned.get(code);
   return {name:eggNames?.get(key)??null,age:integers.get(key+'/20')??null,firstTime:integers.get(key+'/99')??null,
    integers:Array.from(integers).filter(([id])=>id.startsWith(key+'/')).sort(),
    paint:paint.has(code)?await digest(new TextEncoder().encode(paint.get(code))):null,
    brain:brain?await Promise.all([brain.events,brain.responses,brain.groups].map(digest)):null};
  }
  return {HK:await slot('HK',1),GZ:await slot('GZ',2)};
 }finally{store.close();}
}"""


def verify_photo_download(data, stored_sha256, decoded, viewed):
    assert data.startswith((b'\xff\x0a', b'\0\0\0\x0cJXL \r\n\x87\n')), 'Saved Photos must download JPEG XL'
    digest = sha256(data).hexdigest()
    assert digest == stored_sha256, 'download differs from the JPEG XL in browser storage'
    assert decoded == viewed, ('downloaded JPEG XL differs from gallery viewer', decoded, viewed)
    return digest


def sound_options(page):
    """Options > Sound Options... follows General Options, as in Petz 5, and opens Petz 5's panel with the levels
    Oddballz's sounds have. A change is kept at once under Oddballz's own name; the levels are put back afterwards."""
    menu_heading(page, 'options').press('Enter')
    menu_row(page, 61603).wait_for(state='visible', timeout=10000)
    rows = page.locator('#oddballz-menubar [role=menu] [data-ui-command]').evaluate_all('list=>list.slice(0,3).map(row=>row.dataset.uiCommand)')
    assert rows == ['111', '61603', '112'], (rows, page_state(page))
    assert menu_row(page, 61603).text_content() == 'Sound Options...'
    menu_row(page, 61603).press('Enter')
    panel = page.locator('[data-browser-options="sound"]')
    panel.wait_for(state='visible', timeout=10000)
    controls = panel.locator('input').evaluate_all("list=>list.map(i=>[i.type,i.getAttribute('aria-label')])")
    assert page.locator('#odd-general-sound, #odd-general-sound-row').count() == 0  # Play Sound Effects is no box of the port
    assert controls == [['range', 'Master Volume'], ['range', 'Oddballz Volume'], ['range', 'Toys And Effects Volume'], ['range', 'Music Volume'],
                        ['checkbox', 'Mute'], ['checkbox', 'Mute When The Game Is In The Background'],
                        ['checkbox', 'Mute Intro'], ['checkbox', 'Mute Oddballz In Their Eggs']], (controls, page_state(page))
    # Oddballz's own boxes: Mute Intro is on by default, and Mute Oddballz in their eggs is off by default.
    assert panel.get_by_label('Mute Intro').is_checked(), page_state(page)
    assert not panel.get_by_label('Mute Oddballz In Their Eggs').is_checked(), page_state(page)
    kept = "()=>JSON.parse(localStorage.getItem('oddballz.sound-output'))"
    for value in ('40', '100'):
        panel.get_by_label('Music Volume').fill(value)
        deadline = time.monotonic() + 10
        while (saved := page.evaluate(kept)) != {'version': 2, 'volume': 100, 'muted': False, 'petsVolume': 100, 'effectsVolume': 100, 'musicVolume': int(value)}:
            assert time.monotonic() < deadline, ('the sound level was not kept', value, saved, panel.locator('[role=alert]').all_inner_texts())
            time.sleep(.05)
    panel.get_by_role('button', name='Close window', exact=True).click()  # the caption's X: Sound Options has no Close button
    panel.wait_for(state='detached', timeout=10000)
    assert not menu_open(page)


def dynaroo_album_photo(page, folder, out):
    stage = page.evaluate(LOOK)
    assert stage['egg'] == 'DI' and stage['creature'], ('Dynaroo is not out for its photo', page_state(page))
    sx, sy = map(int, stage['shelf'].split(','))
    dx, dy = shelf_frame_middle(folder, 'Shlf_Button4A')
    page.mouse.move(*playpen_client_point(stage, sx + dx, sy + dy))
    one_update(page)
    page.mouse.down(); one_update(page)
    page.mouse.up(); one_update(page)
    dialog = page.locator('#odd-photo-dialog')
    dialog.wait_for(state='visible', timeout=10000)
    canvas = dialog.locator('#odd-photo-preview')
    # The dialog is a classic window (classic-dialogs.js): it does not scroll, it is made smaller to fit the page
    # (browser-classic-dialog-layout.js), so the whole window and its Reshoot button are inside the page. The
    # photograph takes no gameplay drag; those belong to the stage canvas.
    fit = canvas.evaluate("""photo=>{
      const inside=node=>{const r=node.getBoundingClientRect();
        return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;};
      return [getComputedStyle(photo).touchAction, inside(photo.closest('dialog')), inside(photo),
        inside(document.getElementById('odd-photo-reshoot')),
        getComputedStyle(document.getElementById('oddballz-playpen')).touchAction];
    }""")
    assert fit == ['auto', True, True, True, 'none'], ('photo dialog inside the page', fit)
    def preview(surface=canvas):
        return surface.evaluate("""async c=>{
          const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',pixels));
          return {size:[c.width,c.height],rgbaSha256:Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')};
        }""")
    first = preview()
    # Every photo is kept as it is taken, as in Petz 5: the dialog has no Save, Cancel, Help or Auto Save Photos,
    # General Options has no Auto Save Photos row. The window is Petz 5's Petz Photo window: its
    # four buttons under Oddballz's names (the next and all-together ones and Postcards disabled, Postcards with its
    # reason), and Petz 5's boxes in its two rows, Background and Toyz above Transparent and Name tags, as kept at
    # first (the original photo: toys, the plain colour, nothing clear, no name tag), and Gallery.
    removed = page.locator('#odd-photo-save, #odd-photo-cancel, #odd-photo-help, #odd-photo-auto, #odd-general-photo').evaluate_all('list=>list.map(node=>node.id)')
    assert removed == [], ('controls the Photo dialog and General Options no longer have', removed)
    # The pictures both games share (the camera picture and the postcards) are items of a bundle built with the Petz 5
    # tree beside it (main); the window reads them when it first opens. With them Postcards can be used; without them
    # it stays disabled and says why.
    shared = page.evaluate("fetch('/api/oddballz/bundle/manifest.json').then(r=>r.json()).then(m=>'photo/camera' in m.files)")
    postcards = dialog.locator('#odd-photo-postcards')
    if shared:
        for _ in range(200):
            if postcards.is_enabled():
                break
            time.sleep(0.05)
    buttons = dialog.get_by_role('button').evaluate_all("list=>list.filter(b=>b.offsetParent&&!b.classList.contains('nd-close')).map(b=>[b.textContent,b.disabled,b.title])")
    assert buttons == [['Take Another Photo', False, ''], ['Take Next Oddballz Photo', True, ''], ['Take All Oddballz Photo', True, ''],
                       ['Postcards', False, ''] if shared else ['Postcards', True, 'Postcards are not available in this copy of Oddballz.'],
                       ['Gallery', False, '']], ('Photo dialog buttons', shared, buttons)
    gallery = dialog.locator('[data-photo-control="gallery"]')
    boxes = dialog.evaluate("""d=>['background','toys','transparent','nameTags'].map(name=>{const label=d.querySelector(`[data-photo-control="${name}"]`),
      box=label.querySelector('input'),r=label.getBoundingClientRect();return [label.textContent,box.checked,box.disabled,Math.round(r.left),Math.round(r.top),r.width>0&&r.height>0];})""")
    assert [row[:3] for row in boxes] == [['Background', False, False], ['Toyz', True, False], ['Transparent', False, False], ['Name Tags', False, False]], boxes
    assert all(row[5] for row in boxes) and gallery.is_visible(), boxes
    assert boxes[0][3] == boxes[2][3] < boxes[1][3] == boxes[3][3] and boxes[0][4] == boxes[1][4] < boxes[2][4] == boxes[3][4], ('two rows of two boxes', boxes)
    # Every control stands at its place in the layout Petz 5's window has (shared/browser-photo-options.js), in the
    # dialog units of the window's font.
    misplaced = dialog.evaluate("""async d=>{
      const [{BROWSER_PHOTO_DIALOG},{classicDialogUnits}]=await Promise.all([import('/shared/browser-photo-options.js'),import('/shared/browser-classic-dialog-layout.js')]);
      const u=classicDialogUnits(document,{face:'MS Sans Serif',size:8}),own={take:'#odd-photo-reshoot',next:'#odd-photo-next',all:'#odd-photo-all',
        postcards:'#odd-photo-postcards',note:'#odd-photo-message',photo:'#odd-photo-preview',camera:'#odd-photo-camera'};
      return Object.entries(BROWSER_PHOTO_DIALOG.places).filter(([name,[x,y,width,height]])=>{
        const s=d.querySelector(own[name]??`[data-photo-control="${name}"]`)?.style;
        return !s||s.left!==u.x(x)+'px'||s.top!==u.y(y)+'px'||s.width!==u.x(width)+'px'||s.height!==u.y(height)+'px';}).map(([name])=>name);
    }""")
    # (In a window narrower than the dialog it is the phone's one column instead, checked below from a wide window.)
    desktop = page.evaluate("()=>getComputedStyle(document.getElementById('odd-photo-camera')).display!=='none'")
    assert misplaced == [] or not desktop, ('Photo dialog controls away from the shared layout', misplaced)
    # The frame at the left has the camera picture Petz 5's window has (42 by 42, its program's bitmap 234), or, in a
    # bundle without the shared pictures, Oddballz's own camera cut from the Shelf's picture: something is drawn in it.
    camera = dialog.locator('#odd-photo-camera').evaluate("c=>[c.width,c.height,new Set(c.getContext('2d').getImageData(0,0,c.width,c.height).data).size>2]")
    assert 0 < camera[0] < 100 and 0 < camera[1] < 100 and camera[2], ('the camera picture', camera)
    assert not shared or camera[:2] == [42, 42], ('the shared camera picture', camera)
    if shared:
        # Postcards: a photo of at most 432 by 306 opens the Postcards window over this one (Petz 5's dialog 225 layout,
        # the postcard pixel for pixel); a larger one gives Petz 5's message. Nothing is saved here, so the album's
        # names below stay as they are; keeping a postcard is covered by tests/oddballz/oddballz-postcards.test.mjs.
        postcards.click()
        card = page.locator('#odd-postcard-dialog')
        if first['size'][0] <= 432 and first['size'][1] <= 306:
            card.wait_for(state='visible', timeout=10000)
            look = card.evaluate("""async d=>{
              const [{BROWSER_POSTCARD_DIALOG},{classicDialogUnits}]=await Promise.all([import('/shared/browser-postcards.js'),import('/shared/browser-classic-dialog-layout.js')]);
              const u=classicDialogUnits(document,{face:'MS Sans Serif',size:8}),id=name=>'#odd-postcard-'+name.replace(/choice(\\d)/,'choice-$1');
              const misplaced=Object.entries(BROWSER_POSTCARD_DIALOG.places).filter(([name,[x,y,width,height]])=>{const s=d.querySelector(id(name))?.style;
                return !s||s.left!==u.x(x)+'px'||s.top!==u.y(y)+'px'||s.width!==u.x(width)+'px'||s.height!==u.y(height)+'px';}).map(([name])=>name);
              const c=d.querySelector('#odd-postcard-card'),r=c.getBoundingClientRect(),w=d.getBoundingClientRect(),scale=w.width/d.offsetWidth;
              const colours=canvas=>new Set(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data).size;
              return {misplaced,card:[c.width,c.height,Math.round(r.width/scale),Math.round(r.height/scale)],inside:r.right<=w.right+1&&r.bottom<=w.bottom+1,
                choices:[0,1,2].map(n=>{const canvas=d.querySelector('#odd-postcard-choice-'+n+' canvas');return [canvas.width,canvas.height,colours(canvas)>2];}),
                picture:[d.querySelector('#odd-postcard-picture').width,d.querySelector('#odd-postcard-picture').height],
                buttons:[...d.querySelectorAll('button:not(.nd-close)')].filter(b=>b.textContent.trim()).map(b=>b.textContent.trim())};
            }""")
            assert look['misplaced'] == [] and look['card'] == [432, 306, 432, 306] and look['inside'], ('Postcards window layout', look)
            assert look['choices'] == [[432, 306, True]] * 3 and look['picture'] == [42, 42], ('Postcards pictures', look)
            assert look['buttons'] == ['<', '>', 'Browse For Picture', 'Save', 'Cancel', 'Up', 'Right', 'Left', 'Down'], look['buttons']
            pixels = "c=>Array.from(new Uint8Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)).reduce((sum,v,i)=>(sum+v*(i%251+1))%1000000007,0)"
            plain = card.locator('#odd-postcard-card').evaluate(pixels)
            card.locator('#odd-postcard-choice-0').click()
            chosen = card.locator('#odd-postcard-card').evaluate(pixels)
            card.locator('#odd-postcard-right').click()
            moved = card.locator('#odd-postcard-card').evaluate(pixels)
            assert len({plain, chosen, moved}) == 3, ('a postcard choice and a move must each change the postcard', plain, chosen, moved)
            assert not dialog.is_visible(), 'the Photo dialog is hidden while the Postcards window is open, as in Petz 5'
            card.locator('#odd-postcard-cancel').click()
            card.wait_for(state='hidden', timeout=10000)
            dialog.wait_for(state='visible', timeout=10000)
            assert preview() == first, 'the Photo dialog came back with another photo'
        else:
            notice = page.get_by_role('alertdialog', name='Oddballz Photo')
            notice.wait_for(state='visible', timeout=10000)
            assert notice.locator('#odd-camera-notice-text').inner_text() == 'Postcards are limited to 432 by 306 pixels or less'
            notice.locator('#odd-camera-notice-ok').click()
            assert not card.is_visible()
        dialog.locator('#odd-photo-reshoot').focus()
    line = dialog.locator('#odd-photo-message')
    def kept():
        for _ in range(200):
            if (line.text_content() or '').startswith('This photo is in your Picture Gallery.'):
                return
            time.sleep(0.05)
        raise AssertionError(('the photo was not kept', line.text_content(), page_state(page)))
    kept()  # the first photo is oddz0
    frame = page.evaluate(DATA)['frame']
    for _ in range(30):
        one_update(page)
        if page.evaluate(DATA)['frame'] != frame:
            break
    dialog.locator('#odd-photo-reshoot').press('Enter')
    shot = preview()
    shot_pixels = canvas.evaluate_handle("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data")
    kept()  # the reshoot is oddz1
    gallery.press('Enter')  # the Picture Gallery opens over the Photo dialog, which stays
    album = page.locator('#oddballz-photos')
    name = 'oddz1.jxl'
    album.get_by_role('searchbox').fill('oddz1')
    album.locator(f'[data-gallery-cell="photo:{name}"]').wait_for(state='visible', timeout=10000)
    grid = album.locator('[data-gallery-grid]')
    grid.press('Home')
    grid.press('Space')
    grid.press('Enter')
    shown_name = album.locator('[data-gallery-name]').inner_text()
    assert shown_name == 'oddz1', ('the gallery opened another photo', shown_name)
    width, height = shot['size']
    full = album.locator(f'[data-gallery-big] canvas[width="{width}"][height="{height}"]')
    full.wait_for(state='visible', timeout=10000)
    viewed = preview(full)
    # Petz's photo encoder validates the decoded picture channel-for-channel, allowing
    # the JPEG XL decoder to round red down by one. Check every original pixel here.
    try:
        difference = full.evaluate("""(c,original)=>{
          const got=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          return got.findIndex((v,i)=>v!==original[i]&&(i%4!==0||v+1!==original[i]));
        }""", shot_pixels)
    finally:
        shot_pixels.dispose()
    assert difference == -1, ('gallery viewer pixel differs from reshoot', difference)
    album.get_by_role('button', name='Back', exact=True).press('Enter')
    assert album.locator('[data-gallery-format="jxl"]').get_attribute('aria-checked') == 'true'
    with page.expect_download(timeout=10000) as pending:
        album.get_by_role('button', name='Download (1)', exact=True).press('Enter')
    download = pending.value
    assert download.suggested_filename == name
    jxl = download.path().read_bytes()
    stored_digest = page.evaluate("""async key=>{
      const [{openBrowserNativePhotoStorage},{ODDBALLZ_GALLERY_DATABASE}]=await Promise.all([
        import('/shared/browser-native-photo-storage.js'),import('/oddballz/storage.js')]);
      const album=await openBrowserNativePhotoStorage({name:ODDBALLZ_GALLERY_DATABASE,archiveImports:true});
      try{
        const row=await album.read(key,{packed:true});
        const hash=await crypto.subtle.digest('SHA-256',row.bytes);
        return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
      }finally{album.close();}
    }""", name)
    decoded = page.evaluate("""async encoded=>{
      const {browserPictureKeeper}=await import('/shared/browser-picture-keep.js');
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      const {width,height,rgba}=await browserPictureKeeper().pixels(bytes);
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',rgba));
      return {size:[width,height],rgbaSha256:Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')};
    }""", b64encode(jxl).decode('ascii'))
    jxl_digest = verify_photo_download(jxl, stored_digest, decoded, viewed)
    if out:
        (out / 'dynaroo-reshoot.jxl').write_bytes(jxl)
    album.get_by_role('button', name='Close window', exact=True).press('Enter')  # the caption's X: the gallery has no Close button
    assert not album.is_visible(), ('the Picture Gallery did not close', page_state(page))
    verify_replaced_thumbnail(page)
    # A failed album write is told by the camera notice; the dialog stays with the photo and the next Reshoot
    # is kept. Only the next open of this disposable tab's album is refused.
    assert dialog.is_visible(), ('the Photo dialog did not stay under the Picture Gallery', page_state(page))
    page.evaluate("""async () => {
      const {ODDBALLZ_GALLERY_DATABASE}=await import('/oddballz/storage.js');
      const factory=indexedDB,original=factory.open;
      Object.defineProperty(factory,'open',{configurable:true,value:function(name,...args){
        if(name!==ODDBALLZ_GALLERY_DATABASE)return original.call(this,name,...args);
        delete factory.open;
        throw new DOMException('Test album write unavailable','QuotaExceededError');
      }});
    }""")
    reshoot = dialog.locator('#odd-photo-reshoot')
    reshoot.press('Enter')
    retry_shot = preview()
    notice = page.get_by_role('alertdialog', name='Oddballz Photo')
    notice.wait_for(state='visible', timeout=10000)
    assert page.evaluate("!Object.hasOwn(indexedDB,'open')"), 'the photo did not reach the album'
    assert notice.locator('#odd-camera-notice-text').inner_text() == 'Oddballz could not save this photo. Check the available space and try again.'
    acknowledge = notice.get_by_role('button', name='OK', exact=True)
    focused = "()=>document.activeElement?.id||document.activeElement?.tagName"
    assert acknowledge.evaluate('button=>button===document.activeElement'), ('the camera notice did not take the keyboard', page.evaluate(focused))
    page.keyboard.press('Tab')
    assert acknowledge.evaluate('button=>button===document.activeElement'), ('Tab left the camera notice', page.evaluate(focused))
    page.keyboard.press('Escape')
    notice.wait_for(state='hidden', timeout=10000)
    assert reshoot.evaluate('button=>button===document.activeElement'), ('album write failure lost the Reshoot focus', page.evaluate(focused), page_state(page))
    assert dialog.is_visible() and preview() == retry_shot, ('the photo changed behind the camera notice', page_state(page))
    assert (line.text_content() or '') == '', 'a photo that was not kept must not say it is'
    page.keyboard.press('Enter')  # Reshoot is still focused: this photo is kept as oddz2.
    kept()
    # On a phone-sized window the dialog is Petz 5's one column (shared/browser-mobile-layout.js browserPhotoPhoneColumn):
    # every control a target at least 44 pixels high inside the window's width, none over another, the camera picture
    # left out. The window's own size again: every control back at its place in the shared layout.
    # The browser window itself is not resized: that resizes the stage (the playpen's ResizeObserver, a window resize
    # to the game), which moves the Shelf and the creature under the fixed points the rest of this sequence uses (a
    # real resize to 390 by 844 and back made the later return through the funnel miss). The dialogs alone are told
    # a phone's width: their fit reads window.innerWidth at a resize event, while the game page measures the visual
    # viewport and the stage its own box, so neither changes.
    narrow = """w=>{
      if(w===null){const own=window.__oddInnerWidth;delete window.__oddInnerWidth;if(own)Object.defineProperty(window,'innerWidth',own);else delete window.innerWidth;}
      else{window.__oddInnerWidth=Object.getOwnPropertyDescriptor(window,'innerWidth');Object.defineProperty(window,'innerWidth',{configurable:true,get:()=>w});}
      window.dispatchEvent(new Event('resize'));}"""
    stage_before = page.evaluate(DATA)
    if desktop: page.evaluate(narrow, 390)
    column = "()=>getComputedStyle(document.getElementById('odd-photo-camera')).display==='none'"
    page.wait_for_function(column, timeout=10000)
    rows = dialog.evaluate("""d=>['#odd-photo-reshoot','#odd-photo-next','#odd-photo-all','#odd-photo-postcards','[data-photo-control="background"]','[data-photo-control="toys"]',
      '[data-photo-control="transparent"]','[data-photo-control="nameTags"]','[data-photo-control="gallery"]'].map(s=>{const r=d.querySelector(s).getBoundingClientRect();return [s,r.left,r.top,r.width,r.height];})""")
    for name, left, top, width, height in rows:
        assert height >= 43.99 and left >= 0 and left + width <= 390, ('a phone row of the Photo dialog', name, left, top, width, height)
    ordered = sorted(rows, key=lambda row: (row[2], row[1]))
    for one, two in zip(ordered, ordered[1:]):
        assert one[2] + one[4] <= two[2] + 0.01 or one[1] + one[3] <= two[1] + 0.01, ('phone rows overlap', one, two)
    assert dialog.evaluate("d=>{const r=d.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0;}"), 'the phone panel is inside the window'
    if desktop:
        page.evaluate(narrow, None)
        page.wait_for_function("()=>getComputedStyle(document.getElementById('odd-photo-camera')).display!=='none'", timeout=10000)
        assert dialog.evaluate("""async d=>{
          const [{BROWSER_PHOTO_DIALOG},{classicDialogUnits}]=await Promise.all([import('/shared/browser-photo-options.js'),import('/shared/browser-classic-dialog-layout.js')]);
          const u=classicDialogUnits(document,{face:'MS Sans Serif',size:8}),[x,y,width,height]=BROWSER_PHOTO_DIALOG.places.take,s=d.querySelector('#odd-photo-reshoot').style;
          return s.left===u.x(x)+'px'&&s.top===u.y(y)+'px'&&s.width===u.x(width)+'px'&&s.height===u.y(height)+'px'&&!s.fontSize;}"""), 'the Photo dialog did not return to its own layout'
    stage_after = page.evaluate(DATA)
    assert all(stage_after[key] == stage_before[key] for key in ('stage', 'shelf', 'zoom', 'updates', 'creature')), ('the phone step changed the game', stage_before, stage_after)
    reshoot.focus()
    page.keyboard.press('Escape')  # the close box and Escape close the dialog; the photos stay kept
    dialog.wait_for(state='hidden', timeout=10000)
    choose_menu_command(page, 'file', 61600)
    album.get_by_role('searchbox').fill('oddz2')
    album.locator('[data-gallery-cell="photo:oddz2.jxl"]').wait_for(state='visible', timeout=10000)
    album.get_by_role('button', name='Close window', exact=True).press('Enter')  # the caption's X: the gallery has no Close button
    one_update(page)
    return dict(filename=name, firstPreview=first, poseChanged=(shot != first), width=width,
                height=height, rgbaSha256=viewed['rgbaSha256'], previewRgbaSha256=shot['rgbaSha256'],
                jxlSha256=jxl_digest)


def modern_hatch(browser, origin, folder, manifest, out, code, with_grinnz=False):
    """Hatch the retail egg with trusted mouse input, then check its published pixels."""
    name, slot, frame, textures = {
        'DI': ('Dynaroo', 8, 'EggH', {'SUEDE10', 'POLKA12', 'POLKA15', 'PURP'}),
        'HK': ('Honker', 1, 'EggA', {'PLUSH', 'HAIR10'}),
    }[code]
    slug = name.lower()
    feature = 'bodyPixels' if code == 'HK' else 'addedPixels'
    egg = next(item for item in manifest['eggs'] if item['code'] == code)
    assert (egg['name'], egg['tray'], egg['slot']) == (name, 1, slot)
    entry = next(item for item in manifest['hatchable'] if item['code'] == code)
    assert set(entry['textures']) == textures
    assert entry['brainTables'] == {kind: f'brain/eggs/{code}/{kind.lower()}' for kind in ('RDB', 'SDB')}
    required = {item_file(manifest, key) for key in
                [f'eggs/{code}.flh', f'eggs/{code}.flm', 'creature/header', 'creature/animations',
                 f'creatures/{code}/lnz', f'creatures/{code}/scripts', entry['littleOne']['file'], *entry['brainTables'].values(),
                 *(f'snow/{name}' for name in ('model', 'scripts', 'header', 'animation0', 'animation1')),
                 *(f'textures/{stem}.bmp' for stem in entry['textures'])]}
    # Use the same local date, hour and five-minute schedule entry as the
    # real-asset stage fixture. Render/simulation deltas retain their own clock.
    civil_time = '2026-11-18T12:05:00Z'
    context = browser.new_context(**SIZES['desktop'], timezone_id='UTC')
    context.add_init_script(TIMER_SPEED)
    page = None
    try:
        page = context.new_page()
        received, problems, inputs, moments = set(), [], [], []
        trace, tracing = {}, True  # what the page published after each update, until the last sampled pose
        page.on('pageerror', lambda error: problems.append(str(error)))
        page.on('response', lambda reply: received.add(reply.url.rsplit('/', 1)[-1])
                if reply.ok and reply.url.startswith(origin + '/api/oddballz/bundle/') else None)
        page.clock.install(time=civil_time)
        # The egg's voice and PULL1 are admitted on the same update and the mixer
        # sounds both. Observe starts, preserving both original buffers.
        page.add_init_script("""(()=>{
          const probe=window.pickupAudio={context:null,armed:false,started:[]};
          window.AudioContext=class extends AudioContext{
            constructor(...args){super(...args);probe.context=this;}
          };
          const start=AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start=function(...args){
            const result=start.apply(this,args);
            if(probe.armed&&probe.started.length<3){
              const b=this.buffer;
              if(b.numberOfChannels!==1||b.length>65536)probe.started.push(['unexpected buffer',b.length]);
              else{
                const bytes=Uint8Array.from(b.getChannelData(0),s=>Math.round(s*128+128));
                probe.started.push(crypto.subtle.digest('SHA-256',bytes).then(hash=>
                  [b.sampleRate,Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')]));
              }
            }
            return result;
          };
        })()""")
        page.add_init_script(path=ROOT / 'tests/oddballz/oddballz-hatch-clock.mjs')
        page.goto(origin + '/oddballz/'); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        first = page.evaluate(LOOK)
        width, height = shown(first, name + ' before pickup')
        page.evaluate("""()=>{const c=document.querySelector('#oddballz-playpen');
          window.profileBackground=c.getContext('2d').getImageData(0,0,c.width,c.height).data;}""")
        assert first['states'] == '28,84' and not first['egg'] and required <= received, required - received
        update = first['updates']
        assert 0 <= update <= 120, ('late first hatch observation', update)
        left, top, css_w, css_h = first['rect']
        sx, sy = map(int, first['shelf'].split(','))
        dx, dy = shelf_frame_middle(folder, frame)
        x, y = sx + dx, sy + dy

        def tick():
            nonlocal update
            for _ in range(12):
                page.clock.run_for(8)
                actual = page.evaluate(UPDATES)
                if actual != update:
                    assert actual == update + 1, (actual, update)
                    update = actual
                    if tracing:
                        seen = page.evaluate(DATA)
                        if seen.get('updates') == str(update):
                            trace[str(update)] = [seen.get(key) or '' for key in ('states', 'creature', 'frame', 'egg')]
                    return
            raise AssertionError((name + ' update stopped', update, problems))

        def move_pointer(x, y):
            page.mouse.move(left + (x + .5) * css_w / width, top + (y + .5) * css_h / height)
            assert page.evaluate(DATA)['pointer'] == f'{x},{y}'

        def move(x, y):
            move_pointer(x, y)
            inputs.append([update, 'move', x, y])

        move(x, y); tick(); tick()
        # The sound output is made and woken by the press of the start button (app.js mountOddballzPlaypen, gesture;
        # it used to be made by the first press on the stage, and this line required none before it).
        assert page.evaluate('()=>window.pickupAudio.context!==null'), ('the start button made no sound output', page_state(page))
        page.mouse.down(); inputs.append([update, 'leftDown'])
        # Wait on the audio thread while virtual playpen time stays paused.
        for _ in range(100):
            if page.evaluate("()=>window.pickupAudio.context?.state==='running'"): break
            time.sleep(.01)
        assert page.evaluate("()=>window.pickupAudio.context?.state==='running'"), (
            'the sound output is not running', page.evaluate('()=>window.pickupAudio.context?.state??null'), page_state(page))
        page.evaluate('()=>{window.pickupAudio.armed=true}')
        tick()
        assert page.evaluate(DATA)['egg'] == code, (code, page_state(page), problems)
        heard = page.evaluate('()=>{const p=window.pickupAudio;p.armed=false;return Promise.all(p.started)}')
        directory, variants = {'HK': ('HONKER', (2, 3)), 'DI': ('DYNAROO', (1, 2))}[code]
        voices = [pickup_wave_signature(TREE_ROOT / 'eggs' / directory / 'odd/sounds' / f'{code}_EGGG{i}.wav')
                  for i in variants]
        verify_pickup_waves(heard, voices, pickup_wave_signature(TREE_ROOT / 'sounds/base/sounds/PULL1.wav'))
        if code == 'HK':
            move(500, 360); tick(); tick()
        else:
            for _ in range(20):
                x -= 25; y -= 8; move(x, y); tick()
        page.mouse.up(); inputs.append([update, 'leftUp']); tick()
        for _ in range(500):
            data = page.evaluate(DATA)
            if data['states'] == '9,32' and data['creature']: break
            tick()
        else:
            raise AssertionError((name + ' failed to hatch', data, problems))
        assert data['egg'] == code
        def serve_materials(route):
            route.fulfill(content_type='text/javascript', path=ROOT / 'tests/oddballz/oddballz-hatch-materials.mjs')

        materials_url = origin + '/__hatch_materials__.mjs'
        page.route(materials_url, serve_materials)
        # Load the observer before sampling. Each sample reads the current stage synchronously.
        capture = page.evaluate_handle("async () => (await import('/__hatch_materials__.mjs')).captureHatchMoment")
        # Sample several poses so clipped or occluded details can become visible.
        for wait in [0, 4, 6, 10, 13, 15, 18, 24]:
            for _ in range(wait): tick()
            moment = capture.evaluate("(sample, keep) => sample(document.getElementById('oddballz-playpen'), keep)",
                                      out is not None)
            if out is not None:
                rgba = b64decode(moment.pop('rgba'), validate=True)
                moment['image'] = write_hatch_crop(out, slug, moment, rgba)
            moments.append(moment)
        tracing = False
        assert not problems, problems
        times = page.evaluate('()=>window.hatchUpdateTimes')
        assert len(times) > update and times[0] is not None and times[update] is not None
        assert page.evaluate('start=>Math.floor((Date.now()-Date.parse(start))/300000)===0', civil_time), name + ' run crossed its calendar schedule slot'
        if out:
            (out / f'{slug}-canvas.json').write_text(json.dumps(moments, indent=2) + '\n', encoding='utf-8')
            page.screenshot(path=str(out / f'{slug}-hatched.png'))
        if code == 'DI': sound_options(page)
        photo = dynaroo_album_photo(page, folder, out) if code == 'DI' else None
        # The album has advanced DI's live clock beyond the recorded hatch.
        # Sample the current counter for each recall tick and leave its replay inputs intact.
        if code == 'DI':
            recall = recall_stock_egg(page, move_pointer, lambda: one_update(page), (sx + dx, sy + dy),
                                      (sx + 40, sy - 80), code, name, 'Dynaroo One')
        else:
            recall = recall_stock_egg(page, move, tick, (sx + dx, sy + dy), (sx + 40, sy - 80),
                                      code, name, 'Honker One')
        assert not problems, problems
        honker = page.evaluate(SLOT_ONE_PROFILES)['HK'] if with_grinnz else None
        page.close()
        grinnz = hatch_installed_egg(browser, origin, folder, out, 'GZ', context, honker) if with_grinnz else None
        # Release the normal page's full asset scene before loading the reference.
        oracle = context.new_page()
        page = oracle  # Capture the live reference page if replay or parity fails.
        path = origin + '/__hatch_render_check__'
        oracle.route(path, lambda route: route.fulfill(content_type='text/html', body='<!doctype html><title>Hatch render check</title>'))
        oracle.route(materials_url, serve_materials)
        oracle.goto(path)
        oracle.clock.set_fixed_time(civil_time)
        materials = sorted(textures) if code == 'DI' else []
        observed = oracle.evaluate(HATCH_ORACLE, dict(code=code, width=width, height=height, inputs=inputs,
                                                      moments=moments, times=times, materials=materials, startupSeed=first['startupSeed'],
                                                      trace=trace))
        if out:
            (out / f'{slug}-replay.json').write_text(json.dumps(observed, indent=2) + '\n', encoding='utf-8')
        visible, texture_pixels = verify_hatch_render(moments, observed, feature)
        frame_sources = verify_hatch_frame_sources(TREE_ROOT, moments, observed)
        material_peaks = {}
        if materials:
            for moment, row in zip(moments, observed):
                counts = row['materialPixels']
                assert set(counts) == set(materials), counts
                area = moment['crop'][2] * moment['crop'][3]
                assert all(0 <= count <= area for count in counts.values()), counts
            material_peaks = {stem: max(row['materialPixels'][stem] for row in observed) for stem in materials}
            assert any(material_peaks.values()), ('no named Dynaroo material affected the sampled pixels', observed)
        result = dict(updates=update, recall=recall, frames=[m['frame'] for m in moments], texturePixels=texture_pixels,
                      frameSources=frame_sources, pickupWaveStarts=heard, materialPeakPixels=material_peaks, **{feature: visible})
        if photo is not None:
            result['albumPhoto'] = photo
        if grinnz is not None:
            result['grinnz'] = grinnz
        return result
    except Exception as error:
        capture_failure(page, out, slug, error)
        raise
    finally:
        context.close()


DOWNLOAD_SLOTS = {'NV': ('Norvil', 1, 3), 'JE': ('Jester', 1, 5), 'SM': ('Snowbo', 1, 6),
                  'PF': ('Skorch', 1, 11), 'DA': ('102', 1, 12), 'GZ': ('Grinnz', 2, 1)}


def verify_installed_eggs(manifest):
    """The served crate is all thirteen: the retail seven and the six added eggs, each of those in its own tray slot,
    all of them hatchable; no catalog of eggs to install is left."""
    installed = {'HK', 'QP', 'AN', 'WA', 'DI', 'AE', 'LP'} | set(DOWNLOAD_SLOTS)
    assert 'downloads' not in manifest, sorted(manifest)
    for field in ('eggs', 'hatchable'):
        codes = [row['code'] for row in manifest[field]]
        assert len(codes) == len(installed) and set(codes) == installed, (field, codes)
    for egg in manifest['eggs']:
        if egg['code'] in DOWNLOAD_SLOTS:
            assert (egg['name'], egg['tray'], egg['slot']) == DOWNLOAD_SLOTS[egg['code']], egg


def stock_egg_brain_resources(origin, code):
    stock = json.loads((TREE_ROOT / 'index.json').read_text(encoding='utf-8'))
    egg_dir = next(row['egg'] for row in stock['creatures'] if row['code'] == code)
    banks = {}
    for kind, module in [('SDB', 'odd'), ('RDB', 'odx')]:
        source = dict(module=f'{egg_dir}/{module}', type=kind, name=code, path=f'text/{code}.{kind.lower()}')
        original = (TREE_ROOT / source['module'] / source['path']).read_bytes()
        filename = sha256(original).hexdigest() + '.bin'
        banks[kind] = (source, original, origin + '/api/oddballz/bundle/' + filename)
    return banks


def verify_egg_brain_delivery(code, manifest, banks, received):
    creature = next(row for row in manifest['hatchable'] if row['code'] == code)
    for kind, (source, original, url) in banks.items():
        key = creature['brainTables'][kind]
        assert key == f'brain/eggs/{code}/{kind.lower()}', (code, kind, key)
        item = manifest['files'][key]
        assert item['source'] == source and item.get('file', url.rsplit('/', 1)[1]) == url.rsplit('/', 1)[1], (code, kind, item)
        # A table in its egg's packet has no file of its own: it is cut out of the packet that was served.
        served = url.rsplit('/', 1)[0] + '/' + item_file(manifest, key)
        assert served in received and packed_item(manifest, key, received[served]) == original, (code, kind, served)


def hatch_installed_egg(browser, origin, folder, out, code, saved_context=None, honker=None):
    """Take the registered egg from its authored tray and wait for its creature to emerge."""
    name, tray, slot = DOWNLOAD_SLOTS[code]
    banks = stock_egg_brain_resources(origin, code)
    received = {}
    context = saved_context or browser.new_context(**SIZES['desktop'], timezone_id='UTC')
    if saved_context is None:
        context.add_init_script(TIMER_SPEED)
    page = None
    problems = []
    try:
        page = context.new_page()
        page.on('pageerror', lambda error: problems.append(str(error)))
        def record_bank(reply):
            if reply.url.startswith(origin + '/api/oddballz/bundle/') and reply.url.endswith('.bin'):
                received[reply.url] = reply
        page.on('response', record_bank)
        if saved_context is None:
            page.clock.install(time='2026-11-18T12:05:00Z')
        else:
            page.clock.resume()
        with page.expect_response(lambda reply: reply.url == origin + '/api/oddballz/bundle/manifest.json') as published:
            page.goto(origin + '/oddballz/'); enter(page)
        assert published.value.ok, published.value.status
        manifest = published.value.json()
        verify_installed_eggs(manifest)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        first = page.evaluate(LOOK)
        width, height = shown(first, f'{name} before pickup')
        assert first['states'] == '28,84' and not first['egg'], first
        verify_egg_brain_delivery(code, manifest, banks, {url: reply.body() for url, reply in received.items() if reply.ok})
        def save_background():
            page.evaluate("""()=>{const c=document.getElementById('oddballz-playpen');
              window.profileBackground=c.getContext('2d').getImageData(0,0,c.width,c.height).data;}""")
        if honker is not None:
            assert code == 'GZ' and honker['name'] == 'Honker One' and honker['firstTime'] == 0, honker
            assert honker['age'] is not None and honker['paint'] and honker['brain'], honker
            before = page.evaluate(SLOT_ONE_PROFILES)
            assert before['HK'] == honker and before['GZ']['name'] is None and before['GZ']['age'] is None, before
            save_background()
        left, top, css_w, css_h = first['rect']
        sx, sy = map(int, first['shelf'].split(','))

        def move(x, y):
            page.mouse.move(left + (x + .5) * css_w / width, top + (y + .5) * css_h / height)
            assert page.evaluate(DATA)['pointer'] == f'{x},{y}'

        def advance():
            before = page.evaluate(UPDATES)
            for _ in range(12):
                page.clock.run_for(8)
                if page.evaluate(UPDATES) > before:
                    return
            raise AssertionError((name, 'stage stopped', before, problems))

        for frame in ['EgCr_Button1A'] * (tray - 1) + ['Egg' + 'ABCDEFGHIJKL'[slot - 1]]:
            dx, dy = shelf_frame_middle(folder, frame)
            move(sx + dx, sy + dy); advance()
            page.mouse.down(); advance()
            if frame == 'EgCr_Button1A':
                page.mouse.up(); advance(); advance()
        assert page.evaluate(DATA)['egg'] == code, page.evaluate(DATA)
        move(500, 360); advance(); advance(); page.mouse.up(); advance()
        released = page.evaluate(UPDATES)
        for _ in range(500):
            data = page.evaluate(DATA)
            assert not problems and data['egg'] == code, (problems, data)
            if data['creature'] and data['states'].split(',')[0] != '28':
                break
            advance()
        else:
            raise AssertionError((name, 'failed to emerge', data))
        x0, y0, x1, y1 = map(int, data['creature'].split(','))
        assert max(x0, 0) < min(x1, width) and max(y0, 0) < min(y1, height), data
        advance()
        look = page.evaluate(LOOK)
        assert look['updates'] > int(data['updates']) and look['egg'] == code and not problems, look
        if out:
            page.screenshot(path=str(out / f'{name.lower()}-hatched.png'))
        result = {'code': code, 'tray': tray, 'slot': slot, 'released': released, 'hatched': int(data['updates']),
                  'states': data['states'], 'creature': data['creature'], 'canvasSha256': look['sha256']}
        if honker is not None:
            def reopen():
                saved = page.evaluate(SLOT_ONE_PROFILES)
                assert saved['HK'] == honker, saved
                gz = saved['GZ']
                assert gz['name'] == 'Grinnz Two' and gz['firstTime'] == 0 and gz['age'] is not None, gz
                page.clock.resume()
                page.reload(); enter(page)
                page.wait_for_function(DRAWN, timeout=120000)
                paused(page)
                restored = page.evaluate(LOOK)
                assert shown(restored, 'tray two on reload') == (width, height)
                assert not restored['egg'] and not restored['creature'] and restored['shelf'] == first['shelf'], restored
                assert page.evaluate(SLOT_ONE_PROFILES) == saved
                save_background()
            dx, dy = shelf_frame_middle(folder, 'EggA')
            result['recall'] = recall_stock_egg(page, move, advance, (sx+dx, sy+dy), (sx+40, sy-80),
                                                code, name, 'Grinnz Two', reopen)
            final = page.evaluate(SLOT_ONE_PROFILES)
            assert final['HK'] == honker and final['GZ']['name'] == 'Grinnz Two', final
            assert not problems, problems
            result['preservedRetailSlot'] = {'code': 'HK', 'name': honker['name'], 'age': honker['age']}
        return result
    except Exception as error:
        capture_failure(page, out, name.lower(), error)
        raise
    finally:
        if saved_context is None:
            context.close()
        elif page is not None:
            page.close()


def verify_walret_grub_reward(before, after, again=False):
    """The three stock Brain events each contain three (response, weight) pairs.

    again: after the hand let the Grub go, the creature was seen with the Grub as its prey (global 1) or being
    stroked (6,48). Letting the Grub go in the trick rewards the trick (10e0:259f: food-targets.js
    rewardOddballzFoodTrick). For 280 updates after a response, Cat +404 (10b8:1581 with 1120:1615:
    cat-reinforcement.js) rewards that response once more: when a Grub is released beside the creature outside
    the trick (1108:1b55: food.js releasedFood; a Grub leaving the creature's grip is one), or at a stroke."""
    # WA.rdb, DTB section 1. Each Grub event has three response IDs at strength 10.
    expected = [[event, response, 10] for event, responses in
                ((25, (256, 255, 254)), (30, (253, 252, 260)), (35, (258, 259, 257)))
                for response in responses]
    assert before == expected, ('unexpected stock Grub training rows', before)
    assert len(after) == len(before), ('missing saved Grub rows', after)
    changed = [(old, new) for old, new in zip(before, after) if old != new]
    assert len(changed) == 1, ('one release should reward one response', changed)
    (event, response, weight), new = changed[0]
    # WA.lnz Grub Love 3 reserves type 11 for the favorite-food response;
    # Learning Rate 5 rewards the selected type 9 or 10 trick: once for the release, and once more for a stroke.
    assert event in (25, 30) and new[:2] == [event, response] and new[2] - weight in ((5, 10) if again else (5,)), (
        'unexpected reward', changed, dict(again=again))
    return dict(event=event, response=response, before=weight, after=new[2])


def walret_ready_for_grub(data):
    # After chasing a favorite (14), Walret can keep targeting it during
    # navigation (7). The food poll ignores another Grub until that clears.
    # A loose eye (27) or an existing trick (41) also owns the response.
    state, local = data['states'].split(',')
    return bool(data['creature']) and state not in ('7', '14', '27', '28', '41') and local != '92'


def approach_walret_jar(move, jar, until):
    # A returning Walret can still be following the hand (14,25) or greeting a
    # favorite Grub (14,53). Wait over the hatch spot and recheck readiness
    # after moving to the Jar, before pressing it.
    entered = walking_since = None

    def ready(data):
        nonlocal entered, walking_since
        tick = int(data['updates'])
        # BeginLocomotion (24), Locomotion (25) and the arrival actions (26,
        # 52, 53) belong to the same global-14 approach. A skid or navigation
        # search interrupts it. Wait out BeginLocomotion before right-pickup.
        walking = (data['creature']
                   and data['states'] in ('14,24', '14,25', '14,26', '14,52', '14,53')
                   and data.get('cursor') == '1000')
        if not walret_ready_for_grub(data):
            if entered is not None:
                move(500, 360)
                entered = None
            # A fresh hatch can keep walking or greeting in global 14 even with
            # the hand on the floor. Leave time to return it through the funnel.
            if not walking:
                walking_since = None
                return False
            if walking_since is None:
                walking_since = tick
            return data['states'] != '14,24' and tick - walking_since >= 160
        if entered is None:
            move(*jar)
            entered = tick
        return tick >= entered + 2

    state = until(ready, 'Walret ready for a new Grub offer')
    return state if entered is not None else None


def walret_return_interrupted(until):
    # A favorite Grub can start a new approach (14) even during the descent
    # (37). Only that interruption warrants another pickup with the free hand.
    descending = False

    def finished(data):
        nonlocal descending
        state = data['states']
        if descending and state in ('14,24', '14,25'):
            return data['egg'] == 'WA' and data['creature'] and data['cursor'] == '1000'
        descending = state.endswith(',37')
        return state == '28,84' and not data['creature'] and not data['egg']

    return until(finished, 'funnel return')['states'] != '28,84'


def walret_offer_point(data, after_update, width, height):
    """Find a point near the visible Cat while the hand holds an object."""
    if int(data['updates']) <= after_update or data['cursor'] != '1004' or not data.get('frame'):
        return None
    if data['states'].startswith('28,') or not data['creature']:
        return None
    left, top, right, bottom = map(int, data['creature'].split(','))
    if max(0, left) >= min(right, width) or max(0, top) >= min(bottom, height):
        return None
    return (min(width - 1, max(0, (left + right) // 2 + 16)),
            min(height - 1, max(0, (top + bottom) // 2)))


def walret_grub_response(data, moved_at, width, height, *, settled=False):
    # While approaching in global 41, food selection can still switch to a
    # favorite (14). Only local 99 actually performs a trick for the reward.
    state = data['states']
    response = state.startswith('14,') or (state == '41,99' if settled else state.startswith('41,'))
    return response and walret_offer_point(data, moved_at, width, height) is not None


# Render only the authored hint on a detached strip. Its font metrics and indexed
# colors come from the same browser as the visible stage. No game updates run.
FUNNEL_HINT_REFERENCE = """async ()=>{
 const canvas=document.querySelector('#oddballz-playpen'),w=canvas.width;
 const {openOddballzBundle,loadOddballzTextTips}=await import('/oddballz/bundle.js');
 const {readOddballzPalette,oddballzColourLookup}=await import('/oddballz/art.js');
 const {createOddballzTextCanvas}=await import('/oddballz/text-tips-canvas.js');
 const bundle=await openOddballzBundle();
 const [tips,palette]=await Promise.all([loadOddballzTextTips(bundle),bundle.file('palette')]);
 const bytes=tips.get(0x2389),text=new TextDecoder('windows-1252').decode(bytes);
 if(text!=='Drop Oddballz in the funnel to put them away.')throw Error('Wrong retail funnel hint: '+text);
 const rgb=readOddballzPalette(palette),painter=createOddballzTextCanvas(document,{rgb,colours:oddballzColourLookup(rgb)});
 const size=w<375?12:w>=800?24:12+Math.trunc((w-375)*12/425),face=size<=16?'MS Sans Serif':'Times New Roman';
 const height=painter.measureTextHeight('foo',-size,face)+3,background=painter.systemColorIndex(1);
 const strip={width:w,height,pixels:new Uint8Array(w*height)};
 painter.drawText(strip,bytes,{left:0,top:0,right:w,bottom:height},
  {height:-size,face,foreground:painter.systemColorIndex(8),background});
 const left=w>>2,width=w-2*left;
 return {strip,rgb,left,width,height,top:canvas.height-height,background};
}"""

FUNNEL_HINT_PIXELS = """({strip,rgb,left,top,width,height,background})=>{
 const pixels=document.querySelector('#oddballz-playpen').getContext('2d').getImageData(left,top,width,height).data;
 let ink=0,mismatches=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const index=strip.pixels[y*strip.width+left+x],i=4*(y*width+x);
  const bg=3*background;
  if(rgb[3*index]!==rgb[bg]||rgb[3*index+1]!==rgb[bg+1]||rgb[3*index+2]!==rgb[bg+2])ink++;
  if(pixels[i]!==rgb[3*index]||pixels[i+1]!==rgb[3*index+1]||pixels[i+2]!==rgb[3*index+2])mismatches++;
 }
 return {ink,mismatches};
}"""


def verify_funnel_hint(before, held):
    assert before['ink'] == held['ink'] and held['ink'] > 0, ('empty funnel hint reference', held)
    assert before['mismatches'] > 0, ('funnel hint was already visible before pickup', before)
    assert held['mismatches'] == 0, ('right pickup did not paint the retail funnel hint', held)


def verify_active_walret_reload(active, title, before, reopened, empty_title, after, name):
    if (active['egg'] != 'WA' or not active['creature'] or active['states'].startswith('28,')
            or title != f'"{name}" the Walret'):
        raise AssertionError(('named Walret was not out when the page reloaded', active, title))
    if reopened['states'] != '28,84' or reopened['egg'] or reopened['creature'] or empty_title != 'Oddballz Playpen':
        raise AssertionError(('new playpen did not reopen with the egg home', reopened, empty_title))
    if ((before['age'], before['day'], after['age'], after['day']) != (7, 20, 13, 20)
            or before['name'] != name or after['name'] != name or not before['paint'] or not after['paint']
            or before['brain'] != [3960, 716, 600] or after['brain'] != before['brain']
            or not before['tricks'] or after['tricks'] != before['tricks']):
        raise AssertionError(('active Walret visit was lost or overwritten on reload', before, after))


def verify_walret_info(breed, name, age, expected_name, expected_age):
    shown = (breed, name, age)
    assert shown == ('Walret', expected_name, expected_age), ('visible Egg Info identity and age', shown, expected_name, expected_age)


def durable_walret(browser, origin, out, *, jar_middle, info_middle):
    """Return Walret on two days, then reload while the renamed creature is out on day three."""
    context = browser.new_context(**SIZES['desktop'], timezone_id='UTC')
    context.add_init_script(TIMER_SPEED)
    page = context.new_page()
    problems = []
    page.on('pageerror', lambda error: problems.append(str(error)))

    # Kept for a failure: each change of states, egg out and cursor the waits saw, with its update.
    history = []

    def until(predicate, description, limit=320):
        for _ in range(limit):
            data = page.evaluate(DATA)
            row = [data.get('states'), data.get('egg') or '', data.get('cursor')]
            if not history or history[-1][1:] != row:
                history.append([data.get('updates'), *row])
            if predicate(data): return data
            page.clock.run_for(30)
        raise AssertionError((description, page_state(page), dict(day=day, history=history[-40:]), problems))

    def open_walret_info(stored_name, age_label):
        look = page.evaluate(LOOK)
        width, height = shown(look, 'Shelf before opening Egg Info')
        left, top, css_w, css_h = look['rect']
        sx, sy = map(int, look['shelf'].split(','))
        x, y = info_middle
        page.mouse.move(left + (sx + x + .5) * css_w / width, top + (sy + y + .5) * css_h / height)
        page.clock.run_for(80)
        page.mouse.down(); page.clock.run_for(80); page.mouse.up(); page.clock.run_for(80)
        book = page.locator('#egg-info-dialog')
        book.locator('#egg-info-fields').wait_for(state='visible', timeout=10000)
        breed = book.locator('#egg-info-breed')
        for _ in range(15):  # thirteen stock species, plus Welcome and Collection
            if breed.is_visible() and breed.inner_text() == 'Walret':
                name, age = book.locator('#egg-info-name'), book.locator('#egg-info-age')
                assert name.is_visible() and age.is_visible()
                verify_walret_info(breed.inner_text(), name.input_value(), age.inner_text(), stored_name, age_label)
                return book
            book.locator('#egg-info-next').press('Enter')
        raise AssertionError(('Walret missing from visible Egg Info pages', breed.text_content(), problems))

    profile = WALRET_STORED_PROFILE
    try:
        page.clock.install(time='2026-11-18T12:05:00Z')
        page.goto(origin + '/oddballz/'); enter(page)
        for day, age in [(18, 1), (19, 7)]:
            if day == 19:
                page.clock.resume()
                page.clock.set_system_time('2026-11-19T12:05:00Z')
                # A day later the backup reminder is due and would open over the playpen a minute into this start
                # (its countdown carries on while the game is closed): its Options row is off for the second day.
                page.evaluate("()=>localStorage.setItem('oddballz.backup-reminders','false')")
                page.reload(); enter(page)
            page.wait_for_function(DRAWN, timeout=120000)
            paused(page)
            first = page.evaluate(LOOK)
            width, height = shown(first, 'Walret profile before pickup')
            assert first['states'] == '28,84' and not first['creature'], first
            previous = page.evaluate(profile)
            assert previous['age'] == (None if day == 18 else 1), previous
            expected_name = 'Wally'
            assert previous['name'] == (None if day == 18 else expected_name), previous
            page.evaluate("""()=>{const c=document.querySelector('#oddballz-playpen');
              window.profileBackground=c.getContext('2d').getImageData(0,0,c.width,c.height).data;}""")
            left, top, css_w, css_h = first['rect']
            sx, sy = map(int, first['shelf'].split(','))

            def move(x, y):
                page.mouse.move(left + (x + .5) * css_w / width, top + (y + .5) * css_h / height)

            for visit in range(6):
                move(sx + SLOT7[0], sy + SLOT7[1]); page.clock.run_for(80)
                page.mouse.down(); until(lambda d: d['egg'] == 'WA', 'Walret pickup', 10)
                move(500, 360); page.clock.run_for(80); page.mouse.up()
                until(lambda d: d['states'] == '28,83', 'Walret exitEgg')
                # 10d8:0626: at cue 0 a creature of age 0 goes to lazy (9) with its birth script still running; an
                # older one stays in the egg's global state until that script ends, then takes a hatch response
                # (emotional, 26) or idling (5). Idling chooses on entering (10b8:18a8) and may change the global
                # state in the same update (feeding 3, resting 8, ...), so 5 itself need never be published.
                emerged = until(lambda d: d['creature'] and not d['states'].startswith('28,'), 'Walret out of its egg')
                assert (emerged['states'].split(',')[0] == '9') == (day == 18), (
                    'a first hatch goes to lazyWatch, a returning one does not', day, emerged, history[-10:])
                training = False
                # What the creature did from the hand's release of the Grub to its own return, as the waits and the
                # pickup attempts saw it (verify_walret_grub_reward: a second reward of the trick).
                seen_from, pickup_states = len(history), []
                before_jar = None
                if day == 19:
                    before_jar = approach_walret_jar(move, (sx + jar_middle[0], sy + jar_middle[1]), until)
                if before_jar is not None:
                    assert before_jar['cursor'] != '1004', ('already holding something before pressing the Jar', before_jar)
                    pressed_at = int(before_jar['updates'])
                    page.mouse.down()
                    held = until(lambda d: walret_offer_point(d, pressed_at, width, height),
                                 'holding hand and visible Walret after pressing the Jar', 24)
                    move(*walret_offer_point(held, pressed_at, width, height))
                    moved_at = int(held['updates'])
                    decision = until(lambda d: walret_grub_response(d, moved_at, width, height),
                                     'Grub held near Walret elicited a favorite or training response', 24)
                    if decision['states'].startswith('41,') and decision['states'] != '41,99':
                        decision = until(lambda d: walret_grub_response(d, moved_at, width, height, settled=True),
                                         'Walret performs a trick or switches to a favorite', 240)
                    training = decision['states'] == '41,99'
                    if training:
                        seen_from = len(history)
                        page.mouse.up()
                        until(lambda d: d['states'] != '41,99' and d['cursor'] == '1000', 'released trick reward', 24)
                    else:
                        # A favorite triggers global 14 instead. Return both
                        # through the real funnel before trying another Grub.
                        move(sx + 40, sy - 80); page.clock.run_for(120); page.mouse.up()
                        until(lambda d: d['cursor'] == '1000', 'favorite Grub released over funnel', 24)
                        page.clock.run_for(1000)
                hint = page.evaluate_handle(FUNNEL_HINT_REFERENCE) if day == 18 else None
                if hint is not None:
                    before_hint = page.evaluate(FUNNEL_HINT_PIXELS, hint)
                for band in (-1, 1, 0, 2, -1):
                    point = page.evaluate(VISIBLE_CAT_POINT, band)
                    if point:
                        move(*point); page.mouse.down(button='right')
                        # Observe the first dangling paint. A later tutorial update
                        # can replace the pickup message while the button stays down.
                        # At most 80 ms either way, looked at more often than an update (30 ms) lasts.
                        for _ in range(10 if hint is not None else 4):
                            page.clock.run_for(8 if hint is not None else 20)
                            picked = page.evaluate(DATA)
                            pickup_states.append(picked['states'])
                            if picked['states'].endswith(',35'): break
                        if picked['creature'] and picked['states'].endswith(',35'): break
                        page.mouse.up(button='right')
                    page.clock.run_for(80)
                else:
                    raise AssertionError(('no visible Walret candidate gave a right-button pickup', page.evaluate(DATA)))
                if hint is not None:
                    held_hint = page.evaluate(FUNNEL_HINT_PIXELS, hint)
                    hint.dispose()
                    verify_funnel_hint(before_hint, held_hint)
                move(sx + 40, sy - 80); page.clock.run_for(80); page.mouse.up(button='right')
                if walret_return_interrupted(until):
                    return_visible_creature(page, move, lambda: page.clock.run_for(80), (sx + 40, sy - 80), 'WA')
                naming = page.locator('#egg-name-dialog')
                if day == 18:
                    naming.wait_for(state='visible', timeout=10000)
                    name_input = naming.locator('#egg-name-input')
                    assert name_input.input_value() == ''
                    name_input.fill(expected_name)
                    name_input.press('Enter')
                    naming.wait_for(state='hidden', timeout=10000)
                else:
                    assert not naming.is_visible(), ('return prompted again after reload', previous)
                deadline = time.monotonic() + 10
                while True:
                    saved = page.evaluate(profile)
                    if (saved['day'] == day and saved['age'] == age and saved['brain'] == [3960, 716, 600]
                            and saved['name'] == expected_name and saved['firstTime'] == 0
                            and saved['paint'] and (not training or saved['tricks'] != previous['tricks'])): break
                    assert time.monotonic() < deadline, (day, saved, problems)
                    time.sleep(.05)
                if training:
                    after_release = [str(row[1]) for row in history[seen_from:]] + pickup_states
                    again = any(states.startswith('1,') or states == '6,48' for states in after_release)
                    try:
                        saved['reward'] = verify_walret_grub_reward(previous['tricks'], saved['tricks'], again)
                    except AssertionError as error:
                        raise AssertionError((*error.args, dict(statesAfterRelease=after_release[-40:]))) from error
                    break
                if day == 18: break
                assert saved['tricks'] == previous['tricks'], ('trick weights changed without a training reward', saved)
                if visit < 5:
                    # A favorite Grub returned through the funnel keeps low fear and can
                    # re-emerge between visits, keeping Walret in global 14. Reloading on
                    # the same day keeps the saved profile and starts with hidden Grubs.
                    page.clock.resume()
                    page.reload()
                    enter(page)
                    page.wait_for_function(DRAWN, timeout=120000)
                    paused(page)
                    reopened = page.evaluate(LOOK)
                    assert shown(reopened, 'Walret profile before retry') == (width, height)
                    assert reopened['states'] == '28,84' and not reopened['creature'] and reopened['shelf'] == first['shelf'], reopened
                    page.evaluate("""()=>{const c=document.querySelector('#oddballz-playpen');
                      window.profileBackground=c.getContext('2d').getImageData(0,0,c.width,c.height).data;}""")
            else:
                raise AssertionError('No Grub training reward in six Walret visits')
            assert not problems, problems
            if day == 18:
                first_book = open_walret_info(expected_name, 'Just Hatched')
                first_book.locator('#egg-info-cancel').press('Enter')
                first_book.wait_for(state='hidden', timeout=10000)
        note = 'Walret came back to the Grub Jar.\nSecond-day playpen notes.'
        book = open_walret_info(expected_name, 'Baby')
        portrait = book.locator('#egg-info-portrait')
        # The frames are made (or read from their cache) on the browser's own time, not the page's paused clock.
        deadline = time.monotonic() + 20
        while not portrait.is_visible() and time.monotonic() < deadline:
            page.clock.run_for(30)
            time.sleep(.05)
        assert portrait.is_visible(), ('Walret portrait did not appear', page_state(page), problems)
        # The classic window places each control itself (#egg-info-identity makes no box of its own).
        assert portrait.evaluate("""c => {
            const p=c.getBoundingClientRect();
            return c.width===177 && c.height===175 && p.width>0 && p.height>0 &&
              ['#egg-info-name','#egg-info-age','#egg-info-breed','#egg-info-notes'].every(id=>{
                const r=document.querySelector(id).getBoundingClientRect();
                return r.width>0 && r.height>0 && (r.left>=p.right || r.right<=p.left || r.top>=p.bottom || r.bottom<=p.top);
              });
        }"""), 'portrait overlaps the egg fields'
        page.clock.run_for(30)
        first = portrait.evaluate_handle("c => c.getContext('2d').getImageData(0,0,c.width,c.height).data")
        try:
            assert first.evaluate("p => new Set(new Uint32Array(p.buffer)).size>4"), 'Walret portrait is blank'
            # Allow the full native 20-frame loop. Adjacent stock poses can look alike.
            for _ in range(20):
                page.clock.run_for(30)
                if portrait.evaluate("""(c,first) => {
                    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    return pixels.some((byte,i)=>byte!==first[i]) && new Set(new Uint32Array(pixels.buffer)).size>4;
                }""", first):
                    break
            else:
                raise AssertionError('Walret portrait did not animate')
        finally:
            first.dispose()
        assert book.locator('#egg-info-notes').input_value() != note
        book.locator('#egg-info-notes').fill(note)
        help_button = book.locator('#egg-info-help')
        help_button.press('Enter')
        help_open(page, 'Get Oddballz Info')  # the window's own topic (help.js ODDBALLZ_HELP_TOPICS)
        page.keyboard.press('Escape')
        page.wait_for_function(HELP_CLOSED, timeout=10000)
        assert help_button.evaluate('b => b === document.activeElement')
        assert book.locator('#egg-info-notes').input_value() == note
        book.locator('#egg-info-description').press('Enter')
        book.wait_for(state='hidden', timeout=10000)
        # This restart carries a kept option of each kind: the notes above are a row of the game's database, and
        # General Options' Draw name tags on Oddballz is a preference (ticked there, put back after).
        tags = "()=>localStorage.getItem('oddballz.name-tags')"
        assert general_option(page, 'odd-general-name-tags') is False, page.evaluate(tags)
        assert general_option(page, 'odd-general-name-tags', True) is True and page.evaluate(tags) == 'true', page.evaluate(tags)
        page.clock.resume()
        page.reload(); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        assert general_option(page, 'odd-general-name-tags') is True and page.evaluate(tags) == 'true', ('Draw name tags on Oddballz was not kept over a reload', page.evaluate(tags))
        assert general_option(page, 'odd-general-name-tags', False) is False and page.evaluate(tags) == 'false', page.evaluate(tags)
        book = open_walret_info(expected_name, 'Baby')
        assert book.locator('#egg-info-notes').input_value() == note, 'Walret lost its Egg Info notes on reload'
        # Turning the page commits the edited slot. Cancel on the next page
        # must preserve that commit and discard the current page's draft.
        renamed = 'Wally from the Playpen'
        walret_title = book.locator('#egg-info-title').inner_text()
        book.locator('#egg-info-name').fill(renamed)
        book.locator('#egg-info-next').press('Enter')
        book.locator('#egg-info-prev:enabled').wait_for(state='visible', timeout=10000)
        adjacent_title = book.locator('#egg-info-title').inner_text()
        assert adjacent_title != walret_title, adjacent_title
        adjacent_notes = book.locator('#egg-info-notes').input_value()
        book.locator('#egg-info-notes').fill(adjacent_notes + ' Unsaved draft.')
        book.locator('#egg-info-cancel').press('Enter')
        book.wait_for(state='hidden', timeout=10000)
        page.clock.resume()
        page.clock.set_system_time('2026-11-20T12:05:00Z')
        page.reload(); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        book = open_walret_info(renamed, 'Baby')
        assert book.locator('#egg-info-notes').input_value() == note
        book.locator('#egg-info-next').press('Enter')
        assert book.locator('#egg-info-title').inner_text() == adjacent_title
        assert book.locator('#egg-info-notes').input_value() == adjacent_notes
        book.locator('#egg-info-cancel').press('Enter')
        book.wait_for(state='hidden', timeout=10000)
        assert not problems, problems
        saved['name'] = page.evaluate(profile)['name']
        assert saved['name'] == renamed
        saved['eggInfoNotes'] = note
        # The third day's hatch writes its opening date. Its new age stays
        # in the active creature until visibility/pagehide checkpoints it.
        home = page.evaluate(LOOK)
        sx, sy = map(int, home['shelf'].split(','))
        page.mouse.move(*playpen_client_point(home, sx + SLOT7[0], sy + SLOT7[1]))
        one_update(page)
        page.mouse.down()
        try:
            until(lambda d: d['egg'] == 'WA', 'pick up renamed Walret', 12)
            page.mouse.move(*playpen_client_point(home, 500, 360))
            page.clock.run_for(80)
        finally:
            page.mouse.up()
        active = until(lambda d: d['egg'] == 'WA' and d['creature'] and not d['states'].startswith('28,'),
                       'renamed Walret emerges before active reload', 600)
        def committed_profile(age):
            # Drawing a pose (or the new page) does not await the old page's IDB writes.
            deadline = time.monotonic() + 10
            while True:
                record = page.evaluate(profile)
                if (record['age'], record['day']) == (age, 20):
                    return record
                if time.monotonic() >= deadline:
                    raise AssertionError(('waiting for committed Walret age/day', age, 20, record, problems))
                time.sleep(.05)

        active_title, before = page.title(), committed_profile(7)
        page.clock.resume()
        page.reload(); enter(page)
        page.wait_for_function(DRAWN, timeout=120000)
        paused(page)
        reopened, after = page.evaluate(DATA), committed_profile(13)
        verify_active_walret_reload(active, active_title, before, reopened, page.title(), after, renamed)
        restored_book = open_walret_info(renamed, 'Baby')
        restored_book.locator('#egg-info-cancel').press('Enter')
        restored_book.wait_for(state='hidden', timeout=10000)
        assert not problems, problems
        saved['activeReload'] = {'title': active_title, 'savedAge': after['age'], 'states': reopened['states']}
        return saved
    except Exception as error:
        capture_failure(page, out, 'durable-walret', error)
        raise
    finally:
        context.close()


# The Welcome page as the page shows it (web/oddballz/welcome-page.js): the window, its changelog box and its row.
WELCOME = """()=>{const d=document.getElementById('oddballz-welcome-dialog'),game=document.getElementById('oddballz-window'),canvas=document.getElementById('oddballz-playpen'),
 box=e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];},
 notes=d.querySelector('[data-intro-changelog]'),play=document.getElementById('oddballz-welcome-play'),discord=d.querySelector('a[data-intro-discord]'),games=d.querySelector('a[data-intro-games]');
 return{state:game.dataset.welcome??null,open:d.open,modal:d.matches(':modal'),title:d.querySelector('.nd-caption')?.textContent.trim()??null,view:[innerWidth,innerHeight],window:box(d),
  dates:[...d.querySelectorAll('[data-intro-entry]')].map(e=>e.dataset.introEntry),lines:[...d.querySelectorAll('[data-intro-change]')].map(e=>[e.dataset.introChangeType,e.children[1].textContent]),
  notes:notes&&box(notes),scrolls:notes&&getComputedStyle(notes).overflowY,row:[play,discord,games].map(e=>e&&[e.textContent.trim(),box(e)]),
  discord:discord&&[discord.getAttribute('href'),discord.target],games:games&&[games.getAttribute('href'),games.target],files:d.querySelector('[data-intro-files]')!==null,
  logo:box(document.getElementById('oddballz-welcome-logo')),focus:document.activeElement?.id??null,updates:Number(canvas.dataset.updates)};}"""


def welcome_page(browser, origin, out):
    """Oddballz's Welcome page, at a desktop and a phone size, on a server that does not skip the pages before the game
    (the other checks' server does: this page's /api/runtime-config is answered without skipPregame). Nothing of it
    before the start button; when the loading line ends it is open over the playpen, not modal, with Oddballz's own
    changelog (every date and line of web/oddballz/content/changelog/, none of Petz 5's), Play, Discord and Games in
    one row and no Files button, whole inside the browser window; the playpen keeps its updates behind it; Play
    closes it and the stage takes the pointer."""
    from server.shared.changelog import game_root, read_changelog
    own, petz = read_changelog(game_root('oddballz')), read_changelog(game_root('petz'))
    evidence = {}
    for name in ('desktop', 'phone'):
        context = browser.new_context(**SIZES[name], timezone_id='UTC'); page = context.new_page(); errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            def with_pregame(route):
                config = route.fetch().json(); config['skipPregame'] = False
                route.fulfill(json=config)
            page.route(origin + '/api/runtime-config', with_pregame)
            page.goto(origin + '/oddballz/')
            page.wait_for_function("()=>{const d=document.getElementById('oddballz-window').dataset;return d.storage==='ready'||d.storageNotice!==undefined;}")
            assert page.evaluate("()=>document.getElementById('oddballz-window').dataset.welcome===undefined&&!document.getElementById('oddballz-welcome-dialog').open"), 'no Welcome page before the start button'
            enter(page)
            page.wait_for_function("()=>document.getElementById('oddballz-window').dataset.welcome", timeout=120000)
            look = page.evaluate(WELCOME); width, height = look['view']; left, top, w, h = look['window']
            assert (look['state'], look['open'], look['modal'], look['title']) == ('open', True, False, 'Welcome to Oddballz Reframed'), look
            assert look['dates'] == [entry['date'] for entry in own], look['dates']
            assert look['lines'] == [[change['type'], change['message']] for entry in own for change in entry['changes']], look['lines']
            assert not {words for _, words in look['lines']} & {change['message'] for entry in petz for change in entry['changes']}, "Petz 5's changelog is not Oddballz's"
            assert left >= 0 and top >= 0 and left + w <= width and top + h <= height, look
            assert look['notes'] and look['notes'][2] > 100 and look['notes'][3] > 40 and look['scrolls'] == 'scroll', look
            assert [button and button[0] for button in look['row']] == ['Play', 'Discord', 'Games'], look['row']
            boxes = [button[1] for button in look['row']]
            assert len({box[1] for box in boxes}) == 1 and all(a[0] + a[2] <= b[0] for a, b in zip(boxes, boxes[1:])), boxes
            assert all(left <= box[0] and box[0] + box[2] <= left + w and box[1] + box[3] <= top + h for box in boxes), (boxes, look['window'])
            assert look['notes'][1] >= look['logo'][1] + look['logo'][3] and look['notes'][1] + look['notes'][3] <= boxes[0][1], look
            assert look['discord'] == ['https://discord.gg/6YS8SAqZsV', '_blank'] and look['games'] == ['/games/', ''] and not look['files'], look
            assert look['focus'] == 'oddballz-welcome-play', look['focus']
            # The larger window where the browser window has room (Petz 5's size), the original page's own width where it has not.
            assert (w >= 700) if name == 'desktop' else (w <= width - 15), (name, look['window'])
            if out: page.screenshot(path=str(out / f'welcome-{name}.png'))
            # No dialog stops the playpen: it has more updates while the page is open.
            page.wait_for_function("n=>Number(document.getElementById('oddballz-playpen').dataset.updates)>n+2", arg=look['updates'], timeout=30000)
            page.locator('#oddballz-welcome-play').click()
            page.wait_for_function("()=>document.getElementById('oddballz-window').dataset.welcome==='closed'")
            assert page.evaluate("""()=>{const c=document.getElementById('oddballz-playpen'),r=c.getBoundingClientRect();
              return !document.getElementById('oddballz-welcome-dialog').open&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===c;}"""), 'Play closes the page and the stage takes the pointer'
            assert not errors, (name, errors)
            evidence[name] = {'view': look['view'], 'window': look['window'], 'dates': len(look['dates']), 'lines': len(look['lines'])}
        finally:
            context.close()
    return evidence


# A window laid out from its template: its box, its grip's centre and display, and the box of the first element each
# selector names in it, in page pixels.
GRIP_WINDOW = """([s,names])=>{const d=document.querySelector(s),box=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height];},grip=d.querySelector(':scope>[data-window-grip]'),g=grip?.getBoundingClientRect();
 return{rect:box(d),grip:g?[g.left+g.width/2,g.top+g.height/2,getComputedStyle(grip).display]:null,parts:names.map(n=>box(d.querySelector(n)))};}"""


def window_grips(browser, origin, out, about=True):
    """The size grip of the windows laid out from Oddballz's dialog templates (browser-classic-dialog-layout.js
    classicTemplateReflow), on a desktop page with the real clock. Options > General Options... (dialog 613) and
    Help > About... (611) are each dragged by their grip 120 pixels right and 90 down: the window grows by that, its
    top-left corner in place. General Options keeps its column of OK, Cancel
    and Help at the same distance from its bottom edge and in its place across, and its check boxes (the port's Name
    Tags and Backups ones too) and background picker where they were; About gives the
    added height to its credits list, and the Version line and OK below it keep their distance from the bottom edge.
    The caption still moves the larger window without changing its size, and the grip takes it back to its opening
    size. About... is only in a bundle with the About credits (about: --include-food); without them it is left out."""
    context = browser.new_context(**SIZES['desktop']); page = context.new_page(); errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    evidence = {}
    try:
        page.goto(origin + '/oddballz/'); enter(page); page.wait_for_function(DRAWN, timeout=120000)

        def check(name, selector, bottom, grows=(), kept=()):
            names = [*bottom, *grows, *kept]
            look = lambda: page.evaluate(GRIP_WINDOW, [selector, names])
            def press(at, dx, dy):
                page.mouse.move(at[0], at[1]); page.mouse.down(); page.mouse.move(at[0] + dx, at[1] + dy, steps=8); page.mouse.up(); page.wait_for_timeout(200)
            first = look(); left, top, width, height = first['rect']
            assert first['grip'] and first['grip'][2] != 'none', (name, first)
            press(first['grip'], 120, 90); grown = look(); added = grown['rect'][3] - height
            assert abs(grown['rect'][0] - left) <= 1 and abs(grown['rect'][1] - top) <= 1, (name, 'corner', first, grown)
            assert abs(grown['rect'][2] - width - 120) <= 1.5 and abs(added - 90) <= 1.5, (name, 'size', first, grown)
            edge = lambda measured, box: measured['rect'][1] + measured['rect'][3] - box[1]
            assert first['parts'][0][2] > 0 and first['parts'][0][3] > 0, (name, bottom[0], 'shown', first)
            for i, part in enumerate(names):
                a, b = first['parts'][i], grown['parts'][i]
                if not (a[2] > 0 and a[3] > 0): continue  # an element the page does not show now (a hidden row)
                if part in bottom: assert abs(edge(first, a) - edge(grown, b)) <= 1 and abs(a[0] - b[0]) <= 1, (name, part, 'bottom', a, b)
                elif part in grows: assert abs(a[1] - b[1]) <= 1 and abs(b[3] - a[3] - added) <= 1.5, (name, part, 'grows', a, b)
                else: assert all(abs(p - q) <= 1 for p, q in zip(a, b)), (name, part, 'kept', a, b)
            # The caption moves the larger window; its size stays.
            caption = page.locator(selector + ' > .nd-caption').bounding_box()
            press([caption['x'] + 24, caption['y'] + caption['height'] / 2], 40, 30); moved = look()
            assert moved['rect'][:2] != grown['rect'][:2] and all(abs(p - q) <= 1 for p, q in zip(moved['rect'][2:], grown['rect'][2:])), (name, 'moved', grown, moved)
            press(moved['grip'], -2000, -2000); small = look()
            assert all(abs(p - q) <= 1.5 for p, q in zip(small['rect'][2:], [width, height])), (name, 'opening size', first, small)
            if out: page.screenshot(path=str(out / f'grip-{name}.png'))
            evidence[name] = {'opened': first['rect'], 'grown': grown['rect'], 'added': added}

        choose_menu_command(page, 'options', 111)
        general = '#odd-general-dialog'; page.locator(general).wait_for(state='visible', timeout=10000)
        # All three actions stay aligned at the bottom when resizing.
        assert page.locator(general + ' button[type=submit]').count() == 1
        check('general-options', general, bottom=['#odd-general-ok', '#odd-general-cancel', '#odd-general-help'],
              kept=['#odd-general-tips-row', '#odd-general-grub-row', '#odd-general-feed-row', '#odd-general-name-tags-row', '#odd-general-backup-reminders-row', '#odd-general-fps-overlay-row', '#odd-background-preview', '#odd-background-range'])
        page.locator('#odd-general-cancel').click(); page.locator(general).wait_for(state='hidden', timeout=5000)
        if about:
            choose_menu_command(page, 'help', 107)
            about_dialog = '#oddballz-about-dialog'
            page.locator(about_dialog + ' #oddballz-about-credits').filter(has_text='Oddballz was Created by').wait_for(state='visible', timeout=10000)
            check('about', about_dialog, bottom=['#oddballz-about-ok', 'p[data-i18n="oddballz.about.version"]'], grows=['#oddballz-about-credits'])
            page.locator('#oddballz-about-ok').click(); page.locator(about_dialog).wait_for(state='hidden', timeout=5000)
        else:
            # The bundle has no About credits (hasOddballzAbout: a stageContents bundle, --include-food), so Help lists
            # no About... row (createOddballzMenuResources lists a row only while its button is shown).
            assert menu_heading(page, 'help').count() == 1 and page.locator('#oddballz-about').is_hidden()
        assert not errors, errors
        return evidence
    finally:
        context.close()


# The stored state the Local Files and backup step reads: the player's rows by name, the songs' records, one preference,
# and the sentence a restore leaves for the next start (taken by then).
BACKUP_STATE = """async()=>{
  const open=name=>new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const all=(db,store)=>new Promise((resolve,reject)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const game=await open('oddballz.game.v1'),rows=await all(game,'records');game.close();
  const local=await open('oddballz.local-files.v1'),files=await all(local,'files');local.close();
  return{note:rows.find(row=>row.id==='egg-notes/CHECK')?.text??null,songs:files.map(file=>[file.key,file.name,file.id,file.size]),
    kept:localStorage.getItem('oddballz.check-backup'),notice:sessionStorage.getItem('oddballz.restore-notice')};
}"""
ODDBALLZ_DATABASES = "async()=>(await indexedDB.databases()).map(d=>d.name).filter(name=>name.startsWith('oddballz.')).sort()"


def local_files_backup(browser, origin, out):
    """File > Local Files... and File > Back Up... / Restore... on a fresh desktop page, with the real clock. Before the
    start the File menu has Back Up... and Restore... (and no Local Files...). In the playpen: Options > Backup
    reminders is ticked, and choosing it turns the reminders off and on again, kept; a small PCM WAV is added
    to Songs, listed and ticked, downloaded (the same bytes) and renamed; an egg's profile is downloaded, or refused
    with the sentence for an egg that has nothing saved yet; Back Up opens Petz 5's transfer window beside the running
    playpen (not modal there; modal before the start) and its ZIP holds the list, the saved rows, the song and the preferences. Then the game's
    databases are deleted from another page, Restore is used from the page before its start, the page loads again,
    and the song, a saved row and a preference are back. The databases are exactly the expected ones throughout."""
    import hashlib, io as bytes_io, re, struct, time, zipfile
    data = b''.join(struct.pack('<h', (n * 37) % 2000 - 1000) for n in range(4000))
    wave = b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 8000, 16000, 2, 16) + b'data' + struct.pack('<I', len(data)) + data
    ready = "()=>{const d=document.getElementById('oddballz-window').dataset;return d.storage==='ready'||d.storageNotice!==undefined;}"
    context = browser.new_context(**SIZES['desktop'], timezone_id='UTC', accept_downloads=True); page = context.new_page(); errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        page.goto(origin + '/oddballz/'); page.wait_for_function(ready)
        # Before the start: File Manager..., Picture Gallery..., Backup... and Restore... match Petz and Babyz.
        menu_heading(page, 'file').click(timeout=5000)
        rows = page.evaluate("()=>[...document.querySelectorAll('#oddballz-menubar [role=menu] [data-ui-command]')].map(row=>[row.dataset.uiCommand,row.textContent])")
        english = json.loads((ROOT / 'web' / 'content' / 'ui-en.json').read_text(encoding='utf-8'))
        assert rows == [['61601', 'File Manager...'], ['61600', 'Picture Gallery...'], ['61604', english['oddballz.file.backUp']], ['61605', 'Restore...']] and english['oddballz.file.backUp'] == 'Backup...', rows
        page.keyboard.press('Escape'); assert not menu_open(page)
        enter(page); page.wait_for_function(DRAWN, timeout=120000)
        assert page.evaluate(ODDBALLZ_DATABASES) == ['oddballz.game.v1'], 'a start makes the game database alone'
        # General Options' Backup Reminders (backup-page.js oddballzBackupRemindersOf), a box of that window once the
        # playpen is up and no row of the Options menu: ticked (the reminders are on by default); unticking it turns
        # them off at once, kept under oddballz.backup-reminders, and ticking it again turns them on. No reminder window
        # is open at a start: the first is an hour of play away, and Oddballz has no debug window to ask for one (the
        # window itself: tests/shared/browser-backup-reminder.test.mjs and tests/oddballz/oddballz-backup-page.test.mjs;
        # in a browser: tests/petz/check_browser_backup_reminder.py).
        reminders = "()=>[localStorage.getItem('oddballz.backup-reminders'),document.querySelectorAll('[data-browser-options=\"backup-reminder\"]').length]"
        assert page.evaluate(reminders) == [None, 0], page.evaluate(reminders)
        # The first start wrote the stamp the reminder's countdown runs from (the time of day); no backup carries it.
        assert page.evaluate(r"()=>/^\d+$/.test(localStorage.getItem('oddballz.backup-reminder-started')??'')"), 'the first start writes the countdown stamp'
        menu_heading(page, 'options').click(timeout=5000)
        assert menu_row(page, 61610).count() == 0 and menu_row(page, 61609).count() == 0, 'no option rows of the port in the Options menu'
        page.keyboard.press('Escape'); assert not menu_open(page)
        assert general_option(page, 'odd-general-backup-reminders') is True, page.evaluate(reminders)
        assert general_option(page, 'odd-general-backup-reminders', False) is False and page.evaluate(reminders) == ['false', 0], page.evaluate(reminders)
        assert general_option(page, 'odd-general-backup-reminders', True) is True and page.evaluate(reminders) == ['true', 0], page.evaluate(reminders)
        # File Manager: a song is added, listed, ticked, downloaded as it was given, and renamed.
        choose_menu_command(page, 'file', 61601)
        window = page.locator('[data-browser-options="local-files"]'); window.wait_for(state='visible', timeout=10000)
        button = lambda label: window.locator('button').filter(has_text=re.compile('^' + re.escape(label) + '$'))
        row = lambda name: window.locator('[data-local-files-list] [data-local-files-row]').filter(has_text=name)
        window.locator('input[type=file]').set_input_files({'name': 'Check Tune.wav', 'mimeType': 'audio/wav', 'buffer': wave})
        row('Check Tune.wav').wait_for(state='visible', timeout=20000)
        assert row('Check Tune.wav').locator('[data-local-files-check="true"]').count() == 1, 'the added song is ticked for the Pop Box'
        assert page.evaluate(ODDBALLZ_DATABASES) == ['oddballz.game.v1', 'oddballz.local-files.v1']
        row('Check Tune.wav').click()
        with page.expect_download(timeout=10000) as pending: button('Download').click()
        assert pending.value.suggested_filename == 'Check Tune.wav' and Path(pending.value.path()).read_bytes() == wave, 'the song is downloaded as it was given'
        button('Rename').click()
        rename = window.locator('[data-local-files-rename]'); rename.locator('input').fill('Check Song')
        rename.locator('button').filter(has_text=re.compile('^OK$')).click()
        row('Check Song.wav').wait_for(state='visible', timeout=10000)
        assert row('Check Tune.wav').count() == 0
        # Egg Profiles: the first egg's profile is downloaded, or refused in words where the egg has nothing saved yet.
        status = window.locator('[data-local-files-status]')
        window.locator('[data-local-files-folder="profiles"]').click()
        window.locator('[data-local-files-list] [data-local-files-row]').first.click()
        said = status.text_content().strip()
        profiles = []
        def profile_download(download): profiles.append(download.suggested_filename)
        page.on('download', profile_download)
        button('Download').click(); deadline = time.monotonic() + 10
        while not profiles and status.text_content().strip() in ('', said) and time.monotonic() < deadline: page.wait_for_timeout(100)
        page.remove_listener('download', profile_download)
        profile = profiles[0] if profiles else status.text_content().strip()
        assert (profiles and profile.lower().endswith('.ini')) or profile == 'This egg has no saved values yet.', profile
        window.get_by_role('button', name='Close window', exact=True).click(); window.wait_for(state='hidden', timeout=10000)  # the caption's X
        # A saved row and a preference of the check's own, which no egg and no option uses.
        page.evaluate("""async()=>{
          const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('oddballz.game.v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
          await new Promise((resolve,reject)=>{const tx=db.transaction('records','readwrite');tx.objectStore('records').put({id:'egg-notes/CHECK',text:'kept by the check'});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
          db.close();localStorage.setItem('oddballz.check-backup','kept');}""")
        # Back Up: the shared window beside the playpen, which goes on; the ZIP is read here.
        updates = page.evaluate("()=>Number(document.getElementById('oddballz-playpen').dataset.updates)")
        choose_menu_command(page, 'file', 61604)
        transfer = page.locator('dialog[data-player-transfer="backup"]'); link = transfer.get_by_role('button', name=english['transfer.download'], exact=True); link.wait_for(state='visible', timeout=30000)
        assert page.evaluate("()=>{const d=document.querySelector('dialog[data-player-transfer]');return d.open&&!d.matches(':modal');}"), 'Backup is not modal'
        # Opening the window makes nothing; it stands in the middle of the game window and its caption moves it.
        said_line = transfer.locator('[role=status]'); assert said_line.inner_text() == '' and link.is_enabled(), 'nothing is made before Download is pressed'
        placed = page.evaluate("()=>{const d=document.querySelector('dialog[data-player-transfer]').getBoundingClientRect(),g=document.getElementById('oddballz-window').getBoundingClientRect();return[(d.left+d.right)/2-(g.left+g.right)/2,(d.top+d.bottom)/2-(g.top+g.bottom)/2,d.left,d.top];}")
        assert abs(placed[0]) <= 1 and abs(placed[1]) <= 1, placed
        caption = transfer.locator('.nd-caption').bounding_box(); page.mouse.move(caption['x'] + 40, caption['y'] + 8); page.mouse.down(); page.mouse.move(caption['x'] + 100, caption['y'] + 38, steps=4); page.mouse.up()
        moved = transfer.bounding_box(); assert (round(moved['x'] - placed[2]), round(moved['y'] - placed[3])) == (60, 30), (placed, moved)
        page.wait_for_function("n=>Number(document.getElementById('oddballz-playpen').dataset.updates)>n+2", arg=updates, timeout=30000)
        # One press makes the backup and downloads it; had it taken longer than the press's activation, the window
        # would keep the file and ask for a second press.
        with page.expect_download(timeout=30000) as pending:
            link.click()
            page.wait_for_function("()=>{const d=document.querySelector('dialog[data-player-transfer=backup]');return d.querySelector('[role=status]').textContent!==''&&!d.querySelector('.nd-msg-buttons button').disabled;}", timeout=30000)
            if said_line.inner_text() == english['transfer.ready']: link.click()
        name = pending.value.suggested_filename; archive = Path(pending.value.path()).read_bytes()
        assert re.fullmatch(r'oddballz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip', name), name
        with zipfile.ZipFile(bytes_io.BytesIO(archive)) as packed:
            members = packed.namelist(); listed = json.loads(packed.read('backup.json'))
            saved = json.loads(packed.read('Oddballz/Game/saved.json')); kept = json.loads(packed.read('Oddballz/Settings/storage.json'))
            assert packed.read('Oddballz/Songs/Check Song.wav') == wave, 'the backup holds the song as its file'
        assert members[0] == 'backup.json' and 'Oddballz/Songs/Check Song.wav' in members and all(member == 'backup.json' or member.startswith('Oddballz/') for member in members), members
        assert not [member for member in members if member.startswith('Oddballz/Photos/')], members
        assert (listed['format'], listed['version'], listed['photos']) == ('oddballz-player-backup', 1, []), listed
        assert listed['songs'] == [{'id': hashlib.sha256(wave).hexdigest(), 'path': 'songs\\Check Song.wav', 'size': len(wave), 'ctime': listed['songs'][0]['ctime'], 'mtime': listed['songs'][0]['mtime']}], listed['songs']
        assert (saved['format'], saved['version']) == ('oddballz-saved-rows', 1) and {'id': 'egg-notes/CHECK', 'text': 'kept by the check'} in saved['rows'], saved
        assert len(saved['rows']) == listed['game']['rows'] and ['oddballz.check-backup', 'kept'] in kept['entries'], (listed, kept)
        assert 'oddballz.backup-reminder-started' not in [entry[0] for entry in kept['entries']], 'the reminder\'s countdown stamp is this browser\'s own'
        assert page.evaluate(ODDBALLZ_DATABASES) == ['oddballz.game.v1', 'oddballz.local-files.v1'], 'a backup makes no database'
        assert link.inner_text() == 'Download' and transfer.locator('.nd-msg-buttons > *').count() == 1, 'Download is the one bottom button'
        # Petz 5's choice of the game the download is made for: Reframed (the backup above) or Original, the files for
        # the original Oddballz (no backup.json; the song in songs/, each egg with saved values as its .INI beside its
        # egg), which says it is no backup and lists what it left out. Then Reframed again.
        choice = transfer.locator('label[data-export-target] select')
        assert choice.evaluate('s=>[s.value,[...s.options].map(o=>o.textContent)]') == ['reframed', ['Reframed', 'Original']]
        choice.select_option('original')
        assert 'not a backup' in transfer.inner_text() and page.evaluate("()=>localStorage.getItem('oddballz.export-target')") == 'original'
        with page.expect_download(timeout=30000) as pending:
            link.click()
            page.wait_for_function("()=>{const d=document.querySelector('dialog[data-player-transfer=backup]');return d.querySelector('[role=status]').textContent!==''&&!d.querySelector('.nd-msg-buttons button').disabled;}", timeout=30000)
            if said_line.inner_text().endswith(english['transfer.press']): link.click()
        files_name = pending.value.suggested_filename; files = Path(pending.value.path()).read_bytes()
        assert re.fullmatch(r'oddballz-original-files-\d{8}T\d{6}\.\d{3}Z\.zip', files_name), files_name
        with zipfile.ZipFile(bytes_io.BytesIO(files)) as packed:
            given = packed.namelist()
            assert packed.read('songs/Check Song.wav') == wave, 'the song as its file, in the songs folder of the original'
            for member in given:
                if member.startswith('EGGZ/'): assert member.endswith('.INI') and packed.read(member).startswith(b'[ODDBALLZ]\r\n'), member
        assert 'backup.json' not in given and all(member.startswith(('EGGZ/', 'songs/')) for member in given), given
        assert 'Left out' in transfer.inner_text(), transfer.inner_text()
        assert page.evaluate(ODDBALLZ_DATABASES) == ['oddballz.game.v1', 'oddballz.local-files.v1'], 'the files for the original make no database'
        choice.select_option('reframed'); assert page.evaluate("()=>localStorage.getItem('oddballz.export-target')") is None
        transfer.get_by_role('button', name='Close', exact=True).click(); transfer.wait_for(state='hidden', timeout=10000)
        assert not errors, errors
        # The browser's data is lost: everything of Oddballz is deleted from another page of the site.
        page.goto(origin + '/api/runtime-config')
        page.evaluate("""async()=>{
          for(const {name} of await indexedDB.databases())if(name.startsWith('oddballz.'))await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);});
          for(const key of Object.keys(localStorage))if(key.startsWith('oddballz.'))localStorage.removeItem(key);}""")
        assert page.evaluate(ODDBALLZ_DATABASES) == []
        # Restore, from the page before its start: the archive is checked, the stores are written, the page loads again.
        page.goto(origin + '/oddballz/'); page.wait_for_function(ready)
        assert 'oddballz.local-files.v1' not in page.evaluate(ODDBALLZ_DATABASES)
        menu_heading(page, 'file').click(timeout=5000); menu_row(page, 61605).click(timeout=5000)
        transfer = page.locator('dialog[data-player-transfer="restore"]'); transfer.wait_for(state='visible', timeout=10000)
        assert page.evaluate("()=>document.querySelector('dialog[data-player-transfer]').matches(':modal')"), 'before the start the window is modal, over the start button, as on the Petz 5 page'
        transfer.locator('input[type=file]').set_input_files({'name': name, 'mimeType': 'application/zip', 'buffer': archive})
        with page.expect_navigation(timeout=60000):
            transfer.locator('button').filter(has_text=re.compile('^Restore and reload$')).click()
        page.wait_for_function(ready)
        assert page.evaluate(ODDBALLZ_DATABASES) == ['oddballz.game.v1', 'oddballz.local-files.v1'], 'a restore makes the databases it fills, and no other'
        state = page.evaluate(BACKUP_STATE)
        assert state == {'note': 'kept by the check', 'songs': [['songs\\check song.wav', 'Check Song.wav', hashlib.sha256(wave).hexdigest(), len(wave)]], 'kept': 'kept', 'notice': None}, state
        assert not errors, errors
        if out: page.screenshot(path=str(out / 'local-files-backup.png'))
        return {'members': members, 'rows': len(saved['rows']), 'profile': profile, 'archiveBytes': len(archive)}
    finally:
        context.close()


def several_creatures(browser, origin, folder, manifest, out):
    """Several creatures out together (web/oddballz/units.js): two eggs taken one after the other hatch side by side,
    both are drawn and named in the title, the Photo window's Take Next and Take All are live, a reload finds both in
    their eggs in the crate, five eggs can be out and a sixth stays in the crate."""
    eggs = {egg['code']: egg for egg in manifest['eggs']}
    order = ['HK', 'QP', 'AN', 'WA', 'DI', 'AE']
    assert all(eggs[code]['tray'] == 1 for code in order), [eggs[code] for code in order]
    context = browser.new_context(**SIZES['desktop'], timezone_id='UTC')
    context.add_init_script(TIMER_SPEED)
    page = None
    problems = []
    try:
        page = context.new_page()
        page.on('pageerror', lambda error: problems.append(str(error)))
        page.clock.install(time='2026-11-18T12:05:00Z')
        geometry = {}

        def start():
            page.wait_for_function(DRAWN, timeout=120000)
            paused(page)
            look = page.evaluate(LOOK)
            geometry['size'] = shown(look, 'several creatures')
            geometry['rect'] = look['rect']
            geometry['shelf'] = tuple(map(int, look['shelf'].split(',')))
            return look

        def move(x, y):
            left, top, css_w, css_h = geometry['rect']
            width, height = geometry['size']
            page.mouse.move(left + (x + .5) * css_w / width, top + (y + .5) * css_h / height)
            assert page.evaluate(DATA)['pointer'] == f'{x},{y}'

        def advance():
            before = page.evaluate(UPDATES)
            for _ in range(12):
                page.clock.run_for(8)
                if page.evaluate(UPDATES) > before:
                    return
            raise AssertionError(('several creatures', 'stage stopped', before, problems))

        def out_eggs():
            return [part.split(':')[1] for part in page.evaluate(DATA).get('out', '').split()]

        def drawn():
            return {part.split(':')[0]: tuple(map(int, part.split(':')[1].split(',')))
                    for part in page.evaluate(DATA).get('creatures', '').split()}

        def take(code, drop):
            sx, sy = geometry['shelf']
            # Left of the shelf: an egg let go above the shelf's funnel would fall into it and go home.
            assert drop[0] < sx - 20, (drop, geometry['shelf'])
            dx, dy = shelf_frame_middle(folder, 'Egg' + 'ABCDEFGHIJKL'[eggs[code]['slot'] - 1])
            move(sx + dx, sy + dy); advance()
            page.mouse.down(); advance()
            move(*drop); advance(); advance()
            page.mouse.up(); advance()

        def wait_drawn(codes, limit=900):
            for _ in range(limit):
                assert not problems, problems
                seen = drawn()
                if all(code in seen for code in codes):
                    return seen
                advance()
            raise AssertionError(('not hatched', codes, page.evaluate(DATA)))

        page.goto(origin + '/oddballz/'); enter(page)
        first = start()
        width, height = geometry['size']
        assert first['states'] == '28,84' and not first['egg'], first
        empty_title = page.title()
        drops = [(500, 360), (240, 360), (370, 220), (620, 220), (120, 220)]
        take('HK', drops[0])
        assert out_eggs() == ['HK'], page.evaluate(DATA)
        wait_drawn(['HK'])
        one_title = page.title()
        # A second egg while the first creature plays: it comes out and hatches beside it.
        take('QP', drops[1])
        assert out_eggs() == ['HK', 'QP'], page.evaluate(DATA)
        seen = wait_drawn(['HK', 'QP'])
        for code, (x0, y0, x1, y1) in seen.items():
            assert x1 > x0 and y1 > y0 and max(x0, 0) < min(x1, width) and max(y0, 0) < min(y1, height), (code, seen)
        both_title = page.title()
        assert both_title not in (empty_title, one_title) and both_title.startswith('Oddballz Playpen: '), (empty_title, one_title, both_title)
        names = [eggs[code].get('name') for code in ('HK', 'QP')]
        if all(names):
            assert both_title == 'Oddballz Playpen: ' + ', '.join(names), (both_title, names)
        if out:
            page.screenshot(path=str(out / 'several-two-out.png'))
        # The camera: with two out, Take Next and Take All are live; Take All's photo holds both.
        sx, sy = geometry['shelf']
        dx, dy = shelf_frame_middle(folder, 'Shlf_Button4A')
        move(sx + dx, sy + dy); advance()
        page.mouse.down(); advance()
        page.mouse.up(); advance()
        dialog = page.locator('#odd-photo-dialog')
        dialog.wait_for(state='visible', timeout=10000)
        size = "d=>{const c=d.querySelector('#odd-photo-preview');return [c.width,c.height];}"
        single = dialog.evaluate(size)
        assert dialog.locator('#odd-photo-next').is_enabled() and dialog.locator('#odd-photo-all').is_enabled()
        dialog.locator('#odd-photo-all').click()
        together = dialog.evaluate(size)
        boxes = drawn()
        span = (max(box[2] for box in boxes.values()) - min(box[0] for box in boxes.values()),
                max(box[3] for box in boxes.values()) - min(box[1] for box in boxes.values()))
        assert together[0] >= span[0] and together[1] >= span[1] and together[0] * together[1] > single[0] * single[1], (single, together, boxes)
        dialog.locator('#odd-photo-next').click()
        other = dialog.evaluate(size)
        assert other[0] * other[1] < together[0] * together[1], (other, together)
        if out:
            page.screenshot(path=str(out / 'several-photo.png'))
        page.keyboard.press('Escape')
        dialog.wait_for(state='hidden', timeout=10000)
        assert not problems, problems
        # A reload: both are in their eggs in the crate again.
        page.clock.resume()
        page.reload(); enter(page)
        restored = start()
        assert not restored['egg'] and not restored['creature'] and restored['states'] == '28,84', restored
        assert out_eggs() == [] and drawn() == {} and page.title() == empty_title, (page.evaluate(DATA), page.title())
        # Five eggs out, one after the other; the sixth stays in the crate.
        for code, drop in zip(order[:5], drops):
            take(code, drop)
        assert out_eggs() == order[:5], page.evaluate(DATA)
        sx, sy = geometry['shelf']
        dx, dy = shelf_frame_middle(folder, 'Egg' + 'ABCDEFGHIJKL'[eggs[order[5]]['slot'] - 1])
        move(sx + dx, sy + dy); advance()
        page.mouse.down(); advance()
        move(500, 120); advance()
        page.mouse.up(); advance()
        assert out_eggs() == order[:5], ('the sixth egg left the crate', page.evaluate(DATA))
        # The two that were out before the reload hatch again from what was kept for them.
        again = wait_drawn(['HK', 'QP'])
        assert not problems, problems
        if out:
            page.screenshot(path=str(out / 'several-five-out.png'))
        five = out_eggs()
        # Egg copies (web/oddballz/egg-copies.js). File > File Manager > Egg Profiles: Copy Egg makes a second Honker
        # egg, which lies in the first free slot after the installed eggs. The window is used on the browser's own time.
        import re
        honker = eggs['HK']['name']
        last = max(manifest['eggs'], key=lambda egg: (egg['tray'], egg['slot']))
        copy_tray, copy_slot = (last['tray'], last['slot'] + 1) if last['slot'] < 12 else (last['tray'] + 1, 1)
        copy_rows = [f'slider/{copy_tray}/{copy_slot - 1}', f'egg-name/{copy_tray}/{copy_slot - 1}']
        saved_keys = """async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('oddballz.game.v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
          try{return await new Promise((resolve,reject)=>{const store=db.transaction('records').objectStore('records'),keys=store.getAllKeys(),list=store.get('toy/203');
            list.onsuccess=()=>resolve({keys:keys.result,copies:list.result?.value??null});list.onerror=keys.onerror=()=>reject(list.error??keys.error);});}finally{db.close();}}"""

        def local_files():
            choose_menu_command(page, 'file', 61601)
            window = page.locator('[data-browser-options="local-files"]'); window.wait_for(state='visible', timeout=10000)
            window.locator('[data-local-files-folder="profiles"]').click()
            tool = lambda label: window.locator('[data-local-files-toolbar] button').filter(has_text=re.compile('^' + re.escape(label) + '$'))
            row = lambda text: window.locator('[data-local-files-list] [data-local-files-row]').filter(has_text=text)
            return window, tool, row, window.locator('[data-local-files-status]')

        page.clock.resume()
        page.reload(); enter(page)
        start(); page.clock.resume()
        assert out_eggs() == [], page.evaluate(DATA)
        window, tool, row, status = local_files()
        assert row('(copy').count() == 0 and page.evaluate(saved_keys)['copies'] is None
        row(honker).first.click()
        assert tool('Delete').is_disabled(), "the game's own egg can be deleted"
        tool('Copy Egg').click()
        row('(copy 1)').wait_for(state='visible', timeout=10000)
        assert row('(copy 1)').get_attribute('data-local-files-row') == honker + ' (copy 1)', row('(copy 1)').get_attribute('data-local-files-row')
        assert f'Another {honker} egg is in egg tray {copy_tray} now' in status.text_content(), status.text_content()
        assert row('(copy 1)').get_attribute('aria-selected') == 'true' and tool('Delete').is_enabled()
        assert page.evaluate(saved_keys)['copies'] == f'HK~1@{copy_tray}/{copy_slot}', page.evaluate(saved_keys)
        if out:
            page.screenshot(path=str(out / 'several-copy-egg.png'))
        window.get_by_role('button', name='Close window', exact=True).click(); window.wait_for(state='hidden', timeout=10000)  # the caption's X
        assert not problems, problems
        # A reload: the copy is in the crate. Both Honker eggs come out, the copy from its own tray and slot.
        page.reload(); enter(page)
        start()

        def take_slot(tray, slot, drop):
            sx, sy = geometry['shelf']
            assert drop[0] < sx - 20, (drop, geometry['shelf'])
            for frame in ['EgCr_Button1A'] * (tray - 1) + ['Egg' + 'ABCDEFGHIJKL'[slot - 1]]:
                dx, dy = shelf_frame_middle(folder, frame)
                move(sx + dx, sy + dy); advance()
                page.mouse.down(); advance()
                if frame == 'EgCr_Button1A':
                    page.mouse.up(); advance(); advance()
            move(*drop); advance(); advance()
            page.mouse.up(); advance()

        take('HK', drops[0])
        take_slot(copy_tray, copy_slot, drops[1])
        both_out = f"{eggs['HK']['tray']}/{eggs['HK']['slot'] - 1}:HK {copy_tray}/{copy_slot - 1}:HK"
        assert page.evaluate(DATA).get('out') == both_out, (both_out, page.evaluate(DATA))
        for _ in range(900):
            assert not problems, problems
            twins = page.evaluate(DATA).get('creatures', '').split()
            if len(twins) == 2:
                break
            advance()
        else:
            raise AssertionError(('the two Honkers did not hatch', page.evaluate(DATA)))
        assert all(part.startswith('HK:') for part in twins), twins
        assert page.title() == f'Oddballz Playpen: {honker}, {honker}', page.title()
        # Each is named on its own Egg Info page: the installed egg's page opens first, the copy's is the last egg page.
        book = page.locator('#egg-info-dialog')
        breed, name = book.locator('#egg-info-breed'), book.locator('#egg-info-name')

        def open_info():
            page.evaluate("()=>document.getElementById('oddballz-get-info').click()")
            book.locator('#egg-info-fields').wait_for(state='visible', timeout=10000)
            assert breed.inner_text() == honker, breed.inner_text()

        open_info()
        assert name.input_value() == '', name.input_value()
        name.fill('First')
        book.locator('#egg-info-ok').click(); book.wait_for(state='hidden', timeout=10000)
        open_info()
        assert name.input_value() == 'First', name.input_value()
        for _ in range(20):
            book.locator('#egg-info-prev').press('Enter')
            if breed.is_visible() and breed.inner_text() == honker and name.input_value() == '':
                break
        else:
            raise AssertionError(('the copy has no Egg Info page of its own', breed.text_content(), problems))
        name.fill('Twin')
        book.locator('#egg-info-ok').click(); book.wait_for(state='hidden', timeout=10000)
        assert page.title() == 'Oddballz Playpen: First, Twin', page.title()
        # General Options' Draw name tags on Oddballz: each of the two has its tag.
        tags = "()=>{const layer=document.querySelector('canvas[data-name-tags]');return [document.getElementById('odd-general-name-tags').checked,layer?!layer.hidden:false];}"
        assert page.evaluate(tags) == [False, False] and 'tags' not in page.evaluate(DATA), (page.evaluate(tags), page.evaluate(DATA))
        assert general_option(page, 'odd-general-name-tags', True) is True
        advance()
        assert page.evaluate(tags) == [True, True], page.evaluate(tags)
        assert sorted(page.evaluate(DATA).get('tags', '').split('\n')) == ['First', 'Twin'], page.evaluate(DATA)
        if out:
            page.screenshot(path=str(out / 'several-copy-name-tags.png'))
        assert general_option(page, 'odd-general-name-tags', False) is False
        advance()
        assert page.evaluate(tags) == [False, False] and 'tags' not in page.evaluate(DATA), (page.evaluate(tags), page.evaluate(DATA))
        assert not problems, problems
        # A reload: the copy's values and name are rows of its own slot. Deleted in Egg Profiles, the copy is gone
        # with them; the installed Honker keeps its name.
        page.clock.resume()
        page.reload(); enter(page)
        start(); page.clock.resume()
        kept = page.evaluate(saved_keys)
        assert all(key in kept['keys'] for key in copy_rows) and kept['copies'] == f'HK~1@{copy_tray}/{copy_slot}', kept
        window, tool, row, status = local_files()
        row('"First" the ' + honker).first.wait_for(state='visible', timeout=10000)
        assert row('(copy 1)').get_attribute('data-local-files-row') == f'"Twin" the {honker} (copy 1)', row('(copy 1)').get_attribute('data-local-files-row')
        row('(copy 1)').click()
        tool('Delete').click()
        question = window.locator('[data-local-files-confirm]')
        assert 'This copy of the egg goes for good' in question.text_content(), question.text_content()
        question.locator('button').first.click()
        row('(copy 1)').wait_for(state='detached', timeout=10000)
        assert 'was deleted with everything it had saved' in status.text_content(), status.text_content()
        after = page.evaluate(saved_keys)
        gone = copy_rows + ['brain/HK~1', 'paint/HK~1', 'egg-notes/eggz/HK~1', 'toy/203']
        assert after['copies'] is None and not [key for key in after['keys'] if key in gone or key.startswith('paint/HK~1/')], after
        assert f"egg-name/{eggs['HK']['tray']}/{eggs['HK']['slot'] - 1}" in after['keys'], after
        window.get_by_role('button', name='Close window', exact=True).click(); window.wait_for(state='hidden', timeout=10000)  # the caption's X
        assert not problems, problems
        return {'two': {'title': both_title, 'creatures': seen}, 'photo': {'one': single, 'all': together, 'next': other},
                'reload': {'title': empty_title}, 'five': five, 'again': sorted(again),
                'copy': {'slot': [copy_tray, copy_slot], 'out': both_out, 'creatures': twins, 'rows': copy_rows}}
    except Exception as error:
        capture_failure(page, out, 'several-creatures', error)
        raise
    finally:
        context.close()


def toy_copies(browser, origin, folder, out):
    """Copies of the Shelf's toys (web/oddballz/toy-copies.js): a toy taken leaves its slot empty for the wait and the
    slot then offers it again; a press there gives a second one; one put back is taken again; two Pop Boxes have
    the one window, which goes to the box clicked; after a reload every toy left out stands in the playpen."""
    context = browser.new_context(**SIZES['desktop'], timezone_id='UTC')
    context.add_init_script(TIMER_SPEED)
    page = None
    problems = []
    try:
        page = context.new_page()
        page.on('pageerror', lambda error: problems.append(str(error)))
        page.clock.install(time='2026-11-18T12:05:00Z')
        geometry = {}

        def start():
            page.wait_for_function(DRAWN, timeout=120000)
            paused(page)
            look = page.evaluate(LOOK)
            geometry['size'] = shown(look, 'toy copies')
            geometry['rect'] = look['rect']
            geometry['shelf'] = tuple(map(int, look['shelf'].split(',')))
            return look

        def move(x, y):
            left, top, css_w, css_h = geometry['rect']
            width, height = geometry['size']
            page.mouse.move(left + (x + .5) * css_w / width, top + (y + .5) * css_h / height)
            assert page.evaluate(DATA)['pointer'] == f'{x},{y}'

        def advance(times=1):
            for _ in range(times):
                before = page.evaluate(UPDATES)
                for _ in range(12):
                    page.clock.run_for(8)
                    if page.evaluate(UPDATES) > before:
                        break
                else:
                    raise AssertionError(('toy copies', 'stage stopped', before, problems))

        def toys(kind):
            """The middles of the toys of one type that stand in the playpen or are in the hand, the first made first."""
            found = []
            for part in page.evaluate(DATA).get('toys', '').split():
                name, place = part.split(':')
                if int(name) == kind:
                    found.append(tuple(map(int, place.split(','))))
            return found

        def offered(slot):
            return page.evaluate(DATA).get('toySlots', '')[slot:slot + 1] == '1'

        def slot_point(name):
            sx, sy = geometry['shelf']
            dx, dy = shelf_frame_middle(folder, name)
            return sx + dx, sy + dy

        def carry(start_point, end_point):
            move(*start_point); advance()
            page.mouse.down(); advance()
            move(*end_point); advance(2)
            page.mouse.up(); advance()

        def click(x, y):
            move(x, y); advance()
            page.mouse.down(); advance()
            page.mouse.up(); advance(2)

        kept_toys = """async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('oddballz.game.v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
          try{return await new Promise((resolve,reject)=>{const row=db.transaction('records').objectStore('records').get('toy/201');
            row.onsuccess=()=>resolve(row.result?.value??null);row.onerror=()=>reject(row.error);});}finally{db.close();}}"""

        page.goto(origin + '/oddballz/'); enter(page)
        start()
        sx, sy = geometry['shelf']
        ball, box = 17, 20
        ball_slot, box_slot = 1, 4
        assert offered(ball_slot) and offered(box_slot) and toys(ball) == [] and toys(box) == [], page.evaluate(DATA)
        # A Seismo-Ball out: its slot is empty while it waits, then shows the toy again with the ball still out.
        carry(slot_point('BallA'), (300, 330))
        assert len(toys(ball)) == 1 and not offered(ball_slot), page.evaluate(DATA)
        advance(30)
        assert len(toys(ball)) == 1 and offered(ball_slot), page.evaluate(DATA)
        if out:
            page.screenshot(path=str(out / 'toy-copies-offered.png'))
        # A press on the offering slot gives a second ball.
        carry(slot_point('BallA'), (480, 330))
        assert len(toys(ball)) == 2, page.evaluate(DATA)
        advance(30)
        # The second ball put back in the Shelf, and taken out again.
        carry(toys(ball)[1], slot_point('BallA'))
        assert len(toys(ball)) == 1, page.evaluate(DATA)
        advance(30)
        assert offered(ball_slot), page.evaluate(DATA)
        carry(slot_point('BallA'), (480, 330))
        assert len(toys(ball)) == 2, page.evaluate(DATA)
        # Two Pop Boxes, left of where the window opens.
        carry(slot_point('JackA'), (140, 620))
        assert len(toys(box)) == 1, page.evaluate(DATA)
        advance(30)
        assert offered(box_slot), page.evaluate(DATA)
        carry(slot_point('JackA'), (330, 620))
        advance(10)
        boxes = toys(box)
        assert len(boxes) == 2, page.evaluate(DATA)
        if out:
            page.screenshot(path=str(out / 'toy-copies-two-boxes.png'))
        # A click on a box opens the window for it; a click on the other moves it there; on its own box it stays.
        window = page.locator('[data-jukebox]')
        click(boxes[0][0], boxes[0][1] + 8)
        window.wait_for(state='visible', timeout=10000); advance()
        first = page.evaluate(DATA).get('popBox')
        click(toys(box)[1][0], toys(box)[1][1] + 8)
        window.wait_for(state='visible', timeout=10000); advance()
        second = page.evaluate(DATA).get('popBox')
        assert (first, second) == ('0', '1'), (first, second, page.evaluate(DATA))
        click(toys(box)[1][0], toys(box)[1][1] + 8)
        advance()
        assert page.evaluate(DATA).get('popBox') == '1' and window.count() == 1, page.evaluate(DATA)
        if out:
            page.screenshot(path=str(out / 'toy-copies-window.png'))
        assert not problems, problems
        # The page keeps the toys left out with its checkpoint every 60 seconds; then a reload stands all four again.
        page.clock.run_for(61000)
        row = page.evaluate(kept_toys)
        assert row is not None and row[0::4] == [ball, ball, box, box], row
        page.clock.resume()
        page.reload(); enter(page)
        start()
        after = page.evaluate(DATA)
        assert len(toys(ball)) == 2 and len(toys(box)) == 2, after
        assert offered(ball_slot) and offered(box_slot), after
        if out:
            page.screenshot(path=str(out / 'toy-copies-reloaded.png'))
        assert not problems, problems
        return {'balls': toys(ball), 'boxes': toys(box), 'window': [first, second], 'kept': row}
    except Exception as error:
        capture_failure(page, out, 'toy-copies', error)
        raise
    finally:
        context.close()


def run_browser_scopes(scopes):
    failures = []
    for label, check in scopes:
        try:
            evidence = check()
        except Exception as error:
            error.add_note(label)
            failures.append(error)
            print(f'{label} failed: {error}', file=sys.stderr, flush=True)
        else:
            print(json.dumps({label:evidence}), flush=True)
    if len(failures) == 1:
        raise failures[0]
    if failures:
        raise ExceptionGroup('Oddballz browser checks failed', failures)


def check_modern_browsers(p, args, origin, folder, manifest, result):
    assert manifest.get('stageContents') == 1, 'modern Grub Jar check needs stageContents=1'
    chromium = None
    def desktop_browser():
        nonlocal chromium
        if chromium is None or not chromium.is_connected():
            chromium = p.chromium.launch(channel=args.browser, headless=True)
        return chromium

    def retail():
        browser = desktop_browser()
        result['grubJar'] = modern_grub(browser, origin, folder, manifest, args.out)
        for code, key in [('DI', 'dynaroo'), ('HK', 'honker')]:
            # Grinnz is recalled against the named Honker in the same profile.
            result[key] = modern_hatch(browser, origin, folder, manifest, args.out, code, code == 'HK')
            if code == 'HK':
                result['grinnz'] = result[key].pop('grinnz')
        zott = next(egg for egg in manifest['eggs'] if egg['code'] == 'AN')
        assert zott['tray'] == 1
        result['phoneWalretReturn'] = phone_walret_return(browser, origin, args.out,
            shelf_frame_middle(folder, 'Egg' + 'ABCDEFGHIJKL'[zott['slot'] - 1]))
        result['walretProfile'] = durable_walret(browser, origin, args.out,
            jar_middle=shelf_frame_middle(folder, 'GJarA'), info_middle=shelf_frame_middle(folder, 'Shlf_Button1A'))
        for code in ('NV', 'SM', 'DA', 'PF', 'JE'):
            result[DOWNLOAD_SLOTS[code][0].lower()] = hatch_installed_egg(browser, origin, folder, args.out, code)
        return list(result)

    def tap(browser, label):
        data = phone_info_tap(browser, origin, shelf_frame_middle(folder,'Shlf_Button1A'), manifest['files']['cursors']['file'], label, args.out,
                              ball_middle=shelf_frame_middle(folder,'BallA') if 'Chromium' in label else None,
                              camera_middle=shelf_frame_middle(folder,'Shlf_Button4A') if manifest.get('stageContents') else None)
        if manifest.get('stageContents'):
            assert data['emptyCameraNotice'], data
        if 'Chromium' in label:
            assert data.get('roboPogoFollowReload') == {'saved':2, 'restored':2}, data
        result.setdefault('infoTap', []).append(data)
        return data

    def webkit_tap():
        browser = p.webkit.launch(headless=True)
        try:
            return tap(browser,'Playwright WebKit phone emulation')
        finally:
            browser.close()

    try:
        scopes = []
        if args.touch_info:
            scopes.extend([('Chromium single tap',lambda: tap(desktop_browser(),'Chromium phone emulation')),
                           ('WebKit single tap',webkit_tap)])
        scopes.append(('Welcome page',lambda: result.setdefault('welcome', welcome_page(desktop_browser(), origin, args.out))))
        scopes.append(('File Manager and backup',lambda: result.setdefault('localFilesBackup', local_files_backup(desktop_browser(), origin, args.out))))
        scopes.append(('Window grips',lambda: result.setdefault('windowGrips', window_grips(desktop_browser(), origin, args.out))))
        scopes.append(('Retail hatching and return',retail))
        scopes.append(('Several creatures out',lambda: result.setdefault('severalCreatures', several_creatures(desktop_browser(), origin, folder, manifest, args.out))))
        scopes.append(('Toy copies',lambda: result.setdefault('toyCopies', toy_copies(desktop_browser(), origin, folder, args.out))))
        try:
            run_browser_scopes(scopes)
        except Exception:
            print(json.dumps({'completed':result}), flush=True)
            raise
        print(json.dumps(result), flush=True)
    finally:
        if chromium is not None:
            chromium.close()


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--server', choices=['development', 'production'], default='development')
    parser.add_argument('--browser', choices=['msedge', 'chromium'], default='msedge',
                        help='use Microsoft Edge (default) or Playwright Chromium')
    parser.add_argument('--out', type=Path, help='a folder for screenshots')
    parser.add_argument('--include-food', action='store_true', help='check the modern Grub Jar, Dynaroo, Honker and the six added eggs in a food-enabled desktop playpen')
    parser.add_argument('--touch-info', action='store_true', help='also check one native tap with Chromium and Playwright WebKit phone emulation')
    args = parser.parse_args()
    if args.touch_info and (not args.include_food or args.browser != 'chromium'):
        parser.error('--touch-info requires --include-food --browser chromium')
    if not (TREE_ROOT / 'index.json').is_file(): sys.exit('needs the Oddballz asset tree (resources/oddballz/)')
    if args.out: args.out.mkdir(parents=True, exist_ok=True)
    scratch = tempfile.TemporaryDirectory(); root = Path(scratch.name)
    folder = root / 'oddballz-bundle'
    # As the command line writes the served bundle: with the Photo window's pictures where their shared folder is in
    # the checkout (one without it gets a bundle without them, and the Photo window's fallback is what is checked).
    photo_tree = PHOTO_TREE if args.include_food and (PHOTO_TREE / 'index.json').is_file() else None
    manifest = bundle(TREE_ROOT, folder, include_food=args.include_food, packets=True, photo_tree=photo_tree)
    server = serve(root, folder, args.server == 'production'); origin = f'http://127.0.0.1:{server.server_port}'
    result = {'server': args.server, 'sizes': {}, 'hands': {}}
    try:
        with sync_playwright() as p:
            if args.include_food:
                check_modern_browsers(p,args,origin,folder,manifest,result)
                return
            browser = p.chromium.launch(channel=args.browser, headless=True)
            try:
                result['welcome'] = welcome_page(browser, origin, args.out)
                result['localFilesBackup'] = local_files_backup(browser, origin, args.out)
                result['windowGrips'] = window_grips(browser, origin, args.out, about=manifest.get('stageContents') == 1)
                seen, inputs, tray_ink = {}, {}, {}
                for name, options in SIZES.items():
                    context = browser.new_context(**options, timezone_id='UTC'); context.add_init_script(TIMER_SPEED); page = context.new_page(); problems = []
                    page.on('pageerror', lambda error: problems.append(str(error)))
                    page.on('console', lambda message: problems.append(message.text) if message.type == 'error' else None)
                    page.clock.install(time=LEGACY_CIVIL_TIME)
                    if name == 'phone-sideways':
                        page.add_init_script("""window.shelfAudio={contexts:[],started:[]};
                          window.AudioContext=class extends AudioContext{constructor(...a){super(...a);window.shelfAudio.contexts.push(this);}};
                          const start=AudioBufferSourceNode.prototype.start;
                          AudioBufferSourceNode.prototype.start=function(...args){
                            const result=start.apply(this,args),buffer=this.buffer;
                            const pcm=Uint8Array.from(buffer.getChannelData(0),s=>Math.round(s*128+128));
                            window.shelfAudio.started.push(crypto.subtle.digest('SHA-256',pcm).then(digest=>
                              [buffer.sampleRate,Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')]));
                            return result;
                          };""")
                    page.goto(origin + '/oddballz/'); enter(page); page.wait_for_function(DRAWN, timeout=120000)
                    page.wait_for_function("()=>{const d=document.getElementById('oddballz-window').dataset;return d.storage==='ready'||d.storageNotice!==undefined;}")
                    paused(page)
                    tray_ink[name] = tray_one_glyph(page)
                    look = page.evaluate(LOOK); shown(look, name); looks = seen[name] = [dict(look, what='first')]; inputs[name] = []
                    # A first start: no creature out, no egg out, the eggs' label, the pointing hand.
                    assert look['updates'] is not None and look['creature'] is None and look['egg'] is None and look['states'] == '28,84', look
                    assert look['label'] == 'The Oddballz playpen: drag an egg out of the crate on the shelf to hatch it' and look['cursor'] == '1000', look
                    if args.out: page.screenshot(path=str(args.out / f'fill-{name}.png'))
                    if name == 'desktop':
                        page.evaluate("""()=>{const c=document.getElementById('oddballz-playpen');
                          window.profileBackground=c.getContext('2d').getImageData(0,0,c.width,c.height).data;}""")
                    if name in CARRY: hands(page, name, inputs[name], looks, args.out)
                    if name == 'phone-sideways': funnel(page, folder, inputs[name], looks, args.out)
                    if name == 'desktop':
                        # The window changes size while the clock is paused.
                        for n, (width, height) in enumerate(RESIZES, 1):
                            page.set_viewport_size({'width': width, 'height': height}); settle(page, [width, height])
                            moment = page.evaluate(LOOK); shown(moment, f'resized {width}x{height}'); looks.append(dict(moment, what='resized'))
                            if args.out: page.screenshot(path=str(args.out / f'fill-resize-{n}.png'))
                        page.set_viewport_size(options['viewport'])
                        settle(page, [options['viewport']['width'], options['viewport']['height']])
                        stage = page.evaluate(LOOK)
                        assert stage['size'] == look['size'] and stage['egg'] == 'WA' and stage['creature'], stage
                        sx, sy = map(int, stage['shelf'].split(','))
                        def move(x, y):
                            page.mouse.move(*playpen_client_point(stage, x, y))
                        result['legacyWalretReturn'] = return_visible_creature(
                            page, move, lambda: one_update(page), (sx + 40, sy - 80), 'WA')
                        page.locator('#egg-name-dialog').wait_for(state='visible', timeout=10000)
                    assert not problems, (name, problems)
                    context.close()
            finally:
                browser.close()
        # Node draws the same stages from the same bundle with the same inputs at the same updates, with the bundle's
        # brain defaults as the page loads them (brain: tests/oddballz/oddballz_stage_pins.mjs).
        names = list(SIZES)
        runs = []
        for name in names:
            sizes, look_at = [], []
            for look in seen[name]:
                if look['size'] not in sizes: sizes.append(look['size'])
                look_at.append([sizes.index(look['size']), look['updates']])
            runs.append({'startupSeed': seen[name][0]['startupSeed'], 'sizes': sizes, 'inputs': inputs[name], 'looks': look_at, 'trayOneGlyph': tray_ink[name],
                         'brain': True})
        expected = pins(folder, runs)
        for name, run in zip(names, expected):
            looks = seen[name]
            for look, want in zip(looks, run['steps'], strict=True):
                what = (name, look['what'])
                assert want['stage'] == look['size'] and f"{want['shelf'][0]},{want['shelf'][1]}" == look['shelf'] and want['sha256'] == look['sha256'], (what, want, look)
                assert (','.join(map(str, want['creature'])) if want['creature'] else None) == look['creature'] and want['updates'] == look['updates'], (what, want, look)
                assert (want['egg'], ','.join(map(str, want['states'])), str(want['cursor'])) == (look['egg'], look['states'], look['cursor']), (what, want, look)
            first = looks[0]
            result['sizes'][name] = {'view': first['view'], 'box': first['box'], 'stage': first['size'], 'zoom': first['zoom'], 'shelf': first['shelf'], 'updates': first['updates'],
                                     'shown': [round(v, 2) for v in first['rect']], 'sha256': first['sha256']}
            moments = [look for look in looks if look['what'] not in ('first', 'resized')]
            if moments:
                result['hands'][name] = {'inputs': len(inputs[name]), 'moments': [{'what': m['what'], 'updates': m['updates'], 'egg': m['egg'], 'states': m['states'], 'cursor': m['cursor'],
                                                                                   'creature': m['creature'], 'sha256': m['sha256']} for m in moments]}
            if name == 'desktop':
                resized = [look for look in looks if look['what'] == 'resized']
                result['resized'] = [{'view': s['view'], 'stage': s['size'], 'shelf': s['shelf'], 'creature': s['creature'], 'updates': s['updates'], 'sha256': s['sha256']} for s in resized]
        print(json.dumps(result), flush=True)
    finally:
        server.shutdown(); server.server_close(); scratch.cleanup()


if __name__ == '__main__':
    main()
