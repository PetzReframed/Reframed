"""South Seas entry coins and a host's jewel acquire visible bounds on both runtimes.

The existing themed-toy test hook selects each coin; Room items requests the
jewel through the room's host/gift path. No frame, bounds or update is forced.
The Case is moved by its handle, then the offered jewel is picked up and
carried with real mouse input. Screenshots and bounded observations go to --out.
"""
import argparse
import json
import re
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
from tests.petz.native_application_context import native, application_worker

PROBE = r"""R=>{const {world,manager,heap}=R.owners,area=world.global66a820,host=area.fieldc6c?.fieldc;
 const tok=x=>x?heap.token(x):null,out={tick:world.getShlGlobals().field368,entry:tok(area.fieldc90?.fieldc),host:tok(host),held:tok(host?.execution.field330c),toys:[]};
 for(const a of manager.actors.slice(0,manager.actorCount)){if(!a)continue;const s=a.execution,name=s.field0?.module?.container;
  if(!/^Toyz\/(Doubloon[ABC]|Ruby|Diamond|Emerald|Sapphire)\.toy$/.test(name??'')||s.flag1c8)continue;
  out.toys.push({name,token:tok(a),rect:[s.field140,s.field144,s.field148,s.field14c],frame:s.field3c24?.field112,cursorHeld:s.field3c38===world.global66a338,inArea:s.field3b64===area});}
 const c=world.global66ab54.execution,client=R.owners.windows.clientElement(world.getShlGlobals().field540);
 out.case={rect:[c.field140,c.field144,c.field148,c.field14c],handle:[c.field3bb0,c.field3bb4,c.field3bb8,c.field3bbc],held:c.field3c38===world.global66a338};
 out.client=[client.clientWidth,client.clientHeight];return out;}"""


def visible(toy):
    r = toy['rect']
    return r[2] > r[0] and r[3] > r[1]


def run(browser, origin, runtime, out, gem='Ruby'):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    evidence = {'runtime': runtime, 'gem': gem, 'entryCoins': [], 'giftAttempts': []}
    try:
        out.mkdir(parents=True, exist_ok=True)
        page, errors, poll, _ = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        print(json.dumps({'runtime': runtime, 'stage': 'started'}), flush=True)

        def tick():
            state = page.evaluate(SNAPSHOT)
            assert not state['error'] and not errors, (state, errors)
            return state['tick']

        def stage(name, **data):
            evidence['stage'] = name
            print(json.dumps({'runtime': runtime, 'stage': name, **data}), flush=True)

        def ticks(count):
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + count, timeout=30)
            tick()

        def no_host():
            stage('waiting-for-host-departure')
            deadline = time.monotonic() + 120
            while native(page, PROBE)['host']:
                tick()
                assert time.monotonic() < deadline, ('host departure timed out', native(page, PROBE))
                try:
                    native(page, "R=>R.cheatOptions.apply({action:'send-host',roomId:'southSeas'})")
                except Exception as error:
                    if not re.search(r'\b(arriving|leaving|changing|none|noHosts|held)\b', str(error)):
                        raise
                page.wait_for_timeout(250)
            tick()

        def move_case():
            before = native(page, PROBE)
            handle = centre(before['case']['handle'])
            target = [before['client'][0] - 180, 65]
            stage('moving-case', before=before['case'], target=target)
            point = native(page, POINT, handle)
            page.mouse.move(point['x'], point['y'])
            page.mouse.down()
            try:
                ticks(3)
                assert native(page, PROBE)['case']['held'], 'Case handle press did not take'
                for step in range(1, 13):
                    position = [handle[i] + (target[i] - handle[i]) * step / 12 for i in range(2)]
                    point = native(page, POINT, position)
                    page.mouse.move(point['x'], point['y'])
                    ticks(2)
            finally:
                page.mouse.up()
            ticks(5)
            after = native(page, PROBE)['case']
            assert not after['held'] and after['rect'] != before['case']['rect'], after
            evidence['caseMove'] = {'before': before['case'], 'after': after}
            page.mouse.move(1150, 30)

        for name in ('DoubloonA', 'DoubloonB', 'DoubloonC'):
            native(page, '(R,C,G,name)=>R.owners.world.forceNativeSouthSeasThemedToy=name', name)
            if name == 'DoubloonA':
                travel(page, poll, tick, 'global66aacc', 0x3c90, 'South Seas')
            else:
                travel(page, poll, tick, 'global66ab54', 0x3ca4, 'South Seas')
            first = tick()
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', first + 5)
            row = native(page, PROBE)
            coin = next(t for t in row['toys'] if t['token'] == row['entry'])
            assert coin['name'] == f'Toyz/{name}.toy' and coin['inArea'] and visible(coin), row
            evidence['entryCoins'].append(coin)
            print(json.dumps({'runtime': runtime, 'stage': 'entry-coin', 'coin': coin}), flush=True)
            page.screenshot(path=str(out / f'{name}.png'))
            if name != 'DoubloonC':
                travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')

        no_host()
        move_case()

        # A host may leave with its gift; request another, at most four times.
        offered = None
        for _ in range(4):
            no_host()
            stage('requesting-gift', attempt=_ + 1, gem=gem)
            known = {t['token'] for t in native(page, PROBE)['toys']}
            native(page, "(R,C,G,gem)=>R.cheatOptions.apply({action:'bring-room-item',roomId:'southSeas',itemId:gem})", gem)
            held = []
            gift = None
            deadline = time.monotonic() + 100
            while time.monotonic() < deadline:
                tick()
                page.wait_for_timeout(100)
                row = native(page, PROBE)
                if gift is None:
                    gift = next((t for t in row['toys'] if t['token'] not in known and t['name'] == f'Toyz/{gem}.toy'), None)
                if gift is None:
                    continue
                current = next((t for t in row['toys'] if t['token'] == gift['token']), None)
                if current is None:
                    break
                if row['held'] == gift['token'] and visible(current):
                    if not held:
                        stage('gift-held', toy=current)
                        page.screenshot(path=str(out / f'{gem}-held.png'))
                    held.append(current)
                if current['inArea'] and visible(current):
                    offered = current
                    break
            evidence['giftAttempts'].append({'held': held[-3:], 'offered': offered})
            if offered and held:
                break
            offered = None
        assert offered, evidence
        no_host()
        row = native(page, PROBE)
        offered = next(t for t in row['toys'] if t['token'] == offered['token'])
        assert offered['inArea'] and visible(offered), offered
        case = row['case']['rect']
        rect = offered['rect']
        assert rect[2] <= case[0] or rect[0] >= case[2] or rect[3] <= case[1] or rect[1] >= case[3], ('gift overlaps Case', row)
        assert 0 <= rect[0] < rect[2] <= row['client'][0] and 0 <= rect[1] < rect[3] <= row['client'][1], ('gift is outside client', row)
        stage('gift-offered-clear', toy=offered)
        page.screenshot(path=str(out / f'{gem}-offered.png'))
        token = offered['token']
        for attempt in range(3):
            row = native(page, PROBE)
            current = next(t for t in row['toys'] if t['token'] == token)
            point = native(page, POINT, centre(current['rect']))
            stage('picking-up-gift', attempt=attempt + 1, toy=current)
            page.mouse.move(point['x'], point['y'])
            page.mouse.down()
            try:
                ticks(3)
                held = next(t for t in native(page, PROBE)['toys'] if t['token'] == token)
                if not held['cursorHeld']:
                    continue
                target = native(page, POINT, [row['client'][0] * 0.5, row['client'][1] * 0.55])
                page.mouse.move(target['x'], target['y'], steps=12)
                ticks(5)
                carried = next(t for t in native(page, PROBE)['toys'] if t['token'] == token)
                assert carried['cursorHeld'] and visible(carried) and carried['rect'] != current['rect'], carried
                evidence['pickedUp'] = {'before': current, 'carried': carried}
                stage('gift-carried', toy=carried)
                page.screenshot(path=str(out / f'{gem}-picked-up.png'))
                break
            finally:
                page.mouse.up()
                ticks(4)
        assert evidence.get('pickedUp'), ('gift could not be picked up', native(page, PROBE))
        released = next(t for t in native(page, PROBE)['toys'] if t['token'] == token)
        assert not released['cursorHeld'], released
        evidence['released'] = released
        first = tick()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', first + 20)
        tick()
        stage('complete')
        evidence['continued'] = True
        evidence['errors'] = errors
        return evidence
    except Exception as error:
        evidence['failure'] = str(error)
        raise
    finally:
        try:
            (out / 'evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
        finally:
            context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path)
    parser.add_argument('--runtime', choices=['both', 'main', 'worker'], default='both')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--gem', choices=['Ruby', 'Diamond', 'Emerald', 'Sapphire'], default='Ruby')
    args = parser.parse_args()
    kwargs = {'runtime_config': {'hidden': [], 'disabled': [], 'skipPregame': True}}
    if args.assets_dir:
        kwargs.update(application_bundle_root=args.assets_dir / 'native-application', font_packet_path=args.assets_dir / 'native-fonts.json')
    base = handler_for(load_project_assets(), **kwargs)

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', runtime, args.out / runtime, args.gem)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
