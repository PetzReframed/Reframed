"""A Candy Hearts box in Kitchen cabinet D's lower-left cell is drawn behind the open door.

Original-game fix (petz/world/bugs/original/cabinet-item-drawn-over-the-open-door.md). PETZ_SKIP_PREGAME starts the page in the
Adoption Center; the check travels to the Kitchen through Go To and opens
cabinet D with real input (a press on its shut-door rectangle, RunClicks
4df870), and takes a screenshot. It shuts D with real input, puts a Candy
Hearts box into D's lower-left cell through the cabinet's own Host +24
(InitFillToyz 4c09c0, the body the Kitchen stock fill uses) and FixRects
4e0140, opens D again with real input and takes a second screenshot.

Every screenshot pixel that changed must lie on the interior side of the
door's inner edge, which is read independently from the original
Kitchen_CabinetD art (tests/petz/test_native_kitchen_cabinet_door_edges.py), and
the box must still show inside the cabinet. The page runs in its default
worker runtime; --runtime main pins the main thread. --web-root serves the
game modules from another folder (to take the before-fix screenshot)."""
import argparse, json, os, struct, threading, time, zlib
from pathlib import Path
import pefile
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer, WEB_ROOT
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, STATE, centre
from tests.petz.test_native_kitchen_cabinet_door_edges import sequences, door_edges

GAME = os.environ.get('PETZ_GAME_DIR', '')
CABINET = 3  # D, Kitchen +c78
CELL = 2  # lower-left
FILL = """async(R,C,G,[name,cell])=>{const {createNativeKitchenCabinet}=await import('/petz/native-kitchen-cabinet.js');const {world,heap}=R.owners,cabinet=world.global66a820.fieldc78,api=createNativeKitchenCabinet(world);
 const rect=(a,o)=>{const b=heap.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 const toy=api.fillToy(cabinet.execution.field3430,name,0,cell);api.fixRects(cabinet,1);
 return{module:toy.execution.field0?.module?.container??null,rect:rect(toy,0x140),cabinet:rect(cabinet,0x140),toyz:rect(cabinet,0x3c80),state:cabinet.execution.field353c};}"""


def decode_png(data):
    """8-bit RGB/RGBA PNG -> (width, rows of (r, g, b) tuples)."""
    width, height, depth, kind = struct.unpack('>IIBB', data[16:26]); assert depth == 8 and kind in (2, 6), (depth, kind)
    at, chunks = 8, b''
    while at < len(data):
        size, name = struct.unpack('>I4s', data[at:at + 8])
        if name == b'IDAT': chunks += data[at + 8:at + 8 + size]
        at += 12 + size
    raw, n = zlib.decompress(chunks), 3 if kind == 2 else 4
    stride, rows, previous, at = width * n, [], bytearray(width * n), 0
    for _ in range(height):
        f, line = raw[at], bytearray(raw[at + 1:at + 1 + stride]); at += 1 + stride
        for i in range(stride):
            a = line[i - n] if i >= n else 0; b = previous[i]; c = previous[i - n] if i >= n else 0
            if f == 1: line[i] = (line[i] + a) & 255
            elif f == 2: line[i] = (line[i] + b) & 255
            elif f == 3: line[i] = (line[i] + (a + b) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append([tuple(line[x * n:x * n + 3]) for x in range(width)]); previous = line
    return rows


def original_edges():
    env = pefile.PE(os.path.join(GAME, 'Resource', 'Area', 'Kitchen.env'))
    for entry in env.DIRECTORY_ENTRY_RESOURCE.entries:
        if str(entry.name) == 'SPR':
            for item in entry.directory.entries:
                if str(item.name) == 'KITCHEN_CABINETD':
                    data = item.directory.entries[0].data.struct
                    art = sequences(env.get_data(data.OffsetToData, data.Size))
                    door_left, first, rows = door_edges(art)
                    left, top = art['DoorA'][0], art['DoorA'][1]
                    return door_left, {top + first + i: left + x for i, x in enumerate(rows)}


def run(browser, origin, runtime, out_dir, label):
    context = browser.new_context(viewport={'width': 1400, 'height': 1100})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=400):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count(): notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Kitchen')
        ticks(20)

        def click(point):
            p = native(page, POINT, point)
            page.mouse.move(p['x'], p['y']); page.mouse.down(); ticks(2); page.mouse.up(); ticks(4)
            page.mouse.move(2, 2); ticks(10)

        def door(open_):
            state = native(page, STATE)['cabinets'][CABINET]
            if (state['state'] == 2) != open_:
                click(centre(state['open'] if state['state'] == 2 else state['shut']))
            assert (native(page, STATE)['cabinets'][CABINET]['state'] == 2) == open_

        corner, far = native(page, POINT, [0, 0]), native(page, POINT, [1000, 700])
        scale = (far['x'] - corner['x']) / 1000
        assert abs(scale - 1) < 1e-6, {'clientScale': scale}

        def shot(name):
            data = page.screenshot(clip={'x': corner['x'], 'y': corner['y'], 'width': 1000, 'height': 400})
            (out_dir / f'{label}-{name}.png').write_bytes(data)
            return decode_png(data)

        door(True); empty = shot('open-empty')
        door(False)
        filled = native(page, FILL, ['Candy Hearts', CELL])
        door(True); full = shot('open-candy-hearts')
        door_left, edges = original_edges()
        rect = filled['rect']; covered = shown = 0
        for y in range(rect[1], rect[3]):
            for x in range(rect[0], rect[2]):
                if empty[y][x] == full[y][x]:
                    continue
                if y in edges and (x <= edges[y] if door_left else x >= edges[y]):
                    covered += 1
                else:
                    shown += 1
        page.screenshot(path=str(out_dir / f'{label}-page.png'))
        assert not errors, errors
        return {'runtime': 'worker' if any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers) else 'main',
                'filled': filled, 'doorPixelsCovered': covered, 'boxPixelsShown': shown, 'tick': tick()}
    finally:
        context.close()


def main():
    if not GAME:
        raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--web-root', type=Path, default=WEB_ROOT)
    parser.add_argument('--out', type=Path, default=Path('local/cabinet-door-draw'))
    parser.add_argument('--label', default='after')
    parser.add_argument('--expect-fault', action='store_true', help='require the original fault (before-fix modules)')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, web_root=args.web_root)

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out, args.label)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(result), flush=True)
    assert result['filled']['module'] == 'Toyz/Candy Hearts.toy' and result['filled']['state'] == 0, result  # filled while shut; door(True) then requires it open
    assert result['boxPixelsShown'] > 500, result
    if args.expect_fault:
        assert result['doorPixelsCovered'] > 0, result
    else:
        assert result['doorPixelsCovered'] == 0, result


if __name__ == '__main__':
    main()
