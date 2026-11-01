"""Fast weather (port setting) on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center, which holds the
weather controller's 320 particles (256 rain, 64 snow). With the switch on by
default every idle particle parks (native-weather-dormancy.js) within a few
updates. Options > General Options shows "Fast weather (port)" checked in its
browser settings panel; unchecked it is stored as false in localStorage, every
particle wakes (none parked) and the game keeps running; after a reload it is
still off and nothing parks; checked again it is stored as true and the
particles park again. Go To then visits the Back Yard, Beach, Snow Scene and
South Seas (256 or 320 particles each) and the Family Room (none): in each
scene every idle particle parks, and no page error occurs. The page runs in its
default worker runtime; --runtime main pins the main-thread runtime."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start, open_general, control, DIALOG
from tests.native_application_context import application_worker, native

EXTENSION = DIALOG + ' [data-port-general-options]'
LABEL = 'Fast weather (port)'
AREA = "R=>{const b=R.owners.world.global66a820.field32a;return String.fromCharCode(...b.slice(0,b.indexOf(0)));}"
# Particles in the current Area (Rain 5bcc40, Snow 5bcf94), idle ones, and the parked count.
STATE = """R=>{const {world,heap}=R.owners,area=world.global66a820,d=world.nativeWeatherDormancy;let all=0,idle=0;
 for(let i=0;i<area.field114;i++){const a=heap.readPointer(area.field110,i*4);const t=a?.execution?.field0?.address;if(t!==0x5bcc40&&t!==0x5bcf94)continue;all++;if(!a.execution.flag3c74&&!a.execution.flag3c75)idle++;}
 return{all,idle,parked:d?d.count:null,enabled:d?d.enabled:null};}"""
# Go To through the Case's button 3 (the Adoption Center's own button while it is current).
BUTTON = """(R,C,G,[global,offset])=>{const {world,heap,windows}=R.owners,actor=world[global],shell=world.getShlGlobals(),b=heap.bytes(actor,offset,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();
 const [l,t,rt,bt]=[0,4,8,12].map(o=>d.getInt32(o,true));return{x:r.left+(l+rt)/2*r.width/client.clientWidth,y:r.top+(t+bt)/2*r.height/client.clientHeight};}"""


def dismiss(page):
    notice = page.locator('dialog[role=alertdialog][open]')
    if notice.count():
        notice.first.get_by_role('button').first.click(); return True
    dialog = page.locator('[role=dialog]')
    if dialog.count() and not dialog.last.get_attribute('data-native-dialog-id') == '128':
        for c in ('10001', '10002', '1', '2'):
            b = dialog.last.locator(f'[data-native-control-id="{c}"]')
            if b.count() and b.is_enabled(): b.click(); return True
    return False


def settled(page, expect_parked, timeout=180):
    """Waits until every idle particle is parked (or, switched off, none is)."""
    until = time.monotonic() + timeout
    while True:
        s = native(page, STATE)
        if (s['parked'] == s['idle']) if expect_parked else (s['parked'] == 0): return s
        assert time.monotonic() < until, s
        dismiss(page); page.wait_for_timeout(200)


def go(page, tick, dest):
    cur = native(page, AREA)
    if cur == dest: return
    g, o = ('global66ab54', 0x3ca4) if cur != 'Adoption Center' else ('global66aacc', 0x3c90)
    for attempt in range(4):
        pt = native(page, BUTTON, [g, o]); page.mouse.move(pt['x'], pt['y']); page.mouse.down(); t = tick(); u = time.monotonic() + 120
        while tick() < t + 2:
            assert time.monotonic() < u, 'Go To press'; page.wait_for_timeout(30)
        page.mouse.up()
        try:
            page.wait_for_function("()=>document.querySelector('[data-native-track-popup=true]')!==null", timeout=20000); break
        except Exception:
            dismiss(page)
    page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{dest}")').click()
    u = time.monotonic() + 240
    while native(page, AREA) != dest:
        assert time.monotonic() < u, ('no arrival', dest); dismiss(page); page.wait_for_timeout(100)
    page.mouse.move(1150, 880)


def switch(page, poll, on):
    open_general(page)
    extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
    box = extension.get_by_label(LABEL, exact=True)
    was = box.is_checked()
    if on: box.check()
    else: box.uncheck()
    poll("v=>localStorage.getItem('petz-port.weather-fast')===v", 'true' if on else 'false')
    control(page, 2).click()   # Cancel: the original options stay; the browser setting applied at once
    page.locator(DIALOG).wait_for(state='detached', timeout=60000)
    return was


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        assert page.evaluate("()=>localStorage.getItem('petz-port.weather-fast')") is None
        assert native(page, AREA) == 'Adoption Center'
        out['adoption'] = settled(page, True)
        assert out['adoption']['all'] == 320 and out['adoption']['enabled'] is True, out
        assert switch(page, poll, False) is True, 'on by default'
        out['off'] = settled(page, False); assert out['off']['enabled'] is False, out
        t = tick(); page.wait_for_timeout(1500); assert tick() > t, 'the game runs on'
        assert not errors, errors
        page.close()

        page, errors, poll, tick = start(context, origin, runtime)
        page.wait_for_timeout(2000)
        out['reloaded'] = native(page, STATE)
        assert out['reloaded']['enabled'] is False and out['reloaded']['parked'] == 0, out
        assert switch(page, poll, True) is False, 'the stored choice is shown'
        out['on'] = settled(page, True); assert out['on']['all'] == 320, out
        out['scenes'] = {}
        for dest in ('Back Yard', 'Beach', 'Snow Scene', 'South Seas', 'Family Room'):
            go(page, tick, dest)
            t = tick()
            while tick() < t + 15: dismiss(page); page.wait_for_timeout(100)
            out['scenes'][dest] = settled(page, True)
        assert [out['scenes'][s]['all'] for s in ('Back Yard', 'Beach', 'Snow Scene', 'South Seas', 'Family Room')] == [320, 256, 320, 256, 0], out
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
