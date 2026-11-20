"""A Confetti Ball inside the Circus Cannon keeps the game running (owner report RF-C87EA51F).

PETZ_SKIP_PREGAME starts the page in the Adoption Center; the check travels to
the Circus through Go To and takes one of the Circus Wagon's stock Confetti
Balls. The Cannon's own MoveInside (Host +14, the admission its drop test
grants) puts the Ball into the Cannon's Host; the Ball's Added notice refreshes
its filmstrip and calls SetDrawRect (4a8040), as does a second explicit call.
Each ends in Clip 4a83a0, whose __RTDynamicCast(Host -> Area) of the Cannon's
Host must be null (Sprite_Cnon is not an Area): before the fix the port
stopped with "castNativeAreaHost for unknown Host RTTI". The game must
keep running for 60 more updates with the Ball still inside the Cannon. The
page runs in its default worker runtime; --runtime main pins the main thread.
--web-root serves the game modules from another folder; with --expect-fault
the check requires the original stop instead (the before-fix modules)."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer, WEB_ROOT
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import SNAPSHOT, AREA, travel

ADMIT = """async(R,C,G)=>{
 const {createNativeCircusCannon}=await import('/petz/native-circus-cannon.js');
 const {createNativeAlpoDrawPoint}=await import('/petz/native-alpo-draw-point.js');
 const {world:w,heap:h,manager:m}=R.owners,area=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const module=x=>x.execution.field0?.module?.container??null,wagon=area.fieldcb8.execution.field3430;
 const cannon=all.find(x=>module(x)==='Toyz/Circus Cannon.toy'&&x.execution.field3b64===area);
 const ball=Array.from({length:wagon.field114},(_,i)=>h.readPointer(wagon.field110,i*4)).find(x=>x&&module(x)==='Toyz/Confetti Ball.toy');
 const s=ball.execution,rect=()=>[s.field140,s.field144,s.field148,s.field14c],before=rect();
 G.cannonVisit={cannon,ball};
 let fault=null,admitted=null,refreshed=null;
 try{admitted=createNativeCircusCannon(w).moveInside(cannon,ball,null);refreshed=rect();const r=refreshed;createNativeAlpoDrawPoint(ball,w).setDrawRect({field0:r[0],field4:r[1],field8:r[2],fieldc:r[3]});}catch(e){fault=e.message;}
 return{admitted,refreshed,inside:s.field3b64===cannon.execution.field3430,cannonState:cannon.execution.field3c68,hostType:cannon.execution.field3430.field10c,clipEnabled:s.flag3665,fault,before,after:rect()};
}"""
STILL = """(R,C,G)=>{const v=G.cannonVisit;return{inside:v.ball.execution.field3b64===v.cannon.execution.field3430,stack:R.snapshot().stack};}"""


def run(browser, origin, runtime, expect_fault):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=400):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count(): notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Circus')
        assert native(page, AREA) == 'Circus'
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + 20)
        admitted = native(page, ADMIT)
        result = {'runtime': 'worker' if application_worker(page) else 'main', 'admitted': admitted}
        if expect_fault:
            return result
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + 60)
        result['after60'] = native(page, STILL); result['phase'] = page.evaluate(SNAPSHOT)['phase']
        assert not errors, errors
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--web-root', type=Path, default=WEB_ROOT)
    parser.add_argument('--expect-fault', action='store_true', help='require the original stop (before-fix modules)')
    args = parser.parse_args()
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, web_root=args.web_root)

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.expect_fault)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(result), flush=True)
    a = result['admitted']
    assert result['runtime'] == args.runtime, result
    if args.expect_fault:
        assert a['inside'] and a['fault'] == 'Native startup world references require castNativeAreaHost for unknown Host RTTI.', result
        return
    assert a['admitted'] == 1 and a['inside'] and a['cannonState'] == 1 and a['clipEnabled'], result
    assert a['fault'] is None and a['after'] == a['refreshed'], result
    assert result['phase'] == 'playing' and result['after60']['inside'], result
    assert result['after60']['stack'] == {'frames': 0, 'bytes': 0}, result


if __name__ == '__main__':
    main()
