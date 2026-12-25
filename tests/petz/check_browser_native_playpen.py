"""The Playpen (docs petz/world/playpen.md) on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. The check presses its Go To button and chooses the Playpen
row (11018, above the Desktop row the browser leaves out): the Playpen becomes the current room, its Go To row is
disabled there, and the stage's tile port holds the wallpaper of a game with nothing stored ("Plain", 32 by 32,
repeated over the window: a port deviation, the original starts with "Logo").
In Options > General Options the Playpen Wallpaper group shows Petz 4's 61 rows; the scroll bar's left arrow, Page
Up, the right arrow, the mouse wheel (over the preview and over the scroll bar) and a drag of its thumb each choose a
row at once: Shell +3f4 holds its name without ".bmp", the name under the preview follows, and the Playpen's tile port
is the new wallpaper. Cancel puts the opening wallpaper back; Escape (IDOK for this dialog) keeps a choice, with the
stored option "Playpen Wallpaper". Go To then leaves for the Family Room. The page runs in its default worker runtime;
--runtime main pins the main-thread runtime instead."""
import argparse, json, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_options import DIALOG, STORED, control, open_general, start

# The stage's tile port (renderer +4, set by LoadTilePort 48df40): its width and height, or None.
TILE = """R=>{const {world,heap}=R.owners,surface=heap.readPointer(world.global668e30,4);if(!surface)return null;
 const b=heap.bytes(surface,0x14,8),d=new DataView(b.buffer,b.byteOffset,8);return[d.getInt32(0,true),d.getInt32(4,true)];}"""
# Shell +3f4, the chosen wallpaper's name, and the dialog's rows and chosen row (658f88, 658fac).
WALLPAPER = """R=>{const {world,heap}=R.owners,b=heap.bytes(world.getShlGlobals(),0x3f4,0x104);
 return{name:String.fromCharCode(...b.slice(0,b.indexOf(0))),rows:world.global658f88??null,row:world.global658fac??null};}"""
# Petz 4's rows: the shipped wallpapers other than Logo.bmp, sorted without regard to case, then "Logo".
ROWS = ['Autumn', 'Beach', 'Blue Carpet', 'Blue Dogz', 'Blue Plaid', 'Blue Tile', 'Bricks', 'Bunny', 'Carpet', 'Clouds',
        'Cobblestone', 'Cupid', 'Desert', 'Disco', 'Eggs', 'Field', 'Fireworks', 'Fish', 'Flowers', 'Granite', 'Grass',
        'Green Dogz', 'Groovy', 'Hay', 'Hextile', 'Holiday1', 'Holiday2', 'Holiday3', 'Holiday4', 'Holiday5', 'Holiday6',
        'I Love You', 'Jade Floor', 'Kitchen Tile', 'Leaves', 'Linoleum Tile', 'Musical Notes', 'Newspaper', 'Orange Catz',
        'Paw Print', 'Pink', 'Plain', 'Purple Shag', 'Red Tile', 'Redhot', 'Redwood Floor', 'Rose', 'Sand', 'Shag Carpet',
        'Shamrock', 'Stained Glass', 'Stars', 'Stone', 'Tartan', 'Tie', 'Tiki', 'Tile', 'Tilewave', 'Turkey', 'Wooden Floor',
        'Logo']


def label(name):
    """The name under the preview: Petz 4's lower case with a capital first letter."""
    return name.lower()[:1].upper() + name.lower()[1:]


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        out = {}
        trip = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Playpen')
        row = next(r for r in trip['rows'] if r['text'] == 'Playpen')
        assert row['id'] == '11018' and not row['disabled'], trip['rows']
        out['area'] = native(page, AREA); out['tile'] = native(page, TILE)
        assert out['area'] == 'Playpen' and out['tile'] == [32, 32], out

        def chosen(index):
            """Waits until the row is chosen, then requires its name, label and tile port."""
            name = ROWS[index]
            for _ in range(100):
                state = native(page, WALLPAPER)
                if state['row'] == index and state['name'] == name: break
                page.wait_for_timeout(100)
            assert state == {'name': name, 'rows': 61, 'row': index}, (index, state)
            wait(4)
            text = control(page, 0x3FE).inner_text()
            assert text == label(name), (name, text)
            return {'name': name, 'tile': native(page, TILE)}

        open_general(page)
        bar = control(page, 0x3FC); box = bar.bounding_box()
        assert native(page, WALLPAPER) == {'name': 'Plain', 'rows': 61, 'row': 41}, native(page, WALLPAPER)
        out['steps'] = []
        page.mouse.click(box['x'] + 4, box['y'] + box['height'] / 2)  # the left arrow: SB_LINELEFT
        out['steps'].append(chosen(40))
        assert out['steps'][-1]['tile'] != [32, 32], out
        page.keyboard.press('PageUp')  # SB_PAGEUP: page + 1 rows (409fd0)
        out['steps'].append(chosen(35))
        page.mouse.click(box['x'] + box['width'] - 4, box['y'] + box['height'] / 2)  # the right arrow: SB_LINERIGHT
        out['steps'].append(chosen(36))
        preview = control(page, 0x405).bounding_box()
        page.mouse.move(preview['x'] + preview['width'] / 2, preview['y'] + preview['height'] / 2)
        page.mouse.wheel(0, 100)  # mouse wheel down over preview: SB_LINERIGHT
        out['steps'].append(chosen(37))
        page.mouse.wheel(0, -100)  # mouse wheel up over preview: SB_LINELEFT
        out['steps'].append(chosen(36))
        page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        page.mouse.wheel(100, 0)  # horizontal wheel right over scroll bar: SB_LINERIGHT
        out['steps'].append(chosen(37))
        thumb = page.locator(f'{DIALOG} [data-native-control-id="1020"] .nd-sb-thumb').bounding_box()
        page.mouse.move(thumb['x'] + thumb['width'] / 2, thumb['y'] + thumb['height'] / 2); page.mouse.down()
        page.mouse.move(box['x'] - 10, thumb['y'] + thumb['height'] / 2, steps=8); page.mouse.up()  # SB_THUMBTRACK to the first row
        out['steps'].append(chosen(0))
        control(page, 2).click()  # Cancel: the wallpaper the window opened with
        page.locator(DIALOG).wait_for(state='detached', timeout=60000); wait(4)
        out['cancelled'] = {'wallpaper': native(page, WALLPAPER)['name'], 'tile': native(page, TILE)}
        assert out['cancelled'] == {'wallpaper': 'Plain', 'tile': [32, 32]}, out
        open_general(page); box = bar.bounding_box()
        page.mouse.click(box['x'] + 4, box['y'] + box['height'] / 2); chosen(40)
        page.keyboard.press('Escape')  # IDOK: the choice is kept
        page.locator(DIALOG).wait_for(state='detached', timeout=60000); wait(10)
        out['kept'] = native(page, WALLPAPER)['name']; out['stored'] = page.evaluate(STORED).get('PLAYPEN WALLPAPER')
        assert out['kept'] == 'Pink' and out['stored'] is not None, out
        out['toFamilyRoom'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
        # The rows are read while the menu is open, in the Playpen, where its own row is disabled (409a20).
        playpen = next(r for r in out['toFamilyRoom']['rows'] if r['text'] == 'Playpen')
        assert playpen['disabled'] and native(page, AREA) == 'Family Room', out
        out['toFamilyRoom'] = {'area': native(page, AREA)}
        assert not errors, errors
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
