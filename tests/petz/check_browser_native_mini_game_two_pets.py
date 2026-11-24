"""Two pets in the room play Arabia's Scarab Crunch or the Haunted Mansion's Mr Bonez (port addition).

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_mini_game_two_pets --game scarab|bonez --runtime worker|main

Imports the built test cat pair (male and female, made for the run; fresh
browser storage), starts through the original Intro, admits both
pets from the Case, travels to the scene through the Case's Go To button and,
with both pets in the scene, presses the game's trigger with the real mouse.
The original posts the "too many pets" notice instead (4adb70); the port starts
the game. Scarab Crunch is played by moving the pointer under each scarab;
Mr Bonez by carrying the male cat onto each shown colour while the female cat
walks where she likes (any pet on a tile enters it). Whatever the outcome, the
game must end in its own win or loss state (6 or 7), never quietly, and every
pet in the scene must have one more game played and, on a win, one more win
(PetzInfo +5bc64 for Scarab Crunch, +5bc4c for Mr Bonez). Native RNG, the
game's decisions and the statistics are never assigned. Serves the published
bundle read-only on a free port, headless.
"""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import Session, PAIRS, build_session_pets, built_pets_folder
from tests.petz.built_pets import pet_id
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
from tests.petz.check_browser_native_scarab_crunch import CASE_STATE, VASES, overlaps
from tests.petz.check_browser_native_mr_bonez import BONEZ, TILES, COLUMNS, CORRIDOR
from tests.petz.check_browser_native_prairie_dog import SCRUFF

GAMES = {'scarab': {'scene': 'Arabia', 'rect': VASES, 'press': [110, 440], 'type': 4, 'offset': 0x5bc64},
         'bonez': {'scene': 'Haunted Mansion', 'rect': BONEZ, 'press': centre(BONEZ), 'type': 3, 'offset': 0x5bc4c}}
# The game's state on every update it runs, the Bonez tiles lit and each adopted pet's place and results.
INSTALL = """(R,C,G,offset)=>{const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,old=w.dispatchWorldSpriteUpdateTask;
 const o=G.twoPetObservation={states:[],shown:[],lit:[],last:null};
 const adopted=()=>m.actors.slice(0,m.actorCount).filter(a=>{try{const id=a.execution.field3694&65535;return a.execution.field4b64&&id>=3000&&id<=3999&&!(a.execution.field39a8&0x200);}catch{return false;}});
 const stats=a=>{const b=h.bytes(a.execution.field4b64,offset,8),d=new DataView(b.buffer,b.byteOffset,8);return[d.getInt32(0,true),d.getInt32(4,true)];};
 o.read=()=>{const c=area.field9d4,g=c?.field4,s=g?.execution,state=g?s.field3c6c:null;if(state!==o.last){o.states.push(state);o.last=state;}
  let game=null;if(g){game={state};
   if(c.field8===3){const tiles=[0,1,2,3,4,5].map(i=>s['field'+(0x42a4+i*4).toString(16)]),lit=tiles.map(t=>t?(t.execution.flag3c64&255):0);lit.forEach((on,i)=>{if(on&&!o.lit[i])o.shown.push({round:s.field4288,colour:i});});o.lit=lit;Object.assign(game,{round:s.field4288,entered:s.field429c});}
   if(c.field8===4){game.caught=s.field4280?.execution?.field3c7c??null;}if(c.field8===4)game.scarabs=[0,1,2,3].map(i=>{const a=s['field'+(0x42a4+i*4).toString(16)];return a&&(a.execution.flag3c64&255)?[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]:null;});}
  return{tick:R.snapshot().tick,controller:c?{active:c.flag14&255,type:c.field8}:null,game,
   pets:adopted().map(a=>{const e=a.execution;return{id:e.field3694&65535,inArea:h.token(e.field3b64)===h.token(area),held:e.field3c38===w.global66a338,rect:[e.field140,e.field144,e.field148,e.field14c],results:stats(a)};})};};
 w.dispatchWorldSpriteUpdateTask=function*(...args){const g=area.field9d4?.field4,mine=g&&args[0]&&h.token(g)===h.token(args[0]);if(mine)o.read();const r=yield*old.apply(this,args);if(mine)o.read();return r;};
 o.restore=()=>{w.dispatchWorldSpriteUpdateTask=old;};return o.read();}"""
READ = '(R,C,G)=>G.twoPetObservation.read()'


def run(browser, origin, game, runtime, log):
    spec = GAMES[game]
    log(json.dumps({'stage': 'two-pets-session', 'game': game, 'runtime': runtime}))
    rows = build_session_pets(PAIRS['cats']); male = pet_id(rows[0]['file'])  # the page keeps a built pair's IDs at import
    session = Session(browser, origin, runtime, [row['file'].name for row in rows], log)
    page = session.page
    try:
        assert session.runtime == runtime, session.runtime
        log(json.dumps({'stage': 'two-pets-playing', 'tick': session.tick()}))
        session.admit_all(2)
        log(json.dumps({'stage': 'two-pets-admitted', 'tick': session.tick()}))
        session.go(spec['scene'])
        session.admit_all(2)
        log(json.dumps({'stage': 'two-pets-arrived', 'scene': spec['scene'], 'tick': session.tick()}))
        read = lambda: (session.check(), native(page, READ))[1]
        def wait(predicate, label, updates=3000):
            begin = session.tick(); state = None; until = time.monotonic() + 900
            while session.tick() - begin < updates and time.monotonic() < until:
                session.poll('()=>true'); state = read()
                if predicate(state): return state
                page.wait_for_timeout(50)
            raise AssertionError({'waiting': label, 'last': state})
        # The Case's default place covers Arabia's vases (quirk): drag it by its handle to the top right.
        for _ in range(3):
            current = native(page, CASE_STATE)
            if not overlaps(current['rect'], spec['rect']): break
            handle = native(page, POINT, centre(current['handle'])); page.mouse.move(handle['x'], handle['y']); page.mouse.down(); session.wait(3)
            target = native(page, POINT, [1024 - 12 - (current['rect'][2] - current['rect'][0]), 12]); corner = native(page, POINT, current['rect'][:2])
            for step in range(1, 11): page.mouse.move(handle['x'] + (target['x'] - corner['x']) * step / 10, handle['y'] + (target['y'] - corner['y']) * step / 10); session.wait(2)
            page.mouse.up(); session.wait(3)
        assert not overlaps(native(page, CASE_STATE)['rect'], spec['rect']), native(page, CASE_STATE)
        native(page, INSTALL, spec['offset'])
        press = spec['press']
        inside = lambda r: r[0] <= press[0] < r[2] and r[1] <= press[1] < r[3]
        ready = wait(lambda s: len([p for p in s['pets'] if p['inArea']]) == 2 and not any(inside(p['rect']) for p in s['pets']), 'both pets in the scene, away from the press point')
        before = {p['id']: p['results'] for p in ready['pets']}; notices = len(session.notices)
        log(json.dumps({'stage': 'two-pets-ready', 'game': game, 'runtime': runtime, 'state': ready}))
        point = native(page, POINT, press); page.mouse.move(point['x'], point['y']); page.mouse.down(); session.wait(2); page.mouse.up()
        started = wait(lambda s: s['game'] is not None, 'the press starts the game with two pets', updates=60)
        assert started['controller']['type'] == spec['type'] and started['controller']['active'], started
        assert len(session.notices) == notices, session.notices[notices:]
        log(json.dumps({'stage': 'two-pets-started', 'state': started}))
        if game == 'scarab': play_scarab(page, session, read)
        else: play_bonez(page, session, read, wait, male)
        complete = wait(lambda s: s['game'] is None, 'the game ends', updates=2000)
        states = native(page, '(R,C,G)=>G.twoPetObservation.states'); native(page, '(R,C,G)=>G.twoPetObservation.restore()')
        won, lost = 6 in states, 7 in states
        assert won != lost, states  # its own win or loss, never quietly (Mr Bonez asleep, state 9 alone)
        after = {p['id']: p for p in complete['pets']}
        for pid, prior in before.items():
            assert after[pid]['inArea'], after
            assert after[pid]['results'] == [prior[0] + int(won), prior[1] + 1], (pid, prior, after[pid], states)
        assert len(session.notices) == notices, session.notices[notices:]
        session.check()
        result = {'stage': 'two-pets-accepted', 'game': game, 'runtime': runtime, 'won': won, 'states': states, 'before': before, 'after': {k: v['results'] for k, v in after.items()}}
        log(json.dumps(result)); return result
    finally:
        session.close()


def play_scarab(page, session, read):
    """Like a player, aims the pointer just below the running scarab: it runs down into the pointer."""
    m0 = native(page, POINT, [0, 0]); m1 = native(page, POINT, [1000, 700])
    to_page = lambda x, y: (m0['x'] + x * (m1['x'] - m0['x']) / 1000, m0['y'] + y * (m1['y'] - m0['y']) / 700)
    away = native(page, POINT, [1000, 740]); page.mouse.move(away['x'], away['y']); aim = None; limit = time.monotonic() + 600
    while time.monotonic() < limit:
        s = read()
        if s['game'] is None: return
        live = [x for x in s['game']['scarabs'] if x]
        if live:
            r = live[0]; cx = (r[0] + r[2]) // 2
            if aim is None or r[1] >= aim[1] or abs(aim[0] - cx) > 12: aim = (cx, r[3] + 18); page.mouse.move(*to_page(*aim))
        else: aim = None
        page.wait_for_timeout(10)
    raise AssertionError({'scarab': read()})


def play_bonez(page, session, read, wait, male):
    """Carries the male cat (ID `male`) onto each shown colour; the female cat walks where she likes."""
    grab = {'pointer': None}
    cat = lambda s: next(p for p in s['pets'] if p['id'] == male)
    def pick_up():
        for _ in range(60):
            point = native(page, SCRUFF)
            if point and not point.get('missing'):
                page.mouse.move(point['x'], point['y']); page.mouse.down(button='right'); session.wait(2)
                if cat(read())['held']: grab['pointer'] = point; return
                page.mouse.up(button='right')
            session.wait(2)
        raise AssertionError({'grab': read()})
    def carry(x, y):
        for _ in range(4):
            mid = centre(cat(read())['rect']); a = native(page, POINT, mid); b = native(page, POINT, [x, y])
            pointer = {'x': grab['pointer']['x'] + b['x'] - a['x'], 'y': grab['pointer']['y'] + b['y'] - a['y']}
            page.mouse.move(pointer['x'], pointer['y'], steps=6); grab['pointer'] = pointer; session.wait(2)
            mid = centre(cat(read())['rect'])
            if abs(mid[0] - x) <= 6 and abs(mid[1] - y) <= 6: return
    def to_corridor(): carry(centre(cat(read())['rect'])[0], CORRIDOR)
    pick_up(); to_corridor(); limit = time.monotonic() + 900
    while time.monotonic() < limit:
        s = read()
        if s['game'] is None or s['game']['state'] in (6, 7, 9): break
        if s['game']['state'] != 3: page.wait_for_timeout(20); continue
        shown = [r['colour'] for r in native(page, '(R,C,G)=>G.twoPetObservation.shown') if r['round'] == s['game']['round']]; k = s['game']['entered']
        if k >= len(shown): page.wait_for_timeout(20); continue
        if not cat(s)['held']: pick_up(); to_corridor()
        colour = shown[k]; to_corridor(); carry(COLUMNS[colour], CORRIDOR); carry(COLUMNS[colour], (TILES[colour][1] + TILES[colour][3]) // 2)
        wait(lambda x: x['game'] is None or x['game']['state'] != 3 or x['game']['entered'] > k, 'an entry', updates=200)
        to_corridor()
    if cat(read())['held']: page.mouse.up(button='right')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--game', choices=sorted(GAMES), required=True)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, help='folder for the pets built for the run (default local/built-pets)')
    args = parser.parse_args()
    if args.out: built_pets_folder(args.out / 'pets')
    base = handler_for(load_project_assets(ASSET_ROOT), application_bundle_root=ASSET_ROOT / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    log = lambda line: print(time.strftime('%H:%M:%S ') + line, flush=True)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.game, args.runtime, log)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
