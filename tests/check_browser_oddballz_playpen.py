"""The Oddballz playpen filling the page, in a browser, at several window sizes and while the window changes size, and
the hands: an egg taken out of the crate with the pointer, carried, let go, hatching, its creature out.

With the game chooser on and the Oddballz bundle written from the asset tree (assets-oddballz/) into a folder of this
run, /oddballz/ is opened at a desktop size (1280 by 800), a small window (400 by 320), a phone upright (390 by 844) and
sideways (844 by 390). The page's clock is Playwright's: it runs while the page loads and is paused once the playpen is
drawn, so that what is looked at belongs to one update (the canvas's data-updates). At each size: the stage is the
playpen box's size by the rule of web/oddballz/playpen.js (oddballzStageLayout: one stage pixel per CSS pixel, at least
375 by 300, scaled down to fit a smaller box), the canvas holds exactly that many pixels and is shown at the layout's
size in the middle of the box, sharp, the page does not scroll, and the canvas's bytes are the ones Node draws from the
same bundle for that stage at that update (tests/oddballz_stage_pins.mjs). A first start shows the eggs in their crate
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

--server production puts the production handler (deploy/server.py) in front; --out DIR keeps screenshots
(fill-<size>.png, fill-resize-<n>.png, hands-<size>-<moment>.png: egg-out, carried, dropped, hatching, out, later, and
funnel-<moment>.png: carried, falling, returned).
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import argparse, json, math, os, shutil, struct, subprocess, tempfile, threading, time
from types import SimpleNamespace
from unittest.mock import patch
from playwright.sync_api import sync_playwright
if not __package__: import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/browser_launch_guard.py)
os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the check (petz/runtime_config.py)
from deploy.server import GameServer, production_handler
from petz.crash_reports import CrashReportConfig
from petz.server import PetzHTTPServer, handler_for
from tools.oddballz_assets.bundle import bundle
from tools.oddballz_assets.tree import TREE_ROOT

SIZES = {'desktop': dict(viewport={'width': 1280, 'height': 800}),
         'small': dict(viewport={'width': 400, 'height': 320}),
         'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True),
         'phone-sideways': dict(viewport={'width': 844, 'height': 390}, device_scale_factor=3, is_mobile=True, has_touch=True)}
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
 const look={hidden:canvas.hidden,note:note.textContent,size:[canvas.width,canvas.height],stage:d.stage??null,zoom:d.zoom??null,shelf:d.shelf??null,creature:d.creature||null,background:d.background??null,
  updates:d.updates===undefined?null:Number(d.updates),frame:d.frame?Number(d.frame):null,egg:d.egg||null,states:d.states??null,cursor:d.cursor??null,pointer:d.pointer??null,label:canvas.getAttribute('aria-label'),
  box:[Math.floor(b.right)-Math.ceil(b.left),Math.floor(b.bottom)-Math.ceil(b.top)],boxRect:[b.left,b.top,b.width,b.height],rect:[r.left,r.top,r.width,r.height],rendering:getComputedStyle(canvas).imageRendering,
  view:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],status:document.getElementById('oddballz-status').textContent,sha256:null};
 if(data)look.sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(v=>v.toString(16).padStart(2,'0')).join('');
 return look;}"""
DRAWN = "()=>!document.getElementById('oddballz-playpen').hidden||document.getElementById('oddballz-playpen-note').textContent!==''"
UPDATES = "()=>Number(document.getElementById('oddballz-playpen').dataset.updates)"
DATA = "()=>({...document.getElementById('oddballz-playpen').dataset})"
# A touch pointer event on the canvas at a client place (Playwright's touchscreen only taps).
TOUCH = """([type,id,x,y])=>{const c=document.getElementById('oddballz-playpen');c.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:id===1,clientX:x,clientY:y,bubbles:true,cancelable:true}));}"""
# The page has taken a new window size: the canvas holds the stage the box now gives (the rule written again, on the
# whole CSS pixels inside the box).
SETTLED = """([w,h])=>{const r=document.getElementById('oddballz-stage').getBoundingClientRect(),W=Math.floor(r.right)-Math.ceil(r.left),H=Math.floor(r.bottom)-Math.ceil(r.top),z=Math.max(1,Math.min(Math.floor(W/1280),Math.floor(H/960)));
 return innerWidth===w&&innerHeight===h&&document.getElementById('oddballz-playpen').dataset.stage===Math.max(375,Math.floor(W/z))+'x'+Math.max(300,Math.floor(H/z));}"""


def slot_middle(folder, letter):
    """The middle of egg slot <letter> from the shelf's corner: frame Egg<letter> of the bundle's SHLF frame table (FLH:
    12 bytes, then 40 a frame: the rectangle, 8 bytes, a 16-byte name) less frame ShlfA's corner."""
    manifest = json.loads((folder / 'manifest.json').read_text(encoding='utf-8')); table = (folder / manifest['files']['filmstrips/SHLF.flh']['file']).read_bytes()
    frames = {table[12 + 40 * i + 16:12 + 40 * i + 32].split(b'\0')[0].decode('latin-1'): struct.unpack_from('<4h', table, 12 + 40 * i) for i in range(struct.unpack_from('<H', table, 4)[0])}
    l, t, r, bottom = frames['Egg' + letter]; base = frames['ShlfA']
    return (l + r) // 2 - base[0], (t + bottom) // 2 - base[1]


def layout(width, height):
    """The rule of web/oddballz/playpen.js oddballzStageLayout, written again: (stage, zoom, CSS width, CSS height)."""
    w, h = max(0, math.floor(width)), max(0, math.floor(height))
    zoom = max(1, min(w // 1280, h // 960))
    stage = (max(375, w // zoom), max(300, h // zoom))
    scale = min(zoom, w / stage[0], h / stage[1])
    return stage, zoom, min(w, stage[0] * scale), min(h, stage[1] * scale)


def pins(folder, runs):
    """Node's stages for runs of sizes, inputs and looks (tests/oddballz_stage_pins.mjs)."""
    node = shutil.which('node') or str(Path(os.environ.get('ProgramFiles', r'C:\Program Files')) / 'nodejs' / 'node.exe')
    done = subprocess.run([node, str(ROOT / 'tests' / 'oddballz_stage_pins.mjs'), str(folder), json.dumps(runs)], cwd=ROOT, capture_output=True, text=True, timeout=900,
                          env={**os.environ, 'NODE_OPTIONS': '--max-old-space-size=4096'})
    assert done.returncode == 0, done.stdout + done.stderr
    return json.loads(done.stdout)


def serve(root, folder, production):
    with patch('petz.server.report_build_id', return_value='check-build'):
        base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root / 'audio', root / 'textures', font_packet_path=root / 'fonts.json',
                           application_bundle_root=root / 'bundle', voice_root=root / 'voice', runtime_config={'hidden': [], 'disabled': []}, game_chooser=True,
                           crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'), oddballz_bundle_root=folder)

    class Handler(production_handler(base) if production else base):
        def log_message(self, *a): pass
    server = (GameServer if production else PetzHTTPServer)(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def paused(page):
    """Pause the page's (Playwright) clock where it is now: no timer and no animation frame runs until it is run on."""
    page.clock.pause_at(page.evaluate('()=>Date.now()') + 1)


def settle(page, size, timeout=30):
    """Wait, without the page's own timers (the clock is paused), until the page has taken the window size."""
    end = time.monotonic() + timeout
    while not page.evaluate(SETTLED, size):
        assert time.monotonic() < end, f'the page did not take the size {size}'
        time.sleep(0.05)


def one_update(page):
    """Run the paused clock on until exactly one more update has run (a page frame runs at most two)."""
    before = page.evaluate(UPDATES)
    while page.evaluate(UPDATES) == before: page.clock.run_for(8)
    assert page.evaluate(UPDATES) == before + 1, 'more than one update in a frame'


def shown(look, name):
    """The canvas is the stage the box gives, shown at the layout's size in the middle of the box's whole pixels,
    starting on a whole pixel of the window; nothing scrolls."""
    stage, zoom, css_width, css_height = layout(*look['box'])
    assert not look['hidden'] and look['note'] == '' and look['status'] == 'Oddballz is being built.', (name, look)
    assert look['size'] == list(stage) and look['stage'] == f'{stage[0]}x{stage[1]}' and look['zoom'] == str(zoom), (name, look, stage, zoom)
    bx, by, bw, bh = look['boxRect']; x, y, w, h = look['rect']; unit = 1 / 64 + 1e-6  # the browser lays out in 1/64 CSS pixel
    assert abs(w - css_width) < unit and abs(h - css_height) < unit, (name, look, css_width, css_height)
    assert abs(x - (math.ceil(bx) + math.floor((look['box'][0] - css_width) / 2))) < unit and abs(y - (math.ceil(by) + math.floor((look['box'][1] - css_height) / 2))) < unit, (name, look)
    assert x >= bx - unit and y >= by - unit and x + w <= bx + bw + unit and y + h <= by + bh + unit, (name, look)
    assert look['rendering'] == 'pixelated' and look['scroll'] == look['view'], (name, look)
    return stage


def hands(page, name, inputs, looks, out):
    """Take Walret's egg out, carry it, let it go, and run on until it has hatched and the creature is out. Each input
    is logged after the update count it follows; looks are taken at the moments the docstring names."""
    first = page.evaluate(LOOK); left, top = first['rect'][0], first['rect'][1]; sx, sy = map(int, first['shelf'].split(','))
    place = [sx + SLOT7[0], sy + SLOT7[1]]

    def client(x, y): return left + x + 0.5, top + y + 0.5
    def give(what, x=None, y=None):
        n = page.evaluate(UPDATES)
        if name == 'desktop':
            if what == 'move': page.mouse.move(*client(x, y))
            elif what == 'leftDown': page.mouse.down()
            elif what == 'leftUp': page.mouse.up()
        else:
            if what == 'move': page.evaluate(TOUCH, ['pointermove', 1, *client(x, y)])
            elif what == 'leftDown': page.evaluate(TOUCH, ['pointerdown', 1, *client(x, y)])
            elif what == 'leftUp': page.evaluate(TOUCH, ['pointerup', 1, *client(x, y)])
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
    dx, dy = CARRY[name]
    for i in range(20):
        x, y = give('move', x + dx, y + dy); one_update(page)
        if i == 9: look('carried')
    assert page.evaluate(DATA)['cursor'] == '1005', page.evaluate(DATA)
    give('leftUp', x, y); one_update(page)
    for _ in range(5): one_update(page)
    dropped = look('dropped'); assert dropped['cursor'] == '1000' and dropped['egg'] == 'WA', dropped
    for _ in range(6000):
        if page.evaluate(DATA)['states'] == '28,83': break
        page.clock.run_for(30)
    else:
        raise AssertionError('the egg did not hatch')
    one_update(page); one_update(page); look('hatching')
    # Out of its egg (cue 0 of its first action): the global state lazy (9) with the stand-in's passTheTime (21).
    for _ in range(600):
        if page.evaluate(DATA)['states'] == '9,21': break
        one_update(page)
    out_look = look('out'); assert out_look['creature'] and out_look['states'] == '9,21' and out_look['egg'] == 'WA', out_look
    page.clock.run_for(1500); look('later')


def funnel(page, folder, inputs, looks, out):
    """Quadrapus's egg (slot 2) out with a finger, carried up over the funnel and let go without a move: it falls in
    and is back in its slot (1158:0608, 1150:1cf4)."""
    first = page.evaluate(LOOK); left, top = first['rect'][0], first['rect'][1]; sx, sy = map(int, first['shelf'].split(','))
    bx, by = slot_middle(folder, 'B'); x, y = sx + bx, sy + by; tx, ty = sx + OVER_FUNNEL[0], sy + OVER_FUNNEL[1]

    def touch(kind, x, y):
        n = page.evaluate(UPDATES); page.evaluate(TOUCH, [kind, 1, left + x + 0.5, top + y + 0.5]); px, py = map(int, page.evaluate(DATA)['pointer'].split(','))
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
    touch('pointerup', tx, ty); one_update(page); one_update(page); look('falling')
    for _ in range(100):
        if not page.evaluate(DATA)['egg']: break
        one_update(page)
    back = look('returned'); assert back['egg'] is None and back['states'] == '28,84', back


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--server', choices=['development', 'production'], default='development')
    parser.add_argument('--out', type=Path, help='a folder for screenshots')
    args = parser.parse_args()
    if not (TREE_ROOT / 'index.json').is_file(): sys.exit('needs the Oddballz asset tree (assets-oddballz/)')
    if args.out: args.out.mkdir(parents=True, exist_ok=True)
    scratch = tempfile.TemporaryDirectory(); root = Path(scratch.name); folder = root / 'oddballz-bundle'
    bundle(TREE_ROOT, folder)
    server = serve(root, folder, args.server == 'production'); origin = f'http://127.0.0.1:{server.server_port}'
    result = {'server': args.server, 'sizes': {}, 'hands': {}}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                seen, inputs = {}, {}
                for name, options in SIZES.items():
                    context = browser.new_context(**options); page = context.new_page(); problems = []
                    page.on('pageerror', lambda error: problems.append(str(error)))
                    page.on('console', lambda message: problems.append(message.text) if message.type == 'error' else None)
                    page.clock.install()
                    page.goto(origin + '/oddballz/'); page.wait_for_function(DRAWN, timeout=120000)
                    page.wait_for_function("()=>document.getElementById('oddballz-storage').textContent!==''")
                    paused(page)
                    look = page.evaluate(LOOK); shown(look, name); looks = seen[name] = [dict(look, what='first')]; inputs[name] = []
                    # A first start: no creature out, no egg out, the eggs' label, the pointing hand.
                    assert look['updates'] is not None and look['creature'] is None and look['egg'] is None and look['states'] == '28,84', look
                    assert look['label'] == 'The Oddballz playpen: drag an egg out of the crate on the shelf to hatch it' and look['cursor'] == '1000', look
                    if args.out: page.screenshot(path=str(args.out / f'fill-{name}.png'))
                    if name in CARRY: hands(page, name, inputs[name], looks, args.out)
                    if name == 'phone-sideways': funnel(page, folder, inputs[name], looks, args.out)
                    if name == 'desktop':
                        # The window changes size while the clock is paused.
                        for n, (width, height) in enumerate(RESIZES, 1):
                            page.set_viewport_size({'width': width, 'height': height}); settle(page, [width, height])
                            moment = page.evaluate(LOOK); shown(moment, f'resized {width}x{height}'); looks.append(dict(moment, what='resized'))
                            if args.out: page.screenshot(path=str(args.out / f'fill-resize-{n}.png'))
                    assert not problems, (name, problems)
                    context.close()
            finally:
                browser.close()
        # Node draws the same stages from the same bundle with the same inputs at the same updates.
        names = list(SIZES)
        runs = []
        for name in names:
            sizes, look_at = [], []
            for look in seen[name]:
                if look['size'] not in sizes: sizes.append(look['size'])
                look_at.append([sizes.index(look['size']), look['updates']])
            runs.append({'sizes': sizes, 'inputs': inputs[name], 'looks': look_at})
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
