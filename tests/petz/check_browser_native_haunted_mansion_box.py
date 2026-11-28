"""The Haunted Box the Haunted Mansion places, pressed and dragged with real page input.

RealFillOnce 100039c0 puts an ordinary Haunted Box (Host +20 InitFillToyz 4c0a80, 'Haunted Box')
at a random point of the floor. Fresh browser storage, a male cat built for the run imported,
the original Intro, then the Case's Go To to the Haunted Mansion. The check reads the box
the scene placed (its draw rect, grab byte +3667, grab rect +3bb0, holder +3c38, lid rect
+3c94..+3ca0), presses it below the lid with real page input, drags it 120 pixels in eight
steps and requires it to be on the cursor (+3c38 the CursorSprite), then releases it; again from its
centre. Its FixRects 10002690 (shared with the Enchanted Box) sets the grab rect +3bb0 to the draw
rect less a top band of 30 pixels (40 while open), the lid button +3c94: a press in that band (the
Host RunClicks 100021f0) toggles the lid and does not lift the box, which the check also requires.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_haunted_mansion_box --runtime worker
"""
import argparse, hashlib, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import built_cat, AREA, SNAPSHOT, travel
# The file of the cat built for the run; main() builds it under --out.
CAT_FILE = None

VIEW = "const {world:w,heap:h,manager:m,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect(),t={left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight};"
BOX = """async(R)=>{const {isNativeEnchantedBoxTable}=await import('/petz/native-enchanted-box-construction.js');""" + VIEW + """
 const nil=x=>x===null||x===0,r=(s,o)=>[s['field'+o.toString(16)],s['field'+(o+4).toString(16)],s['field'+(o+8).toString(16)],s['field'+(o+12).toString(16)]];
 const boxes=m.actors.slice(0,m.actorCount).filter(a=>a&&a.execution?.field0?.module?.container==='Toyz/Haunted Box.toy'&&isNativeEnchantedBoxTable(a.execution.field0)).map(a=>{const s=a.execution;
  return{token:h.token(a),rect:r(s,0x140),grab:r(s,0x3bb0),lid:r(s,0x3c94),grabbable:s.flag3667,open:s.flag3c91,held:s.field3c38===w.global66a338,holder:nil(s.field3c38)?0:h.token(s.field3c38),inArea:s.field3b64===w.global66a820};});
 return{tick:sh.field368,transform:t,boxes,hover:nil(w.global66a098.fieldc)?0:h.token(w.global66a098.fieldc),interaction:nil(w.global66a088.fieldc)?0:h.token(w.global66a088.fieldc)};}"""


def run(browser, origin, runtime):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('worker', lambda wk: wk.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=600):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    page.wait_for_timeout(1000); raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count(): notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)
        box = lambda: native(page, BOX)

        def move(x, y, steps=1):
            t = box()['transform']; page.mouse.move(t['left'] + x * t['sx'], t['top'] + y * t['sy'], steps=steps)

        page.locator('input[type=file]').set_input_files(CAT_FILE)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=60000)
        page.get_by_role('button', name='Run', exact=True).click()
        seen, until = [], time.monotonic() + 600
        while time.monotonic() < until:
            snap = page.evaluate(SNAPSHOT)
            if snap['error'] or errors: raise RuntimeError(snap['error'] or '\n'.join(errors))
            if snap['phase'] == 'playing' and snap['tick'] >= 20: break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in seen:
                    seen.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(): button.click(); break
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main') == runtime
        current = native(page, AREA)
        travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4, 'Haunted Mansion')
        ticks(25)
        before = box(); placed = [b for b in before['boxes'] if b['inArea']]
        assert len(placed) == 1, before
        result = {'runtime': runtime, 'before': placed[0], 'attempts': []}
        for press in ('below-lid', 'centre', 'lid'):
            b = [x for x in box()['boxes'] if x['token'] == placed[0]['token']][0]
            l, t, r, bt = b['rect']; x = (l + r) // 2; y = {'below-lid': t + (bt - t) * 2 // 3, 'centre': (t + bt) // 2, 'lid': t + 10}[press]
            move(x, y); ticks(2); page.mouse.down(); ticks(3)
            for step in range(1, 9): move(x + 15 * step, y, 2); ticks(1)
            during = box(); held = [x for x in during['boxes'] if x['token'] == placed[0]['token']][0]
            page.mouse.up(); ticks(20)
            row = {'press': press, 'point': [x, y], 'held': held['held'], 'during': held, 'openAfter': [x for x in box()['boxes'] if x['token'] == placed[0]['token']][0]['open'], 'hover': during['hover'], 'interaction': during['interaction']}
            result['attempts'].append(row)
            print(json.dumps({'stage': 'drag', **row}), flush=True)
        snap = page.evaluate(SNAPSHOT)
        assert not snap['error'] and not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        print(json.dumps({'stage': 'haunted-mansion-box', 'result': result}), flush=True)
        # Below the lid band (the grab rect +3bb0) the box lifts; a press in the band toggles the lid instead.
        assert [a['held'] for a in result['attempts']] == [True, True, False], result
        assert result['attempts'][2]['openAfter'] != result['attempts'][1]['openAfter'], result
        return result
    finally:
        context.close()


def main():
    global CAT_FILE
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'haunted-mansion-box', help='folder for the cat built for the run')
    args = parser.parse_args()
    CAT_FILE = built_cat(args.out)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
