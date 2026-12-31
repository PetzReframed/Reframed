"""The size grip of the port's popup windows and of the original dialogs a menu opens, on the production page, with
real mouse input, in headless Edge.

At 1200 by 900 pixels each window below is opened and its grip (the bottom-right corner, browser-window-resize.js) is
dragged three times: 120 pixels right and 90 down, far up and left, then far right and down. The window must
- grow by what was dragged (as far as its game area lets it), its top-left corner in place;
- give the added height to its growing lists, and keep its footer at the bottom of its scroll area and in view;
- shrink back to its opening size and no further (the Help viewer to its own minimum, 320 by 240);
- stop at the game area's right and bottom edges.
Windows: Options > Keybind Options (a footer), Behavior Options (its two goal boxes), Debug Options (its diagnostics),
Tools > Breed... (its Refresh and Help row), File > File Manager... (its two lists), the Help viewer's topic window and
Help > Report a Bug... ("What happened?" takes the added height; the dialog is not centred again while it is resized).
The original game's dialogs that a menu opens resize by the rule of their templates (browser-classic-dialog-layout.js
classicTemplateReflow), dragged by 120 and 90 and back: Options > General Options keeps OK, Cancel and Help
at the same distance from its bottom edge and in their columns, and every other control, the port's groups included, in its
place; Help > About... gives the added height to its credits list and to the "Petz 5 Original" frame around it, and
keeps the Version line and OK below it at the bottom edge. A move by the caption after the resize keeps the new size
(the dialog's window rectangle has it), and the drag back puts every control at its template place.
Below 1056 pixels (phone mode) the grip is not shown.
--runtime main pins the main thread; the default is the worker runtime.
"""
import argparse
import json
from pathlib import Path
import re
import threading

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, control, DIALOG
from tests.petz.check_browser_native_help_menu import help_menu
from tests.petz.native_application_context import application_worker

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'window-resize'
GAME = '[aria-label="Petz game"]'
# A window: its box, its grip's centre and display, its area's box (the element it stays inside), the heights of its
# shown growing lists, and its footer: whether it is wholly inside its scroll area, and the room between its bottom and
# the bottom of that area's content box.
MEASURE = """([s,a])=>{const d=document.querySelector(s),r=d.getBoundingClientRect(),grip=d.querySelector(':scope>[data-window-grip]'),g=grip?.getBoundingClientRect();
 const area=a?document.querySelector(a):d.parentElement,ar=area.getBoundingClientRect(),footer=d.querySelector('[data-window-footer]'),f=footer?.getBoundingClientRect(),box=footer?.parentElement,b=box?.getBoundingClientRect();
 return{rect:[r.left,r.top,r.width,r.height],grip:g?[g.left+g.width/2,g.top+g.height/2,getComputedStyle(grip).display]:null,area:[ar.left,ar.top,ar.right,ar.bottom],
  goals:[...d.querySelectorAll('[data-behavior-panel]:not([hidden]) > fieldset')].map(e=>e.getBoundingClientRect().height),
  grow:[...d.querySelectorAll('[data-window-grow]')].filter(e=>e.offsetHeight).map(e=>e.getBoundingClientRect().height),
  footer:f?{inView:f.top>=b.top-0.5&&f.bottom<=b.bottom+0.5,room:b.bottom-parseFloat(getComputedStyle(box).paddingBottom)-f.bottom}:null};}"""
# A window laid out from a dialog template: its box, its grip, its area's right and bottom edges, and the boxes of the
# named controls (data-native-control-id) and of the first element each selector names, all in page pixels.
TEMPLATE = """([s,a,ids,more])=>{const d=document.querySelector(s),box=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height];},grip=d.querySelector(':scope>[data-window-grip]'),g=grip?.getBoundingClientRect(),ar=document.querySelector(a).getBoundingClientRect();
 return{rect:box(d),grip:g?[g.left+g.width/2,g.top+g.height/2,getComputedStyle(grip).display]:null,area:[ar.right,ar.bottom],controls:ids.map(id=>box(d.querySelector(`[data-native-control-id="${id}"]`))),more:more.map(m=>box(d.querySelector(m)))};}"""


def drag(page, at, dx, dy):
    page.mouse.move(at[0], at[1]); page.mouse.down(); page.mouse.move(at[0] + dx, at[1] + dy, steps=8); page.mouse.up(); page.wait_for_timeout(150)


def settle(page, look, done, what):
    """Measures until done(measured): a worker runtime's DOM writes reach the page asynchronously."""
    for _ in range(80):
        measured = look()
        if done(measured): return measured
        page.wait_for_timeout(100)
    raise AssertionError((what, look()))


def resize(page, selector, name, area=None, minimum=None):
    """Drags the window's grip and checks what it must do; returns the measurements."""
    look = lambda: page.evaluate(MEASURE, [selector, area])
    first = look(); out = {'opened': first}
    assert first['grip'] and first['grip'][2] != 'none', (name, first)
    left, top, width, height = first['rect']; right, bottom = first['area'][2], first['area'][3]
    full = first['footer'] is None or (first['footer']['inView'] and abs(first['footer']['room']) <= 1)
    # Larger: by the drag, as far as the area lets it, the top-left corner in place.
    drag(page, first['grip'], 120, 90); grown = out['grown'] = look()
    want = [min(width + 120, right - left), min(height + 90, bottom - top)]
    assert abs(grown['rect'][0] - left) <= 1 and abs(grown['rect'][1] - top) <= 1, (name, 'corner', out)
    assert all(abs(a - b) <= 1.5 for a, b in zip(grown['rect'][2:], want)), (name, 'size', want, out)
    added = grown['rect'][3] - height
    assert all(abs(after - before - added) <= 1.5 for before, after in zip(first['grow'], grown['grow'])), (name, 'lists', out)
    if full:  # a window that opened with its footer at the bottom keeps it there, in view
        assert grown['footer'] is None or (grown['footer']['inView'] and abs(grown['footer']['room']) <= 1.5), (name, 'footer', out)
    # Smaller: back to the opening size (or the window's own minimum) and no further.
    drag(page, grown['grip'], -2000, -2000); small = out['shrunk'] = look()
    least = minimum or [width, height]
    assert all(abs(a - b) <= 1.5 for a, b in zip(small['rect'][2:], least)), (name, 'minimum', least, out)
    assert abs(small['rect'][0] - left) <= 1 and abs(small['rect'][1] - top) <= 1, (name, 'corner after shrinking', out)
    if minimum is None:
        assert all(abs(a - b) <= 1.5 for a, b in zip(small['grow'], first['grow'])), (name, 'lists back', out)
        if full: assert small['footer'] is None or (small['footer']['inView'] and abs(small['footer']['room']) <= 1.5), (name, 'footer back', out)
    # Far right and down: inside the area.
    drag(page, small['grip'], 2000, 2000); most = out['most'] = look()
    r = most['rect']; assert r[0] + r[2] <= right + 1 and r[1] + r[3] <= bottom + 1, (name, 'inside the area', out)
    assert r[2] >= grown['rect'][2] - 1 and r[3] >= grown['rect'][3] - 1, (name, 'grew', out)
    page.screenshot(path=str(OUT / f'{name}.png'))
    return out


def template_resize(page, selector, name, bottom=(), panes=(), kept=(), grow=(), still=()):
    """Drags the grip of a window laid out from a template by (120, 90): the controls in bottom keep their distance from
    the bottom edge and their place across, the panes take the added height from the same top, the controls in kept
    and the elements still names stay, the elements grow names take the added height. Then the caption moves the window
    and its size stays; then the grip takes it back to its opening size, every control at its template place."""
    ids = [*bottom, *panes, *kept]
    look = lambda: page.evaluate(TEMPLATE, [selector, GAME, ids, [*grow, *still]])
    at = lambda measured, id: measured['controls'][ids.index(id)]
    near = lambda a, b, limit=1: all(abs(p - q) <= limit for p, q in zip(a, b))
    first = look(); out = {'opened': first}
    assert first['grip'] and first['grip'][2] != 'none', (name, first)
    left, top, width, height = first['rect']; right, low = first['area']
    want = [min(width + 120, right - left), min(height + 90, low - top)]
    drag(page, first['grip'], 120, 90)
    grown = out['grown'] = settle(page, look, lambda m: near(m['rect'][2:], want, 1.5), (name, 'size', want))
    assert near(grown['rect'][:2], [left, top]), (name, 'corner', out)
    added = grown['rect'][3] - height
    edge = lambda measured, box: measured['rect'][1] + measured['rect'][3] - box[1]
    for id in bottom:
        a, b = at(first, id), at(grown, id)
        assert abs(edge(first, a) - edge(grown, b)) <= 1 and abs(a[0] - b[0]) <= 1 and near(a[2:], b[2:]), (name, id, 'bottom', out)
    for id in panes:
        a, b = at(first, id), at(grown, id)
        assert near(a[:3], b[:3]) and abs(b[3] - a[3] - added) <= 1.5, (name, id, 'pane', out)
    for id in kept:
        assert near(at(first, id), at(grown, id)), (name, id, 'kept', out)
    for i, element in enumerate(grow):
        a, b = first['more'][i], grown['more'][i]
        assert near(a[:3], b[:3]) and abs(b[3] - a[3] - added) <= 1.5, (name, element, 'grows', out)
    for i, element in enumerate(still, start=len(grow)):
        assert near(first['more'][i], grown['more'][i]), (name, element, 'still', out)
    # The caption moves the larger window and its size stays: the dialog's window rectangle has the new size.
    caption = page.locator(selector + ' > .nd-caption').bounding_box()
    sx, sy = caption['x'] + 24, caption['y'] + caption['height'] / 2
    page.mouse.move(sx, sy); page.mouse.down(); page.mouse.move(sx - 40, sy - 30, steps=5); page.mouse.up()
    settle(page, look, lambda m: not near(m['rect'][:2], grown['rect'][:2]), (name, 'moved'))
    page.wait_for_timeout(300); moved = out['moved'] = look()
    assert near(moved['rect'][2:], grown['rect'][2:]), (name, 'a move keeps the size', out)
    # Back to the opening size and no further: every control at its template place in the window again.
    drag(page, moved['grip'], -2000, -2000)
    small = out['shrunk'] = settle(page, look, lambda m: near(m['rect'][2:], [width, height], 1.5), (name, 'opening size'))
    inside = lambda measured, box: [box[0] - measured['rect'][0], box[1] - measured['rect'][1], *box[2:]]
    for id in ids:
        assert near(inside(first, at(first, id)), inside(small, at(small, id))), (name, id, 'back', out)
    page.screenshot(path=str(OUT / f'{name}.png'))
    return out


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        busy = lambda kind: poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'", kind)
        def close(kind):
            node = page.locator(f'[data-browser-options="{kind}"]'); node.get_by_role('button', name='Close window', exact=True).click(); node.wait_for(state='detached')
        def options(kind, item, ready):
            menu(page, item); page.locator(f'[data-browser-options="{kind}"]').wait_for(state='visible', timeout=60000); ready(); page.wait_for_timeout(300)
            out[kind] = resize(page, f'[data-browser-options="{kind}"] [role=dialog]', kind); close(kind)
        options('keybind', '^Keybind Options', lambda: busy('keybind'))
        options('behavior', '^Behavior Options', lambda: page.locator('[data-browser-options="behavior"] [data-behavior-all="on"]:not([disabled])').first.wait_for(state='visible', timeout=60000))
        options('debug', '^Debug Options', lambda: busy('debug'))
        # Only Goals has bulk buttons, so compare the frames around the lists.
        opened = out['behavior']['opened']
        for step, measured in out['behavior'].items():
            goals, affinity = measured['goals']
            added = measured['rect'][3] - opened['rect'][3]
            assert goals > 0 and abs(goals - affinity) <= 1, (step, measured)
            assert abs(goals - opened['goals'][0] - added / 2) <= 1.5, (step, measured)
        assert out['debug']['opened']['grow'], out
        # Tools > Breed...: the Refresh and Help row is its footer.
        page.get_by_role('menubar').get_by_role('menuitem', name='Tools', exact=True).click(); page.get_by_role('menuitem', name=re.compile('^Breed')).click()
        page.locator('[data-browser-options="breed"]').wait_for(state='visible', timeout=60000); busy('breed'); page.wait_for_timeout(300)
        out['breed'] = resize(page, '[data-browser-options="breed"] [role=dialog]', 'breed'); assert out['breed']['opened']['footer'], out['breed']; close('breed')
        # File > File Manager...: its two lists take the added height.
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click(); page.get_by_role('menuitem', name='File Manager...', exact=True).click()
        page.locator('[data-browser-options="local-files"]').wait_for(state='visible', timeout=60000)
        page.wait_for_function("()=>!document.querySelector('[data-browser-options=local-files] [data-local-files-list]').textContent.includes('Reading')", timeout=30000); page.wait_for_timeout(300)
        out['localFiles'] = resize(page, '[data-browser-options="local-files"] [role=dialog]', 'local-files'); assert len(out['localFiles']['opened']['grow']) == 2, out['localFiles']; close('local-files')
        # The Help viewer's topic window, with its own minimum, inside the viewer's layer.
        page.get_by_role('menubar').get_by_role('menuitem', name='Help', exact=True).click(); page.get_by_role('menuitem', name=re.compile(r'^Help\.\.\.$')).click()
        viewer = page.locator('[data-help-viewer=true]'); viewer.locator('[data-help-topics=true]').wait_for(state='visible', timeout=60000)
        viewer.locator('[data-help-topics=true] [role=treeitem][data-help-row="Petz Reframed"] + [role=group] > [role=treeitem]').first.dblclick()
        viewer.locator('[data-help-region=body]').wait_for(state='visible', timeout=15000)
        topic = '[data-help-viewer=true] > .nd-window:not([data-help-topics])'
        out['help'] = resize(page, topic, 'help', area='[data-help-viewer=true]', minimum=[320, 240])
        viewer.get_by_label('Close', exact=True).click(); viewer.wait_for(state='hidden', timeout=15000)
        # Help > Report a Bug...: "What happened?" takes the added height, inside the game area.
        page.get_by_role('menubar').get_by_role('menuitem', name='Help', exact=True).click(); page.get_by_role('menuitem', name='Report a Bug...', exact=True).click()
        bug = 'dialog[data-bug-report]'; page.locator(bug).wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        out['bugReport'] = resize(page, bug, 'bug-report', area=GAME); assert len(out['bugReport']['opened']['grow']) == 1, out['bugReport']
        page.keyboard.press('Escape'); page.locator(bug).wait_for(state='detached', timeout=15000)
        # The original game's General Options: Cancel and Help (no OK: the options apply as they are changed) stay at its
        # bottom edge; the native Show On-screen Tips and Reset controls, and the port's groups, stay
        # where they are.
        open_general(page); page.locator(DIALOG).wait_for(state='visible', timeout=60000); page.wait_for_timeout(500)
        out['generalOptions'] = template_resize(page, DIALOG, 'general-options', bottom=[1, 2, 9], kept=[0x3fd, 1139], still=['[data-port-general-options] [data-options-group]'])
        control(page, 2).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        # About: the credits list takes the added height and so does the "Petz 5 Original" frame around it; the Version
        # line and OK below it keep their distance from the bottom edge; the port's own box above stays.
        about = '[data-native-dialog-id="129"]'
        help_menu(page, r'^About\.\.\.$'); page.locator(about).wait_for(state='visible', timeout=60000); page.wait_for_timeout(500)
        out['about'] = template_resize(page, about, 'about', bottom=[1, 165], panes=[1079], grow=['[data-port-about] [data-window-grow]'], still=['[data-port-about-list]'])
        page.locator(f'{about} [data-native-control-id="1"]').click(); page.locator(about).wait_for(state='detached', timeout=60000)
        # Phone mode keeps its own layout: with the page narrower than 1056 pixels the grip is not shown.
        menu(page, '^Keybind Options'); page.locator('[data-browser-options="keybind"]').wait_for(state='visible', timeout=60000); busy('keybind')
        page.set_viewport_size({'width': 700, 'height': 600}); page.wait_for_timeout(500)
        out['phoneGrip'] = page.evaluate("()=>getComputedStyle(document.querySelector('[data-browser-options=keybind] [data-window-grip]')).display")
        page.set_viewport_size({'width': 1200, 'height': 900}); page.wait_for_timeout(500)
        assert out['phoneGrip'] == 'none', out
        close('keybind')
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
