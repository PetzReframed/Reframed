"""The mouse wheel over the open Case inventory scrolls its rows (port addition).

Owner request (2026-11-01): "Hovering the hand over the Case storage and using the scroll
wheel should allow scrolling the list of items." Petz 5 has no WM_MOUSEWHEEL case
(test_native_application_messages.py). The page posts it from the game client, the window
procedure keeps its delta, and Case input moves the scroll row one step a 120-unit notch
through the slider's own 4e4880 (native-case-phases.js).

Real input on the production page, empty roster, isolated storage: Go To the Family Room,
Cheat Options "Unlock supported toys" for enough rows to scroll, then:
- a notch down over the cells moves the row one step and the knob with it, a notch up back;
- many notches stop at the last and first rows a slider drag reaches;
- the wheel over the knob's row of the slider track also scrolls;
- with a toy taken out on the cursor the wheel still scrolls, and the toy goes back in;
- the wheel over the room away from the Case changes nothing;
- the page, made taller than the window, does not scroll while the wheel is over the game
  and does scroll over the page outside it.
Default worker runtime; --runtime main runs the same input on the main thread.
"""
import argparse, json, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, menu, unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA, travel

STATE = r"""async R=>{const{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');const{world:w,heap:h,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();
 const s=w.global66ab54.execution,f=createNativeFilmstripFrames(w),named={},frame={};f.namedRectangle(s.field3c24,named,'ToyzA');f.rectangle(s.field3c24,frame,s.field3c24.field112);const delta=s.field140-frame.field0,k=h.bytes(w.global66ab54,0x3ce4,16),d=new DataView(k.buffer,k.byteOffset,16);
 return{tick:sh.field368,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},open:s.field3c60,rows:s.field3dcc,row:s.field3de4,max:s.field3e40,knobX:s.field3e44,start:delta+named.field0+8,end:delta+named.field8-12,
  knob:[0,4,8,12].map(o=>d.getInt32(o,true)),grid:[0,4,8,12].map(o=>s['field'+(0x3de8+o).toString(16)]),rect:[s.field140,s.field144,s.field148,s.field14c],held:!!w.global66a094,pending:w.nativeMouseWheelDelta??0};}"""
# The page waits for the game's wheel listener (worker: across the bridge); this measures it.
TIMING = """()=>{const t=window.caseWheelTiming=[];let start=0;window.addEventListener('wheel',()=>{start=performance.now();},{capture:true,passive:true});window.addEventListener('wheel',()=>{t.push(performance.now()-start);},{passive:true});return true;}"""


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        state = lambda: native(page, STATE)
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n, timeout=600)
        progress = lambda label, **data: print(json.dumps({'stage': label, 'runtime': runtime, **data}), flush=True)

        def to(x, y, steps=4):
            t = state()['transform']
            page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps)
            wait(2)

        def notches(n, settle=3):
            # Playwright's Chromium wheel: deltaY 100 CSS pixels, wheelDeltaY -120 (one notch).
            for _ in range(abs(n)):
                page.mouse.wheel(0, 100 if n > 0 else -100)
            wait(settle)
            return state()

        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        wait(20)
        assert native(page, AREA) == 'Family Room'
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(busy); unlock_supported_toys(panel); poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close', exact=True).click()
        wait(10)
        s = state(); result['case'] = {k: s[k] for k in ('open', 'rows', 'row', 'max', 'start', 'end', 'knob', 'grid', 'rect')}
        progress('case', **result['case'])
        assert s['open'] == 1 and s['max'] >= 4, s

        page.evaluate("()=>{document.body.style.minHeight='4000px';window.scrollTo(0,0);return true;}")
        page.evaluate(TIMING)
        gx, gy = (s['grid'][0] + s['grid'][2]) // 2, (s['grid'][1] + s['grid'][3]) // 2
        to(gx, gy)
        first, last = 0, s['max'] - 1  # rows a drag reaches: (x - start) * max / (end - start), start < x < end

        # One notch at a time, each moving the knob into the dragged span of its row.
        trail = []
        row = s['row']
        for direction in (1, -1):
            for _ in range(2):
                expected = max(first, min(last, row + direction))
                after = notches(direction); trail.append([after['row'], after['knobX'], after['knob']])
                assert after['row'] == expected, (direction, row, after)
                kx = (after['knob'][0] + after['knob'][2]) // 2
                assert after['start'] < kx < after['end'] and (kx - after['start']) * after['max'] // (after['end'] - after['start']) == expected, after
                row = expected
        assert page.evaluate('window.scrollY') == 0
        result['steps'] = trail; progress('steps', trail=trail)

        # Many notches stop at the ends.
        bottom = notches(s['max'] + 3, settle=6); top = notches(-(s['max'] + 3), settle=6)
        assert bottom['row'] == last and top['row'] == first, (bottom, top)
        result['ends'] = [bottom['row'], top['row']]

        # The knob's row of the track, outside the cells.
        knob = top['knob']; ky = (knob[1] + knob[3]) // 2
        inside_grid = top['grid'][1] <= ky < top['grid'][3]
        to((top['start'] + top['end']) // 2, ky)
        track = notches(1)
        assert track['row'] == first + 1, track
        result['track'] = {'y': ky, 'insideGrid': inside_grid, 'row': track['row']}

        # A toy on the cursor: the wheel still scrolls; releasing over the cells puts it back.
        to(gx, gy); rows_before = state()['rows']
        cell = native(page, """R=>{const{world:w,heap:h}=R.owners,s=w.global66ab54.execution;for(let i=0;i<s.field3e10;i++){const index=s.field3dfc*s.field3de4+i;if(index>=s.field3dcc)break;const d=new DataView(h.bytes(s.field3e0c,i*16,16).buffer,h.bytes(s.field3e0c,i*16,16).byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];}return null;}""")
        to(*cell); page.mouse.down(); wait(3)
        held = state(); assert held['held'], held
        moved = notches(1)
        assert moved['held'] and moved['row'] == held['row'] + 1, (held, moved)
        to(gx, gy, 8); page.mouse.up(); wait(15)
        back = state(); assert not back['held'] and back['rows'] == rows_before, back
        result['held'] = {'from': held['row'], 'to': moved['row']}
        progress('held', **result['held'])

        # Over the room away from the Case: nothing moves, nothing is kept.
        r = back['rect']; away = (40, 300) if r[0] > 200 else (900, 300)
        assert not (r[0] <= away[0] < r[2] and r[1] <= away[1] < r[3]), (r, away)
        to(*away)
        elsewhere = notches(2)
        assert elsewhere['row'] == back['row'] and elsewhere['pending'] == 0, (back, elsewhere)
        assert page.evaluate('window.scrollY') == 0
        result['elsewhere'] = {'point': away, 'row': elsewhere['row']}

        # Outside the game the page scrolls.
        frame = page.evaluate("""()=>{const c=[...document.querySelectorAll('[data-native-window-class]')].map(e=>e.getBoundingClientRect()).sort((a,b)=>b.width*b.height-a.width*a.height)[0];return{right:c.right,bottom:c.bottom,width:innerWidth,height:innerHeight};}""")
        point = (frame['right'] + 20, 300) if frame['right'] + 40 < frame['width'] else (50, frame['bottom'] + 20)
        assert point[1] < frame['height'], frame
        page.mouse.move(*point); page.mouse.wheel(0, 300); page.wait_for_timeout(500)
        scrolled = page.evaluate('window.scrollY')
        assert scrolled > 0, (frame, point)
        result['page'] = {'point': point, 'scrollY': scrolled}
        timing = page.evaluate('window.caseWheelTiming')
        result['wait'] = {'events': len(timing), 'maxMs': round(max(timing), 2), 'meanMs': round(sum(timing) / len(timing), 2)}
        progress('page', **result['page'], wait=result['wait'])
        assert not errors, errors
        print(json.dumps(result), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
