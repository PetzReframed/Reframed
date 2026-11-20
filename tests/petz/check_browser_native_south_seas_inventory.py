"""Unforced South Seas inventory, Ship cycle and three real Go To visits.

The empty-roster, mode-2 page chooses every theme through its original RNG.
Read-only observations retain identities; the shared ship observer delegates
the original update generator unchanged. No live traits, RNG or state are set.
This samples themes, not all 18 selections, and does not force pet carrying.
"""
import argparse
import hashlib
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import travel
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_room_inventory import ORIGINAL
from tests.petz.check_browser_south_seas_ship import install_ship_observer, observe_ship_cycle

ROOT = Path(__file__).parents[2]
STATE = """async(R,C,G,remember)=>{
 const {nativeSouthSeasTables,isNativeSouthSeasAreaTable}=await import('/petz/native-south-seas-construction.js');
 const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const {nativeAdoptionBallKind}=await import('/petz/native-adoption-ball-construction.js');
 const {nativeStarterToyKind}=await import('/petz/native-adoption-starter-toy-construction.js');
 const {NATIVE_SOUTH_SEAS_THEMED_TOYS}=await import('/petz/native-south-seas-lifecycle.js');
 const {world:w,heap:h,manager:m}=R.owners,a=w.global66a820,t=nativeSouthSeasTables(a.field0.module);
 const all=m.actors.slice(0,m.actorCount).filter(Boolean),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const kind=table=>nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||nativeStarterToyKind(table);
 const describe=p=>{if(!p)return null;const s=p.execution,parent=s.field3b64;let host=null;
  if(parent){try{host=text(parent.field32a);}catch{host='non-area';}}
  return{token:h.token(p),module:s.field0?.module?.container??null,registered:all.includes(p),inArea:parent===a,host,
   id:s.field3694&65535,kind:kind(s.field0),held:s.field3c38!==null&&s.field3c38!==0,
   rect:[s.field140,s.field144,s.field148,s.field14c]};};
 const ship=a.fieldc8c,toy=a.fieldc90.fieldc,ss=ship.execution;
 if(remember){G.southSeasVisits??=[];G.southSeasVisits.push({area:a,ship,toy});}
 const saved=G.southSeasVisits??[];
 return{tick:R.snapshot().tick,mode:w.getShlGlobals().field278,roster:w.global66aa04,area:text(a.field32a),areaToken:h.token(a),
  canonicalArea:isNativeSouthSeasAreaTable(a.field0),forced:w.forceNativeSouthSeasThemedToy!==undefined,
  ledges:a.field65c-a.field664,lairs:a.field684,holes:all.filter(p=>p.execution.field3b64===a&&p.execution.field3acc===0x10).length,
  ship:{...describe(ship),canonical:ss.field0===t.ship&&ss.field3430.field0===t.shipHost,state:ss.field3c60,
   count:all.filter(p=>p.execution.field0===t.ship).length,frame:ss.field3c24.field112},
  toy:{...describe(toy),canonical:!!kind(toy.execution.field0),
   allowed:NATIVE_SOUTH_SEAS_THEMED_TOYS.some(path=>path.replace(/^\\\\Resource\\\\/,'').replaceAll('\\\\','/')===toy.execution.field0.module.container),
   linkCanonical:a.fieldc90.field0===t.toyLink,count:all.filter(p=>p===toy).length},
  sceneHost:describe(a.fieldc6c.fieldc),priorShipsRegistered:saved.slice(0,remember?-1:undefined).map(v=>all.includes(v.ship)),
  actors:all.filter(p=>p.execution.field3b64===a&&p.execution.field0?.module).map(describe),runtime:R.snapshot()};
}"""
RETIRED = """(R,C,G)=>{const {manager:m,heap:h}=R.owners,v=G.southSeasVisits.at(-1),all=m.actors.slice(0,m.actorCount);
 const freed=p=>{try{h.bytes(p);return false;}catch(e){if(!/freed/.test(e.message))throw e;return true;}};
 return{shipRegistered:all.includes(v.ship),shipFreed:freed(v.ship),shipLinkClear:v.area.fieldc8c===null||v.area.fieldc8c===0,
  toyRegistered:all.includes(v.toy),toyFreed:freed(v.toy),runtime:R.snapshot()};}"""


def validate(state):
    assert (state['area'], state['mode'], state['roster']) == ('South Seas', 2, 0), state
    assert state['canonicalArea'] and not state['forced'], state
    assert (state['ledges'], state['lairs'], state['holes']) == (0, 0, 0), state
    ship, toy = state['ship'], state['toy']
    assert ship['canonical'] and ship['registered'] and ship['count'] == 1, state
    assert ship['host'] in ('South Seas', 'Crib') and ship['state'] in (0, 1, 2), state
    assert toy['canonical'] and toy['allowed'] and toy['linkCanonical'], state
    assert toy['registered'] and toy['count'] == 1, state
    assert not any(state['priorShipsRegistered']), state
    runtime = state['runtime']
    assert runtime['stack'] == {'frames': 0, 'bytes': 0}, runtime
    assert runtime['display']['leases'] == 0 and runtime['intro']['paints'] == 0, runtime


def run(browser, origin, runtime):
    source_files = [ORIGINAL, ORIGINAL.parent / 'Resource/Area/South Seas.env']
    hashes = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in source_files}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
        page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}')
                if r.status >= 400 and not r.url.endswith('/favicon.ico') else None)
        assert ('worker' if application_worker(page) else 'main') == runtime
        visits = []
        install_ship_observer(page)
        for visit in range(3):
            entered = travel(page, poll, tick, 'global66aacc' if visit == 0 else 'global66ab54',
                             0x3c90 if visit == 0 else 0x3ca4, 'South Seas')
            entered.pop('rows')
            first = native(page, STATE, True)
            validate(first)
            print(json.dumps({'stage': 'south-seas-entry', 'visit': visit, 'state': first}), flush=True)
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + 40)
            cycle = None
            if visit == 0:
                cycle = observe_ship_cycle(page, tick, errors)
                native(page, '(R,C,G)=>G.shipCycleObservation.restore()')
                print(json.dumps({'stage': 'south-seas-ship-cycle', 'cycle': cycle}), flush=True)
            before_exit = native(page, STATE, False)
            # When not remembering, the current saved Ship is intentionally in the list.
            before_exit['priorShipsRegistered'] = before_exit['priorShipsRegistered'][:-1]
            validate(before_exit)
            page.screenshot(path=str(ROOT / f'local/south-seas-inventory-{runtime}-{visit}.png'))
            exited = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
            exited.pop('rows')
            retired = native(page, RETIRED)
            assert not retired['shipRegistered'] and retired['shipFreed'] and retired['shipLinkClear'], retired
            if before_exit['toy']['inArea'] and not before_exit['toy']['held']:
                assert not retired['toyRegistered'] and retired['toyFreed'], retired
            visits.append({'entry': entered, 'first': first, 'beforeExit': before_exit,
                           'cycle': cycle, 'exit': exited, 'retired': retired})
            print(json.dumps({'stage': 'south-seas-exit', 'visit': visit, 'retired': retired}), flush=True)
        assert len({v['first']['areaToken'] for v in visits}) == 1, visits
        assert not errors, errors
        assert hashes == {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in source_files}
        result = {'runtime': runtime, 'selection': 'original unforced random draw on each of three visits',
                  'themes': [v['first']['toy']['module'] for v in visits], 'visits': visits,
                  'originalHashes': hashes, 'errors': errors, 'carriedThemePreservation': 'not exercised'}
        print(json.dumps({'stage': 'south-seas-inventory-accepted', 'result': result}), flush=True)
        return result
    except Exception:
        if 'page' in locals():
            page.screenshot(path=str(ROOT / f'local/south-seas-inventory-{runtime}-failure.png'))
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
