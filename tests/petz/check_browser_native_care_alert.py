"""Petz Care Alert (dialog 177, 40f1f0) on the production page with empty browser storage.

PETZ_SKIP_PREGAME starts in the Adoption Center. Round one adopts the pets of
both slots (two registry rows), round two adopts one more (three rows). Between
rounds the Adoption Center is requested through the original SetArea (4ceb10),
the call the Go To menu makes, because Adopt Now always ends in the Family Room.
Round three's Adopt Now then reaches 40fef0 with three adopted pets, so the
alert opens before naming. The check requires its count text, the three names,
the closed-up empty rows, painted portraits, and that Cancel adopts nothing;
the next alert's Proceed leads to the naming dialog and a fourth durable pet.
The page runs in the main-thread runtime by default; --runtime worker uses the
worker runtime (native state is read where the Application runs)."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.native_dialog_geometry import check_dialog_geometry
from tests.petz.check_browser_native_goto import AREA, BUTTON
from tests.petz.built_pets import names

ROLES = ('adopted', 'secondAdopted', 'thirdAdopted', 'fourthAdopted')  # the pets adopted here (tests/petz/test-pets.js ADOPTION_NAMES)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='main')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, origin, args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


def run(browser, origin, runtime):
    NAMES = [names()[role] for role in ROLES]
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    snapshot = "()=>{const s=entryModule.applicationSession.snapshot();return{tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"

    def poll(expression, arg=None, timeout=240):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = page.evaluate(snapshot)
            if state['error'] or errors:
                raise RuntimeError(state['error'] or '\n'.join(errors))
            if page.evaluate(expression, arg):
                return
            page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)

    def tick():
        return page.evaluate(snapshot)['tick']

    def wait(ticks):
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + ticks)

    def area():
        return native(page, AREA)

    def press(index):
        point = native(page, BUTTON, ['global66aacc', 0x3c60 + index * 16])
        page.mouse.move(point['x'], point['y']); page.mouse.down()
        wait(2)
        page.mouse.up()

    def fill(slots):
        for _ in range(slots):
            free = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
            if free < 0:
                break
            press(free)
            poll("()=>document.querySelector('[data-native-popup=true]')!==null")
            page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
            page.locator('[data-native-submenu-panel] [data-command-id="3015"]').click()
            until = time.monotonic() + 120
            while native(page, "(R,C,G,i)=>R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]===null", free):
                assert time.monotonic() < until, 'no pet arrived in slot ' + str(free)
                page.wait_for_timeout(100)
        wait(40)

    def adopt(names, alert=None):
        """Adopt Now; name pets from names in turn, decline once names run out."""
        press(2)
        adopted, alerts = [], []
        deadline = time.monotonic() + 180
        while time.monotonic() < deadline:
            state = page.evaluate(snapshot)
            if state['error'] or errors:
                raise RuntimeError(state['error'] or '\n'.join(errors))
            if area() == 'Family Room':
                break
            dialog = page.locator('[role=dialog][data-native-dialog-id]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity == '177':
                    alerts.append(alert(page) if alert else None)
                elif identity == '163':
                    if len(adopted) < len(names):
                        name = names[len(adopted)]
                        field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
                        field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(name)
                        page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                        page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                        page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
                        adopted.append(name)
                    else:
                        page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
                elif alert is None or not alerts:
                    raise AssertionError('Unexpected dialog ' + identity)
                page.wait_for_timeout(100)
                continue
            if alert and alerts and not adopted and not page.locator('[role=dialog]').count() and area() == 'Adoption Center':
                # Cancel adopted nothing and kept the Adoption Center; Adopt Now again.
                # A worker's alert reaches the page late and stops ticks, so a dialog also ends the wait.
                poll("t=>entryModule.applicationSession.snapshot().application.tick>=t||document.querySelector('[role=dialog]')!==null", tick() + 4)
                if area() == 'Adoption Center' and not page.locator('[role=dialog]').count():
                    press(2)
            page.wait_for_timeout(100)
        assert area() == 'Family Room', area()
        return adopted, alerts

    def adoption_center():
        native(page, """async R=>{const {createNativeOberonInitialization}=await import('/petz/native-oberon-initialization.js'),w=R.owners.world;
            createNativeOberonInitialization(w).request(w.global66a810,Uint8Array.from([...'Adoption Center\\0'].map(c=>c.charCodeAt(0))));return true;}""")
        until = time.monotonic() + 120
        while area() != 'Adoption Center':
            assert time.monotonic() < until, area()
            page.wait_for_timeout(100)
        wait(20)

    def inspect(page):
        # Portrait statics 1140..1148 are hidden frames; each portrait sits above
        # its name label (template: frame 43,34,77,55 over label 32,89,99,8 units).
        details = page.evaluate("""()=>{const d=[...document.querySelectorAll('[role=dialog][data-native-dialog-id="177"]')].at(-1),c=id=>d.querySelector(`[data-native-control-id="${id}"]`),
            shown=id=>{const e=c(id);return e!==null&&getComputedStyle(e).display!=='none';},rect=id=>{const e=c(id).getBoundingClientRect(),b=d.getBoundingClientRect();return[e.left-b.left,e.top-b.top,e.width,e.height];};
            return{title:d.getAttribute('aria-label'),count:c(1160).textContent,names:[1150,1151,1152].map(id=>c(id).textContent),
              shownCells:[1150,1151,1152,1153,1154,1155,1156,1157,1158].filter(shown),shownTexts:[1161,1162,1163,1166,1167].filter(shown),
              cells:[1150,1151,1152].map(id=>{const [l,t,w,h]=rect(id),sx=w/99,sy=h/8;return[l+11*sx+2,t-55*sy+2,77*sx-4,55*sy-4];}),buttons:[1,2].map(id=>rect(id)),height:d.getBoundingClientRect().height};}""")
        canvas = page.evaluate("""cells=>{const d=[...document.querySelectorAll('[role=dialog][data-native-dialog-id="177"]')].at(-1),k=d.querySelector('canvas'),copy=document.createElement('canvas'),x=copy.getContext('2d'),b=d.getBoundingClientRect(),o=k.getBoundingClientRect();copy.width=k.width;copy.height=k.height;x.drawImage(k,0,0);
            return cells.map(([l,t,w,h])=>{const p=x.getImageData(Math.round(l-(o.left-b.left)),Math.round(t-(o.top-b.top)),Math.max(1,Math.round(w)),Math.max(1,Math.round(h))).data,colors=new Set();for(let i=0;i<p.length;i+=4)colors.add((p[i]<<16)|(p[i+1]<<8)|p[i+2]);return colors.size;});}""", details['cells'])
        details['portraitColors'] = canvas
        details['layout'] = check_dialog_geometry(page, 177, placed_by_procedure=True)  # WM_INITDIALOG moves the rows and fits the dialog to the pets
        return details

    poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
    assert area() == 'Adoption Center'
    fill(2)
    first, _ = adopt(NAMES[:2])
    assert native(page, "R=>R.owners.world.global66aa04") == len(first) == 2, first
    adoption_center()
    fill(1)
    second, _ = adopt(NAMES[2:3])
    assert native(page, "R=>R.owners.world.global66aa04") == 3 and second == NAMES[2:3], second
    adoption_center()
    fill(1)
    decisions = []

    def alert(page):
        details = inspect(page)
        choice = '2' if not decisions else '1'
        decisions.append(choice)
        page.locator(f'[role=dialog][data-native-dialog-id="177"] [data-native-control-id="{choice}"]').click()
        page.wait_for_timeout(200)
        return details

    third, alerts = adopt(NAMES[3:4], alert)
    details = alerts[0]
    assert details['title'] == 'Petz Care Alert!', details
    assert details['count'].endswith('you already have 3 Petz right now.'), details
    assert details['names'] == NAMES[:3], details
    assert details['shownCells'] == [1150, 1151, 1152] and details['shownTexts'] == [1161, 1166], details
    assert all(colors > 8 for colors in details['portraitColors']), details
    assert decisions[0] == '2' and '1' in decisions and third == NAMES[3:4], (decisions, third)
    assert native(page, "R=>R.owners.world.global66aa04") == 4
    wait(20)
    heads = page.evaluate("async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}")
    assert heads == sorted(n + '.pet' for n in NAMES), heads
    assert not errors, errors
    result = {'alert': details, 'alerts': len(alerts), 'decisions': decisions, 'adopted': first + second + third, 'heads': heads, 'tick': tick()}
    context.close()
    return result


if __name__ == '__main__':
    main()
