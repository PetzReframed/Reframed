"""Captioned windows move by their captions, with real pointer input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. General Options
(dialog 128, with the port's settings group attached below it), Sound Options
(a port panel), About (dialog 129), Help Topics (the help viewer), the Petz
Profile (dialog 183), the Return dialog 161 opened from it and the message box
that refuses the return (the male cat waits at the Petz door) are each dragged
by the caption: the window follows the pointer exactly (a native dialog's
GetWindowRect and ClientToScreen report the new place, and its DOM window box
is that rectangle), a drag far past each corner leaves the window wholly
inside the 1024x768 game area touching that corner, keyboard focus stays where
it was, no mouse event reaches the page below, a press on the caption's close
button moves nothing, and OK, Cancel or Close still work afterwards. A page
without PETZ_SKIP_PREGAME shows the first Intro page (dialog 2006): its template
has a caption (without a close button), so it moves the same way. Name Your Pet
(dialog 163, reached by Pick A Pet, Alley Cat and Adopt Now in a fresh profile)
has no caption: a press at its top edge and a drag move nothing.
--runtime main pins the main-thread runtime; the default is the worker runtime.
"""
import argparse
import json
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, control
from tests.petz.check_browser_native_goto import AREA, travel, press
from tests.petz.check_browser_native_help_menu import help_menu
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.built_pets import names, pet_files, pet_id

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'draggable-dialogs'
GAME = '[aria-label="Petz game"]'
# The drawn box of a window (with General Options' attached group) and the game area, in page pixels.
# game: the shown game area, from the game view's top down (the rows above it are cut off, and a window stays below that edge).
BOX = """s=>{const e=document.querySelector(s),r=[e,...e.querySelectorAll('[data-port-general-options]')].map(n=>n.getBoundingClientRect()),w=document.querySelector('[aria-label="Petz game"]'),g=w.getBoundingClientRect(),top=Math.max(g.top,w.closest('[data-game-view]')?.getBoundingClientRect().top??g.top);
 return{box:[Math.min(...r.map(b=>b.left)),Math.min(...r.map(b=>b.top)),Math.max(...r.map(b=>b.right)),Math.max(...r.map(b=>b.bottom))],game:[g.left,top,g.right,g.bottom],layout:[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight]};}"""
# Records the window handles the dialog platform creates from now on (the dialog's comes first).
HOOK = """R=>{const m=R.owners.messages;if(!m.captionDragMade){const create=m.createWindow;m.captionDragMade=[];m.createWindow=(...a)=>{const h=create.apply(m,a);m.captionDragMade.push(h);return h;};}m.captionDragMade.length=0;return true;}"""
# GetWindowRect and ClientToScreen(0,0) of that first window, read as native code reads them.
NATIVE_RECT = """R=>{const {world,heap,messages}=R.owners,h=messages.captionDragMade[0],raw=heap.registerStackStorage(new Uint8Array(24));
 try{if(!world.getWindowRect(h,raw))return null;const p=heap.bytes(raw,16,8);world.clientToScreen(h,p);const d=new DataView(raw.buffer,raw.byteOffset,24);return{rect:[0,4,8,12].map(o=>d.getInt32(o,true)),client:[d.getInt32(16,true),d.getInt32(20,true)]};}finally{heap.releaseStackStorage(raw);}}"""
# Mouse events while a caption is dragged: no mousedown or mouseup at all (the game's input reads them on the
# page), no mousemove while the button is down, no click outside the window; and the focused element.
WATCH = """s=>{window.captionDragMice=[];window.captionDragWindow=s;if(!window.captionDragWatch){window.captionDragWatch=true;document.addEventListener('pointerdown',()=>{window.captionDragDown=true;},true);document.addEventListener('pointerup',()=>{window.captionDragDown=false;},true);for(const t of ['mousedown','mouseup','mousemove','click'])document.addEventListener(t,e=>{if(t==='mousemove'&&!window.captionDragDown||t==='click'&&e.target.closest?.(window.captionDragWindow))return;window.captionDragMice.push(t+':'+(e.target.className||e.target.tagName));},true);}window.captionDragFocus=document.activeElement;return true;}"""
SEEN = "()=>({mice:window.captionDragMice,focusKept:document.activeElement===window.captionDragFocus})"


def drag(page, caption, dx, dy, x=24):
    b = caption.bounding_box()
    sx, sy = b['x'] + x, b['y'] + b['height'] / 2
    page.mouse.move(sx, sy); page.mouse.down()
    for i in range(1, 6):
        page.mouse.move(sx + dx * i / 5, sy + dy * i / 5)
    page.mouse.up()
    page.wait_for_timeout(250)  # a worker runtime's DOM writes reach the page asynchronously


def settle(page, selector, before, expect):
    # Waits for the drawn box to reach the expected place (worker writes are asynchronous).
    for _ in range(80):
        now = page.evaluate(BOX, selector)
        if expect(now): return now
        page.wait_for_timeout(100)
    raise AssertionError((selector, before, page.evaluate(BOX, selector)))


def check_window(page, selector, caption, name, native_dialog=False, close=None):
    """Drags the window by (60, 40), then far past the top-left and bottom-right corners."""
    out = {}
    start_box = page.evaluate(BOX, selector)
    near = lambda a, b: abs(a - b) <= 0.6
    if native_dialog:
        first = native(page, NATIVE_RECT)
        out['nativeBefore'] = first
        assert first['rect'][:2] == start_box['layout'][:2], (name, first, start_box)
    if close is not None:
        # A press on the caption's close button is not a caption press.
        b = close.bounding_box(); page.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); page.mouse.down()
        page.mouse.move(b['x'] - 80, b['y'] + 60, steps=4); page.mouse.up(); page.wait_for_timeout(300)
        assert page.evaluate(BOX, selector)['box'] == start_box['box'], (name, 'close button press moved the window')
        assert page.locator(selector).is_visible(), (name, 'a press released off the close button does not close')
    page.evaluate(WATCH, selector)
    drag(page, caption, 60, 40)
    moved = settle(page, selector, start_box, lambda n: near(n['box'][0], start_box['box'][0] + 60) and near(n['box'][1], start_box['box'][1] + 40))
    out['moved'] = [moved['box'][0] - start_box['box'][0], moved['box'][1] - start_box['box'][1]]
    if native_dialog:
        after = native(page, NATIVE_RECT)
        out['nativeMoved'] = after
        r0, r1 = first['rect'], after['rect']
        assert [r1[i] - r0[i] for i in range(4)] == [60, 40, 60, 40], (name, first, after)
        assert [after['client'][i] - first['client'][i] for i in range(2)] == [60, 40], (name, first, after)
        assert r1[:2] == moved['layout'][:2], (name, after, moved)
    g = start_box['game']
    drag(page, caption, -3000, -3000)
    corner = settle(page, selector, moved, lambda n: near(n['box'][0], g[0]) and near(n['box'][1], g[1]))
    drag(page, caption, 3000, 3000)
    far = settle(page, selector, corner, lambda n: near(n['box'][2], g[2]) and near(n['box'][3], g[3]))
    out['corners'] = [corner['box'], far['box'], g]
    assert all(far['box'][i] >= g[i] - 0.6 for i in (0, 1)) and all(corner['box'][i] <= g[i] + 0.6 for i in (2, 3)), (name, out)
    if native_dialog:
        last = native(page, NATIVE_RECT)
        assert last['rect'][:2] == far['layout'][:2], (name, last, far)
        out['nativeFar'] = last
    seen = page.evaluate(SEEN)
    assert seen['mice'] == [] and seen['focusKept'], (name, seen)
    page.screenshot(path=str(OUT / f'{name}.png'))
    return out


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        dialog = '[data-native-dialog-id="128"]'
        native(page, HOOK); open_general(page)
        page.locator(dialog + ' [data-port-general-options]').wait_for(state='visible', timeout=60000)
        page.wait_for_timeout(500)
        control(page, 2).focus()
        out['generalOptions'] = check_window(page, dialog, page.locator(dialog + ' > .nd-caption'), f'general-options-{runtime}', native_dialog=True, close=page.locator(dialog + ' > .nd-caption .nd-close'))
        control(page, 2).click(); page.locator(dialog).wait_for(state='detached', timeout=60000)

        menu(page, '^Sound Options'); sound = '[data-browser-options="sound"] [role=dialog]'
        page.locator(sound).wait_for(state='visible', timeout=60000)
        poll("()=>document.querySelector('[data-browser-options=sound] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        out['soundOptions'] = check_window(page, sound, page.locator(sound + ' .nd-caption'), f'sound-options-{runtime}', close=page.locator(sound + ' .nd-close'))
        page.locator(sound).get_by_role('button', name='Close window', exact=True).click(); page.locator(sound).wait_for(state='detached')

        about = '[data-native-dialog-id="129"]'
        native(page, HOOK); help_menu(page, r'^About\.\.\.$'); page.locator(about).wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        out['about'] = check_window(page, about, page.locator(about + ' > .nd-caption'), f'about-{runtime}', native_dialog=True)
        control_ok = page.locator(f'{about} [data-native-control-id="1"]'); control_ok.click(); page.locator(about).wait_for(state='detached', timeout=60000)

        help_menu(page, r'^Help\.\.\.$'); topics = '[data-help-topics=true]'
        page.locator(topics).wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        out['helpTopics'] = check_window(page, topics, page.locator(topics + ' .nd-caption'), f'help-topics-{runtime}', close=page.locator(topics + ' .nd-close'))
        page.locator('[data-help-viewer] .nd-close:visible').first.click()  # the shown window's X (a hidden window of the viewer can come first)

        # Petz Profile: the saved male cat, taken out of the Case in the Family Room.
        page.locator('input[type=file]').set_input_files({'name': (names()['maleCat']+'.pet'), 'mimeType': 'application/octet-stream', 'buffer': pet_files('maleCat')['maleCat'].read_bytes()})
        page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        admit_native_case_pet(page, poll)
        if page.locator('[data-native-popup="true"]').count():
            page.mouse.click(1190, 890); poll("()=>document.querySelector('[data-native-popup=true]')===null")
        index = native(page, "R=>{const s=R.owners.world.global66ab54.execution;return [s.field3d98.fieldc?.execution?.field3694??null,s.field3da8.fieldc?.execution?.field3694??null].indexOf("+str(pet_id(pet_files('maleCat')['maleCat']))+");}")
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 100)
        profile = '[data-native-dialog-id="183"]'
        native(page, HOOK); press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * index)
        page.locator(profile).wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        out['petzProfile'] = check_window(page, profile, page.locator(profile + ' > .nd-caption'), f'petz-profile-{runtime}', native_dialog=True, close=page.locator(profile + ' > .nd-caption .nd-close'))
        # Return opens dialog 161 over the moved profile; YES on it and on 162 reach the refusal message box.
        ret = '[data-native-dialog-id="161"]'
        native(page, HOOK); page.locator(f'{profile} [data-native-control-id="1268"]').click()
        page.locator(ret).wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        out['return'] = check_window(page, ret, page.locator(ret + ' > .nd-caption'), f'return-{runtime}', native_dialog=True)
        page.locator(f'{ret} [data-native-control-id="1"]').click(); page.locator(ret).wait_for(state='detached', timeout=60000)
        second = '[data-native-dialog-id="162"]'; page.locator(second).wait_for(state='visible', timeout=60000)
        page.locator(f'{second} [data-native-control-id="1"]').click(); page.locator(second).wait_for(state='detached', timeout=60000)
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000); page.wait_for_timeout(300)
        out['messageBox'] = check_window(page, '[role=alertdialog]', alert.locator('.nd-caption'), f'message-box-{runtime}')
        alert.get_by_role('button', name='OK', exact=True).click(); alert.wait_for(state='detached', timeout=60000)
        assert page.locator(profile).is_visible()
        page.locator(f'{profile} [data-native-control-id="2"]').click(); page.locator(profile).wait_for(state='detached', timeout=60000)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        return out
    finally:
        context.close()


def run_intro(browser, origin, runtime):
    """The first Intro page (dialog 2006) has a caption without a close button: it moves like the others."""
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.get_by_role('button', name='Run', exact=True).click()
        selector = '[data-native-dialog-id="2006"]'
        page.locator(selector).wait_for(state='visible', timeout=300000); page.wait_for_timeout(500)
        assert page.locator(selector + ' .nd-close').count() == 0, 'the Intro page has no close button'
        out = check_window(page, selector, page.locator(selector + ' > .nd-caption'), f'intro-{runtime}')
        assert not errors, errors
        return out
    finally:
        context.close()


# The page centre of an Adoption Center button rectangle (Adoption area +3c60 + 16 * index).
ADOPTION_BUTTON = """(R,C,G,i)=>{const {world,heap,windows}=R.owners,a=world.global66aacc,s=world.getShlGlobals(),b=heap.bytes(a,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(s.field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}"""


def run_name(browser, origin, runtime):
    """Name Your Pet (dialog 163) has no caption: a press at its top edge and a drag move nothing."""
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)

        def button(index):
            point = native(page, ADOPTION_BUTTON, index)
            page.mouse.move(point['x'], point['y']); page.mouse.down()
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
            page.mouse.up()
        free = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
        assert free >= 0, 'No free Adoption Center slot for Pick A Pet'
        button(free)  # Pick A Pet, then Alley Cat from the breed menu
        popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        popup.locator('[data-command-id]', has_text='Alley Cat').first.click()
        page.locator('[data-native-submenu-panel] [data-command-id="3015"]').click()
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        button(2)  # Adopt Now
        selector = '[data-native-dialog-id="163"]'
        page.locator(selector).wait_for(state='visible', timeout=120000); page.wait_for_timeout(500)
        assert page.locator(selector + ' .nd-caption').count() == 0, 'Name Your Pet has no caption'
        before = page.evaluate(BOX, selector)
        b = page.locator(selector).bounding_box(); page.mouse.move(b['x'] + 40, b['y'] + 2); page.mouse.down()
        page.mouse.move(b['x'] + 140, b['y'] + 82, steps=5); page.mouse.up(); page.wait_for_timeout(500)
        after = page.evaluate(BOX, selector)
        assert after['box'] == before['box'] and after['layout'] == before['layout'], (before, after)
        page.screenshot(path=str(OUT / f'name-{runtime}.png'))
        assert not errors, errors
        return {'dialog': selector, 'box': after['box']}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    assets = load_project_assets()
    servers = []
    for skip in (True, False):
        base = handler_for(assets, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': skip})

        class Handler(base):
            def log_message(self, *a): pass

        server = PetzHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        servers.append(server)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                out = run(browser, f'http://127.0.0.1:{servers[0].server_port}', args.runtime)
                out['intro'] = run_intro(browser, f'http://127.0.0.1:{servers[1].server_port}', args.runtime)
                out['name'] = run_name(browser, f'http://127.0.0.1:{servers[0].server_port}', args.runtime)
                (OUT / f'browser-{args.runtime}.json').write_text(json.dumps(out, indent=2), encoding='utf-8')
                print(json.dumps(out), flush=True)
            finally:
                browser.close()
    finally:
        for server in servers:
            server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
