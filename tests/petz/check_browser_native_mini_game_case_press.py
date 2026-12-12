"""A press on the Case lying over a scene's mini-game rectangle is the Case's alone (original-bug fix).

Production page, empty storage, PETZ_SKIP_PREGAME: the check adopts one pet in the Adoption Center (made in
code by the game itself), puts it away, goes to Arabia, answers the first-visit help message and drags the
Case so its Pick A Pet button lies over the vases (CheckForMiniGameStart 4adb70, rectangle 60,300-160,460)
while the left part of the vases stays uncovered. Then:
- a press on Pick A Pet opens the pet list and no "A pet is required to play the game." message;
- after Escape, a press on the uncovered vases still gives the original no-pet message (0x20a9).
Default worker runtime; argument main runs the main-thread runtime."""
import json, sys, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, BUTTON, travel, SNAPSHOT

INFO = r"""R=>{const {world:w,heap:h,windows,manager}=R.owners,sh=w.getShlGlobals(),c=w.global66ab54,d=new DataView(h.bytes(c).buffer,h.bytes(c).byteOffset),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();
 const rect=o=>[0,4,8,12].map(k=>d.getInt32(o+k,true));const app=w.global668a88??null;
 return{tick:sh.field368,b550:sh.field550,b554:sh.flag554,d2da:sh.flag2da,d2db:sh.flag2db,case:[c.execution.field140,c.execution.field144,c.execution.field148,c.execution.field14c],slot0:rect(0x3c74),goto:rect(0x3ca4),handle:rect(0x3bb0),transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  pets:manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution.field3694>=3000&&a.execution.field3694<4000).length};}"""


def main(runtime):
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class H(base):
        def log_message(self, *a): pass
    srv = PetzHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    log = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel='msedge', headless=True); page = b.new_context(viewport={'width': 1200, 'height': 900}).new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{srv.server_port}/petz/' + ('?runtime=main' if runtime == 'main' else ''))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        def poll(expr, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                st = page.evaluate(SNAPSHOT)
                if st['error'] or errors: raise RuntimeError(st['error'] or errors)
                if page.evaluate(expr, arg): return
                page.wait_for_timeout(50)
            raise AssertionError(expr)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        area = lambda: native(page, AREA)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        # Adopt one pet (answering any first-visit help box).
        page.wait_for_timeout(2000)
        while page.locator('[role=alertdialog] button').count(): page.locator('[role=alertdialog] button').first.click(); page.wait_for_timeout(300)
        free = native(page, "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}")
        if free >= 0:
            point = native(page, BUTTON, ['global66aacc', 0x3c60 + free * 16]); page.mouse.move(point['x'], point['y']); page.mouse.down(); wait(2); page.mouse.up()
            poll("()=>document.querySelector('[data-native-popup=true]')!==null")
            page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
            page.locator('[data-native-submenu-panel] [data-command-id="3015"]').click()
            until = time.monotonic() + 120
            while native(page, "(R,C,G,i)=>R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]===null", free):
                assert time.monotonic() < until; page.wait_for_timeout(100)
        wait(40); point = native(page, BUTTON, ['global66aacc', 0x3c60 + 32]); page.mouse.move(point['x'], point['y']); page.mouse.down(); wait(2); page.mouse.up()
        until = time.monotonic() + 180
        while area() != 'Family Room':
            assert time.monotonic() < until
            d = page.locator('[role=dialog][data-native-dialog-id]')
            if d.count() and d.last.get_attribute('data-native-dialog-id') == '163':
                page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
            page.wait_for_timeout(100)
        wait(30)
        # Put every pet away, then travel to Arabia.
        native(page, r"""async R=>{const {createNativeActorRemoval}=await import('/petz/native-actor-removal.js'),{world:w,manager}=R.owners;for(const a of manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution.field3694>=3000&&a.execution.field3694<4000))createNativeActorRemoval(w).invoke(a,a.execution.field0,0x6c,1);return true;}""")
        wait(10)
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Arabia'); wait(40)
        def boxes(): return page.evaluate("()=>[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map(d=>d.innerText.slice(0,80))")
        def close_box():
            ok = page.locator('[role=alertdialog] button').first
            if ok.count(): ok.click(); page.wait_for_timeout(300); return True
            return False
        info = native(page, INFO); log.append(['arabia', info, boxes()])
        close_box(); wait(10); log.append(['help closed', native(page, INFO), boxes()])
        def press_at(x, y, hold_ticks=2):
            t = native(page, INFO)['transform']; page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy']); page.mouse.down(); wait(hold_ticks); page.mouse.up()
        # Move the Case so its Go To and slot buttons lie in the vase rect: drag its handle.
        h = info['handle']; dx = 120 - info['goto'][0]; dy = 330 - info['goto'][1]
        t = info['transform']; hx, hy = (h[0] + h[2]) / 2, (h[1] + h[3]) / 2
        page.mouse.move(t['left'] + hx * t['sx'], t['top'] + hy * t['sy']); page.mouse.down(); wait(2)
        for k in range(1, 9): page.mouse.move(t['left'] + (hx + dx * k / 8) * t['sx'], t['top'] + (hy + dy * k / 8) * t['sy']); wait(1)
        page.mouse.up(); wait(30)
        info = native(page, INFO); log.append(['moved', info])
        s0 = info['slot0']; assert info['case'][0] > 60 and s0[1] < 460 and s0[2] > 60, info
        press_at((s0[0] + s0[2]) / 2, (s0[1] + s0[3]) / 2)
        poll("()=>document.querySelector('[data-native-popup=true]')!==null"); wait(20)
        caseBoxes = boxes(); log.append(['case press', native(page, INFO), caseBoxes])
        assert not any('pet is required' in x for x in caseBoxes), caseBoxes
        page.keyboard.press('Escape'); poll("()=>document.querySelector('[data-native-popup=true]')===null"); wait(10)
        press_at(75, 400)
        until = time.monotonic() + 60
        while not any('pet is required' in x for x in boxes()):
            assert time.monotonic() < until, boxes()
            page.wait_for_timeout(100)
        log.append(['vase press', boxes()]); close_box(); wait(10)
        assert not any('pet is required' in x for x in boxes()), boxes()
        assert not errors, errors
        print(json.dumps(log), flush=True)
        b.close()
    srv.shutdown()

main(sys.argv[1] if len(sys.argv) > 1 else 'worker')
