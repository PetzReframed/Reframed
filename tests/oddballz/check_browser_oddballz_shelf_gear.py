"""The Shelf's gear in a browser: the Oddballz Shelf's button 3, which the port shows as the menu bar's gear, and the
bar it shows or hides.

The served bundle (with food: the page's retail Shelf) is written from the asset tree into a folder of this run, and
/oddballz/ is opened with the mouse on a desktop (1280 by 800) and with one finger on a phone upright (390 by 844), each
in a browser that keeps nothing yet. The page's clock is Playwright's, paused once the playpen is drawn, so that what is
looked at belongs to one update. At each size:
- up: the bar is shown from the page's first picture, the stage's box starts below it, and every pixel of the gear's
  shape (web/oddballz/shelf-gear.js) in the button's rectangle has its colour in the game's palette: the checker of
  indices 202 and 192;
- pressed: the mouse comes over the gear for an update and its button goes down. A finger takes no hover: it comes to
  a playpen that has had an update, as a player's does (the press that the first update samples is the Shelf's own,
  whose handle that update sets: web/oddballz/world.js). It rests on the gear at the first start and taps it at the
  next start, as the Info tap of check_browser_oddballz_playpen.py does. At the update that takes the press those
  pixels are index 185, the pressed gear;
- released: the bar shows nothing, the stage's box starts where the bar did and the stage is the bar's 22 rows taller,
  the Shelf has not moved, and the browser keeps oddballz.petz-port.menu-bar-visible as "false";
- the next start (a new browser context with the storage the first one kept) has no bar from its first picture and
  the taller stage from its start: its Shelf is placed for that stage (1150:07a1, 22 rows lower than at the first
  start), and the gear is there;
- a press there shows the bar again, the stage is the first one again, and the browser keeps "true".
--out DIR keeps screenshots: gear-<size>-<moment>.png (up, pressed, hidden, restarted, pressed-again, shown).
The server runs without the Petz 5 assets; the check needs only the asset tree.
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import argparse, json, re, tempfile, time
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from tests.oddballz.check_browser_oddballz_playpen import (DATA, DRAWN, LEGACY_CIVIL_TIME, LOOK, SIZES, TIMER_SPEED, enter,
                                                           layout, one_update, paused, playpen_client_point, send_touch, serve,
                                                           shelf_frame_middle, touch_arrived)
from tools.oddballz.assets.bundle import bundle
from tools.oddballz.assets.tree import TREE_ROOT

KEY = 'oddballz.petz-port.menu-bar-visible'
BAR = 22
# The gear's pixels in the canvas: the shape and the keys of web/oddballz/shelf-gear.js, at the button's rectangle
# (place: its corner on the stage); colours: the game's palette by index. Answers how many pixels were looked at and
# the first ones that are not the key's colour.
GEAR = """async([key,place,colours])=>{
 const {ODDBALLZ_SHELF_GEAR:gear,ODDBALLZ_SHELF_GEAR_KEYS:keys}=await import('/oddballz/shelf-gear.js');
 const k=keys[key],[left,top,right,bottom]=k.face,x0=left+((right-left-gear[0].length)>>1),y0=top+((bottom-top-gear.length)>>1);
 const canvas=document.getElementById('oddballz-playpen'),data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
 let count=0;const wrong=[];
 for(let y=0;y<gear.length;y++)for(let x=0;x<gear[y].length;x++){
  if(gear[y][x]!=='X')continue;count++;
  const X=place[0]+x0+x,Y=place[1]+y0+y,at=(Y*canvas.width+X)*4,want=colours[k.gear(x0+x,y0+y)];
  if(data[at]!==want[0]||data[at+1]!==want[1]||data[at+2]!==want[2])wrong.push([X,Y,[data[at],data[at+1],data[at+2]],want]);
 }
 return{count,wrong:wrong.slice(0,8),wrongCount:wrong.length};
}"""
# The bar as the page shows it (its rectangle on the window), the stage's box and what the browser keeps.
BAR_STATE = """key=>{const bar=document.getElementById('oddballz-menubar'),b=bar.getBoundingClientRect(),box=document.getElementById('oddballz-stage').getBoundingClientRect();
 return{hidden:bar.hidden,display:getComputedStyle(bar).display,top:b.top,bottom:b.bottom,boxTop:box.top,kept:localStorage.getItem(key)};}"""
BOUND = "()=>document.getElementById('oddballz-menubar')?.getAttribute('role')==='menubar'"


def palette():
    """Indices 185, 192 and 202 of the game's palette (the bundle's 'palette': the tree's common/base/text/PAL.out, read
    as web/oddballz/art.js readOddballzPalette reads it)."""
    lines = (TREE_ROOT / 'common' / 'base' / 'text' / 'PAL.out').read_text(encoding='latin-1').replace('\r', '').split('\n')
    def colour(i):
        return [int(v, 16) & 255 for v in re.match(r'\s*([0-9a-fA-F]+)\s+([0-9a-fA-F]+)\s+([0-9a-fA-F]+)', lines[i + 3][3:]).groups()]
    return {i: colour(i) for i in (185, 192, 202)}


def start(browser, origin, name, storage=None):
    """A page of a new context (with the storage an earlier one kept) at a size: the bar as the mounted page shows it,
    then the playpen started and drawn, its clock paused."""
    context = browser.new_context(**SIZES[name], timezone_id='UTC', **({'storage_state': storage} if storage else {}))
    context.add_init_script(TIMER_SPEED)
    page = context.new_page(); problems = []
    page.on('pageerror', lambda error: problems.append(str(error)))
    page.on('console', lambda message: problems.append(message.text) if message.type == 'error' else None)
    page.clock.install(time=LEGACY_CIVIL_TIME)
    page.goto(origin + '/oddballz/'); page.wait_for_function(BOUND)
    mounted = page.evaluate(BAR_STATE, KEY)
    enter(page); page.wait_for_function(DRAWN, timeout=120000)
    paused(page)
    return context, page, problems, mounted


def scenario(browser, origin, folder, name, colours, out):
    middle = shelf_frame_middle(folder, 'Shlf_Button3A')
    # The button's rectangle from the Shelf's corner: its middle less half of its 37 by 33 pixels.
    corner = (middle[0] - 18, middle[1] - 16)
    touch = bool(SIZES[name].get('has_touch'))
    result = {}

    def gear(page, key):
        sx, sy = map(int, page.evaluate(DATA)['shelf'].split(','))
        seen = page.evaluate(GEAR, [key, [sx + corner[0], sy + corner[1]], colours])
        assert seen['count'] > 300 and seen['wrongCount'] == 0, (name, key, seen)
        return seen['count']

    def shot(page, moment):
        if out: page.screenshot(path=str(out / f'gear-{name}-{moment}.png'))

    def press(page, look, moment, tap=False):
        """The gear pressed for one update, then released: answers the pressed gear's pixel count once the update
        that takes the release has shown or hidden the bar. The mouse comes over the gear for an update first. A finger
        comes after an update too, since the press that a playpen's first update samples is the Shelf's own; it rests
        on the gear for the update that takes its press or, with tap, touches and lifts before that update (a finger's
        start and end reach the page on the browser's time)."""
        sx, sy = map(int, look['shelf'].split(','))
        x, y = playpen_client_point(look, sx + middle[0], sy + middle[1])
        session = page.context.new_cdp_session(page) if touch and not tap else None
        if not touch: page.mouse.move(x, y)
        one_update(page)
        if not touch: page.mouse.down()
        else:
            if session is None: page.touchscreen.tap(x, y)
            else: send_touch(session, 'touchStart', x, y)
            assert touch_arrived(page, look, {'x': x, 'y': y}), (name, 'the finger did not reach the page', page.evaluate(DATA))
        one_update(page)
        count = gear(page, 'pressed'); shot(page, moment)
        was = page.evaluate(BAR_STATE, KEY)['hidden']
        if not touch: page.mouse.up()
        elif session is not None: send_touch(session, 'touchEnd', x, y)
        for _ in range(10):
            one_update(page)
            if page.evaluate(BAR_STATE, KEY)['hidden'] != was: return count
        raise AssertionError((name, 'the release did not show or hide the bar', page.evaluate(DATA)))

    def settled(page, rows):
        """Wait, the clock paused, until the playpen has taken the stage the box gives once the bar is shown or not."""
        end = time.monotonic() + 30
        while True:
            look = page.evaluate(LOOK)
            if look['size'] == list(layout(*look['box'])[0]) and look['size'][1] == rows: return look
            assert time.monotonic() < end, (name, 'the playpen did not take the new stage', look)
            time.sleep(0.05)

    context, page, problems, mounted = start(browser, origin, name)
    try:
        first = page.evaluate(LOOK); bar = page.evaluate(BAR_STATE, KEY)
        # A browser that keeps nothing shows the bar from the mounted page on, and the stage's box starts below it.
        assert (mounted['hidden'], mounted['display'], mounted['kept']) == (False, 'flex', None), (name, mounted)
        assert (bar['hidden'], bar['display'], bar['bottom'] - bar['top'], bar['boxTop']) == (False, 'flex', BAR, bar['bottom']), (name, bar)
        assert first['size'] == list(layout(*first['box'])[0]), (name, first)
        result['up'] = gear(page, 'up'); shot(page, 'up')
        result['pressed'] = press(page, first, 'pressed')
        hidden = settled(page, first['size'][1] + BAR); gone = page.evaluate(BAR_STATE, KEY)
        assert (gone['hidden'], gone['display'], gone['boxTop'], gone['kept']) == (True, 'none', bar['top'], 'false'), (name, bar, gone)
        assert hidden['size'] == [first['size'][0], first['size'][1] + BAR] and hidden['shelf'] == first['shelf'], (name, first, hidden)
        gear(page, 'up'); shot(page, 'hidden')
        result['hidden'] = {'stage': hidden['size'], 'kept': gone['kept']}
        assert not problems, (name, problems)
        storage = context.storage_state()
    finally:
        context.close()
    # The next start: the bar hidden from the mounted page on, and the Shelf made on the taller stage.
    context, page, problems, mounted = start(browser, origin, name, storage)
    try:
        again = page.evaluate(LOOK)
        assert (mounted['hidden'], mounted['display'], mounted['kept']) == (True, 'none', 'false'), (name, mounted)
        assert again['size'] == hidden['size'] and again['boxRect'][1] == bar['top'], (name, again, hidden, bar)
        sx, sy = map(int, first['shelf'].split(','))
        assert again['shelf'] == f'{sx},{sy + BAR}', ('the Shelf of the next start is placed for the taller stage', name, first['shelf'], again['shelf'])
        gear(page, 'up'); shot(page, 'restarted')
        press(page, again, 'pressed-again', tap=True)
        shown = settled(page, first['size'][1]); back = page.evaluate(BAR_STATE, KEY)
        assert (back['hidden'], back['display'], back['bottom'] - back['top'], back['boxTop'], back['kept']) == (False, 'flex', BAR, back['bottom'], 'true'), (name, back)
        assert shown['size'] == first['size'], (name, first, shown)
        gear(page, 'up'); shot(page, 'shown')
        result['restarted'] = {'stage': again['size'], 'shelf': again['shelf'], 'shown': shown['size']}
        assert not problems, (name, problems)
    finally:
        context.close()
    return result


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--browser', choices=['msedge', 'chromium'], default='msedge',
                        help='use Microsoft Edge (default) or Playwright Chromium')
    parser.add_argument('--out', type=Path, help='a folder for screenshots')
    args = parser.parse_args()
    if not (TREE_ROOT / 'index.json').is_file(): sys.exit('needs the Oddballz asset tree (resources/oddballz/)')
    if args.out: args.out.mkdir(parents=True, exist_ok=True)
    scratch = tempfile.TemporaryDirectory(); root = Path(scratch.name)
    folder = root / 'oddballz-bundle'
    bundle(TREE_ROOT, folder, include_food=True, packets=True)
    server = serve(root, folder, False); origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=args.browser, headless=True)
            try:
                colours = palette()
                result = {name: scenario(browser, origin, folder, name, colours, args.out) for name in ('desktop', 'phone')}
            finally:
                browser.close()
        print(json.dumps(result), flush=True)
    finally:
        server.shutdown(); server.server_close(); scratch.cleanup()


if __name__ == '__main__':
    main()
