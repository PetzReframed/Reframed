"""The Hart announcement in the Family Room, on the production page (Sprite_Hart Host 5bb3a4).

The saved test cat pair (male and female; read-only copies, fresh browser storage) start
through the original Intro and are admitted from the Case into the Family Room. The Cheat
Options' Love action makes them a couple (their last courtship stage), and the world then
runs with the pets on their own until they conceive through StateMate and the Hart
(global 66ac48) stands in the Family Room. The Hart's world update then runs every update:
RunClicks 4e8740, RunAlways 4a7500 and RunUpdate 4e8a80, whose counter (+3c7c) counts down
from 100. Once it is clear the Hart's button shows; the check dismisses the announcement as
a player would, by clicking the button (main runtime) or pressing Enter (worker runtime),
which moves the Hart to the Crib and ends both pets' mate state. It then runs --after more
updates. The check fails on any native fault, when the pair does not conceive within
--updates updates, or when the Hart does not leave the room.

--runtime worker|main|both (default both), --updates N (default 12000), --after N (default 300),
--dismiss click|enter|auto, --report PATH."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import Session, PAIRS, Fault
from tests.petz.check_browser_native_options import menu

# The Hart: in the current Area, its counter, button rectangle and press state; the pets' states.
HART = """async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{castNativeStartupArea}=await import('/petz/native-pet-startup-world-references.js');
 const {world,heap,manager}=R.owners,h=world.global66ac48,area=world.global66a820;if(!h)return null;const s=h.execution,host=s.field3b64,b=heap.bytes(h,0x3c7c,4);
 const pets=manager.actors.slice(0,manager.actorCount).filter(a=>{try{return a&&isNativeBreedVtable(a.execution.field0);}catch{return false;}}).map(a=>({id:a.execution.field3694&65535,state:a.execution.field3d04,pregnant:!!a.execution.field4b64?.field5bb90}));
 const scene=host?castNativeStartupArea(host,world):null,name=scene?String.fromCharCode(...scene.field32a.subarray(0,scene.field32a.indexOf(0))):null;
 return{inArea:!!host&&scene===area,host:name,counter:new DataView(b.buffer,b.byteOffset,4).getInt32(0,true),button:[s.field3c60,s.field3c64,s.field3c68,s.field3c6c],press:s.field3c70,pets};}"""


def love(session):
    page = session.page
    menu(page, '^Cheat Options')
    node = page.locator('[data-browser-options="cheat"]'); node.wait_for(state='visible', timeout=60000)
    busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
    session.poll(busy)
    node.get_by_label('Pet', exact=True).select_option(label='Jeep'); node.get_by_label('Partner', exact=True).select_option(label='Pouncer')
    node.get_by_role('button', name='Love', exact=True).click(); session.poll(busy)
    alert = node.locator('[role=alert]').inner_text(); assert alert == '', alert
    status = node.locator('[role=status]').first.inner_text(); assert 'in love' in status, status
    node.get_by_role('button', name='Close', exact=True).click(); node.wait_for(state='detached')


def run(browser, origin, runtime, updates, after, dismiss, log):
    out = {'runtime': runtime, 'fault': None, 'shown': None, 'cleared': None, 'retired': None, 'dismissed': None, 'host': None}
    session = Session(browser, origin, runtime, PAIRS['cats'], log)
    try:
        if session.state()['area'] != 'Family Room': session.go('Family Room')
        session.admit_all(2); session.rest(); out['runtime'] = session.runtime
        love(session); session.rest()
        start = session.tick(); last = time.monotonic(); counters = []
        while True:
            session.wait(5); done = session.tick() - start; hart = native(session.page, HART)
            if out['shown'] is None and hart and hart['inArea']:
                out['shown'] = done; log(f"  {out['runtime']}: Hart shown at {done} (counter {hart['counter']}), pets {hart['pets']}")
            if out['shown'] is not None and out['retired'] is None:
                counters.append(hart['counter'])
                if hart['counter'] == 0 and out['cleared'] is None: out['cleared'] = done
                if out['cleared'] is not None and done - out['cleared'] >= 20 and out['dismissed'] is None:
                    how = dismiss if dismiss != 'auto' else ('enter' if out['runtime'] == 'worker' else 'click')
                    r = hart['button']
                    if how == 'click':
                        session.move((r[0] + r[2]) // 2, (r[1] + r[3]) // 2, ticks=2); session.page.mouse.down(); session.wait(3); session.page.mouse.up(); session.wait(3)
                    else:
                        session.move((r[0] + r[2]) // 2, (r[1] + r[3]) // 2 - 120, ticks=1); session.page.mouse.down(); session.page.mouse.up()  # focus the game window
                        session.page.keyboard.down('Enter'); session.wait(3); session.page.keyboard.up('Enter')
                    out['dismissed'] = {'how': how, 'at': done}; session.rest()
                if out['dismissed'] is not None and not native(session.page, HART)['inArea']:
                    out['retired'] = session.tick() - start; out['host'] = native(session.page, HART)['host']; log(f"  {out['runtime']}: Hart left the room for {out['host']} at {out['retired']}")
                if out['dismissed'] is not None and out['retired'] is None and done - out['dismissed']['at'] > 200:
                    raise AssertionError({'Hart stayed in the room after': out['dismissed'], 'hart': native(session.page, HART)})
            if out['retired'] is not None and done - out['retired'] >= after: break
            if out['shown'] is None and done >= updates: raise AssertionError(f'no Hart within {updates} updates: {hart}')
            if time.monotonic() - last > 60:
                last = time.monotonic(); log(f"  {out['runtime']}: {done} updates, Hart {hart and {k: hart[k] for k in ('inArea', 'counter')}}, pets {hart and hart['pets']}")
        session.check(); out['updates'] = session.tick() - start
        if out['host'] != 'Crib': raise AssertionError({'Hart host after dismissal': out['host']})
        out['counters'] = {'first': counters[0], 'last': counters[-1], 'samples': len(counters)}
        out['pets'] = native(session.page, HART)['pets']
    except Fault as fault:
        out['fault'] = str(fault); out['tick'] = session.tick()
    finally:
        session.close()
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main', 'both'], default='both')
    parser.add_argument('--updates', type=int, default=12000)
    parser.add_argument('--after', type=int, default=300)
    parser.add_argument('--dismiss', choices=['click', 'enter', 'auto'], default='auto')
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    log = lambda line: print(time.strftime('%H:%M:%S ') + line, flush=True)
    results = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['worker', 'main'] if args.runtime == 'both' else [args.runtime]):
                    log(f'{runtime}: Hart in the Family Room')
                    results.append(run(browser, f'http://127.0.0.1:{server.server_port}', runtime, args.updates, args.after, args.dismiss, log))
                    if args.report: args.report.write_text(json.dumps(results, indent=1))
                    log(f"  {results[-1]['runtime']}: {'FAULT ' + results[-1]['fault'][:1500] if results[-1]['fault'] else 'clean'}")
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(results, indent=1), flush=True)
    if any(r['fault'] for r in results): raise SystemExit(1)


if __name__ == '__main__':
    main()
