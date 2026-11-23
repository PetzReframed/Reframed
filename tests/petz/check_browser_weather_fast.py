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
scene every idle particle parks. Then, with real mouse input, the Case is
lifted and dropped in the Beach and a starter toy is dropped and another thrown
in the Adoption Center: the updates per second over the 4 s after each release
stay at least half the idle rate measured just before (each falls with Alpo
physics, which once sent scene order down its live path over every sprite), and
no page error occurs. The page runs in its
default worker runtime; --runtime main pins the main-thread runtime."""
import argparse, json, sys, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, open_general, control, DIALOG
from tests.petz.native_application_context import application_worker, native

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


# The Case's handle (+3bb0), and a physical starter toy (+3669) not held and not the one flung before, as page points.
CASE = """(R,C,G)=>{const {world,heap,windows}=R.owners,a=G.__flung=world.global66ab54,b=heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();
 const h=[0,4,8,12].map(o=>d.getInt32(0x3bb0+o,true));return{x:r.left+(h[0]+h[2])/2*r.width/c.clientWidth,y:r.top+(h[1]+h[3])/2*r.height/c.clientHeight,mode:d.getInt32(0x3c10,true),held:a.execution.field3c38!==null};}"""
TOY = """(R,C,G)=>{const {world,heap,windows}=R.owners,area=world.global66a820,c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();
 for(let i=area.field114-1;i>=0;i--){const a=heap.readPointer(area.field110,i*4);if(!a)continue;const b=heap.bytes(a);if(b.length<0x3c84||b[0x3669]!==1||a.execution.field3c38!==null||a===G.__flung)continue;const d=new DataView(b.buffer,b.byteOffset,b.length),q=[0x140,0x144,0x148,0x14c].map(o=>d.getInt32(o,true));
  if(q[2]-q[0]<8||q[3]-q[1]<8||q[1]<60)continue;G.__flung=a;return{x:r.left+(q[0]+q[2])/2*r.width/c.clientWidth,y:r.top+(q[1]+q[3])/2*r.height/c.clientHeight,table:(a.execution.field0?.rva??a.execution.field0?.address??0).toString(16)};}return null;}"""


# The flung sprite's Alpo physics mode (+3c10: 0 in the air, 3 landing) and rectangle bottom.
FLUNG = "(R,C,G)=>{const b=R.owners.heap.bytes(G.__flung),d=new DataView(b.buffer,b.byteOffset,b.length);return[d.getInt32(0x3c10,true),d.getInt32(0x14c,true)];}"


def rate(page, tick, ms):
    t0, k0 = time.monotonic(), tick()
    low, seen = native(page, STATE)['parked'], []
    while time.monotonic() - t0 < ms / 1000:
        page.wait_for_timeout(250); low = min(low, native(page, STATE)['parked']); seen.append(native(page, FLUNG))
    return round((tick() - k0) / (time.monotonic() - t0), 1), low, seen


def fling(page, tick, point, rise, throw):
    """Real input: press on the point, lift it by rise pixels, release (moving fast when thrown)."""
    page.mouse.move(point['x'], point['y']); page.mouse.down(); k = tick()
    while tick() < k + 3: page.wait_for_timeout(30)
    for step in range(1, 7):
        page.mouse.move(point['x'] + step * 4, point['y'] - rise * step / 6)
        if not throw or step < 4:
            k = tick()
            while tick() < k + 1: page.wait_for_timeout(20)
    page.mouse.up(); page.mouse.move(1150, 880)


def airborne(page, tick, name, point, rise, throw):
    """Updates per second with nothing moving, then over the 4 s after the release."""
    idle, _, before = rate(page, tick, 3000)
    fling(page, tick, point, rise, throw)
    after, low, seen = rate(page, tick, 4000)
    result = {'what': name, 'idleTps': idle, 'afterReleaseTps': after, 'lowestParked': low,
              'modes': sorted({m for m, _ in seen}), 'bottoms': [before[-1][1], min(b for _, b in seen), seen[-1][1]]}
    print(json.dumps(result), file=sys.stderr, flush=True)
    return result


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
        # Things in the air (reported case): the Case lifted and dropped in the Beach,
        # a starter toy dropped and one thrown in the Adoption Center. Each falls with
        # Alpo physics (modes 0/3), which once sent scene order (4c1ce0) down its
        # live path over all 400 sprites; the update rate must stay near the idle one.
        out['airborne'] = []
        go(page, tick, 'Beach'); settled(page, True)
        # The first lift brings the Case up from the bottom edge, where it stays; the second drops it.
        out['airborne'].append(airborne(page, tick, 'Case moved up (Beach)', native(page, CASE), 220, False))
        out['airborne'].append(airborne(page, tick, 'Case lifted and dropped (Beach)', native(page, CASE), 220, False))
        go(page, tick, 'Adoption Center'); settled(page, True)
        for name, throw in (('toy dropped (Adoption Center)', False), ('toy thrown (Adoption Center)', True)):
            toy = native(page, TOY); assert toy, 'a physical starter toy'
            out['airborne'].append(airborne(page, tick, name, toy, 200, throw))
            settled(page, True)
        for a in out['airborne']:
            assert a['afterReleaseTps'] >= 0.5 * a['idleTps'], out['airborne']
            assert a['bottoms'][1] < a['bottoms'][0] or set(a['modes']) & {0, 3}, ('it was lifted', a)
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
