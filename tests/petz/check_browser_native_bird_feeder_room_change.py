"""Leaving the Family Room while the Bird Feeder hangs there with its birds, on the production page, with real input.

PETZ_SKIP_PREGAME starts in the Adoption Center. The check goes to the Family Room, unlocks the supported toys (Cheat
Options), finds the Bird Feeder with the Case search, takes it out with a real press and hangs it on the wall in the
room's hanging region (Area region 3) with a real drag and release. The feeder makes its two birds and moves them into
the room (MoveAlpoToHere 4cdec0). Then Go To the Back Yard and back to the Family Room through the Case's Go To button.
Area::RealExit 4af3c0 asks every sprite left in the room for +1b0, +10, +1c and +20; the birds (Bird Feeder.toy table
3520) answer AlpoSprite::FixSound 4098f0 and XSprite 4b2670 (false), so they stay in the Family Room. Required: no
stop or page error, the Back Yard entered, and on the way back the feeder still hanging with both birds in the room.
Before the fix the room change stopped the game: "Native Area activation requires virtual +1b0 for Toyz/Bird
Feeder.toy:3520." Screenshots go to --out.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_bird_feeder_room_change --runtime worker --out <new folder>
"""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, travel, press
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH_STATE
from tests.petz.check_browser_native_carpet_ground_hole import filtered_case_point

# The client element's place on the page and the Case's size (1: its inventory is open).
VIEW = ("R=>{const {world:w,windows}=R.owners,sh=w.getShlGlobals(),el=windows.clientElement(sh.field540),b=el.getBoundingClientRect();"
        "return{left:b.left,top:b.top,sx:b.width/el.clientWidth,sy:b.height/el.clientHeight,caseSize:w.global66ab54.execution.field3c60};}")
# The feeder the hand took out of the Case (kept from the press on), its birds and whether they are in the current room.
FEEDER = ("async R=>{const {isNativeBirdFeederTable,isNativeBirdFeederBirdTable}=await import('/petz/native-bird-feeder.js');const {world:w,manager:m,heap:h}=R.owners;"
          "const live=m.actors.slice(0,m.actorCount).filter(Boolean),area=w.global66a820,inRoom=[...Array(area.field114).keys()].map(i=>h.readPointer(area.field110,i*4));"
          "const f=globalThis.__roomChangeFeeder??(globalThis.__roomChangeFeeder=(x=>x&&isNativeBirdFeederTable(x.execution.field0)?x:null)(w.global66a088.fieldc));"
          "const birds=f?[f.execution.field3c9c,f.execution.field3ca0].filter(b=>b&&isNativeBirdFeederBirdTable(b.execution.field0)&&live.includes(b)):[];"
          "return{feeder:f?{held:f.execution.field3c38===w.global66a338,hanging:h.bytes(f)[0x3669]===0,rect:[f.execution.field140,f.execution.field144,f.execution.field148,f.execution.field14c]}:null,"
          "birds:birds.length,birdsInThisRoom:birds.filter(b=>inRoom.includes(b)).length};}")
HANGING = (450, 55)  # inside the Family Room's region 3 [300,0,755,116], clear of the picture frame


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime}
    try:
        page, errors, poll, tick = activated_start(context, origin, runtime)
        result['actualRuntime'] = 'worker' if application_worker(page) else 'main'; assert result['actualRuntime'] == runtime
        wait = lambda n: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + n)
        def picture(name):
            if out: page.screenshot(path=str(out / name))
        def move(x, y, steps=8):
            v = native(page, VIEW); page.mouse.move(v['left'] + x * v['sx'], v['top'] + y * v['sy'], steps=steps); wait(2)
        room = native(page, AREA)
        if room != 'Family Room': travel(page, poll, tick, 'global66aacc' if room == 'Adoption Center' else 'global66ab54', 0x3c90 if room == 'Adoption Center' else 0x3ca4, 'Family Room')
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options=cheat]')
        idle = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        poll(idle); panel.get_by_role('tab', name='Toys', exact=True).click(); panel.get_by_role('button', name='Unlock supported toys', exact=True).click(); poll(idle)
        panel.get_by_role('button', name='Close window', exact=True).click(); wait(8)
        if native(page, VIEW)['caseSize'] != 1: press(page, poll, tick, 'global66ab54', 0x3cc4); wait(8)
        page.locator('[data-case-search-button=true]').click(); page.locator('[data-case-search-field=true] input').fill('Bird Feeder'); wait(8)
        point = filtered_case_point(native(page, CASE_SEARCH_STATE), 'Bird Feeder.toy')
        move(point['x'], point['y']); page.mouse.down(); wait(4)
        until = time.monotonic() + 30
        while time.monotonic() < until and not (native(page, FEEDER)['feeder'] or {}).get('held'): wait(2)
        result['taken'] = native(page, FEEDER); assert result['taken']['feeder'] and result['taken']['feeder']['held'], result['taken']
        move(*HANGING, steps=16); wait(12); page.mouse.up(); wait(4); move(60, 300)
        result['hung'] = native(page, FEEDER); assert result['hung']['feeder']['hanging'] and result['hung']['birds'] == 2, result['hung']
        wait(60); result['flying'] = native(page, FEEDER); picture('1-family-room-birds.png')
        assert result['flying']['birdsInThisRoom'] == 2, result['flying']
        result['toBackYard'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Back Yard')['area']; wait(20); picture('2-back-yard.png')
        result['backHome'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')['area']; wait(30); picture('3-family-room-again.png')
        result['again'] = native(page, FEEDER)
        assert result['again']['feeder']['hanging'] and result['again']['birds'] == 2 and result['again']['birdsInThisRoom'] == 2, result['again']
        snapshot = page.evaluate('entryModule.applicationSession.snapshot()'); assert not snapshot.get('error') and not errors, (snapshot.get('error'), errors)
        result['status'] = 'PASS'; return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    if args.out: args.out.mkdir(parents=True, exist_ok=False)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.out)
                if args.out: (args.out / 'result.json').write_text(json.dumps(result, indent=1))
                print(json.dumps(result), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
