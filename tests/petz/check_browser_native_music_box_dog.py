"""The built test male dog dances to a Music Box on the production page (a port fix).

In the original, dogs never dance: the Music Box's dog dance frames are version
14 and the game refuses them (see petz/world/toys-in-the-port.md, "The Music Box in the port"). The
port converts them to version 15 at import (server/petz/ballz_version_conversion.py).

Fresh browser storage, the dog built for the run (tests/petz/built_pets.py), the original Intro,
and the dog admitted from the Case into the Family Room. Then the player only
uses the mouse: takes the Music Box from its Case row, sets it down beside the
dog, clicks the lid open, and opens it again or presses its button whenever a
song ends. Nothing in the world is set. Passive reads follow the dog until it
loads the box's 18 downloaded dog actions, runs MusicBox_plan and enters the
Music Box state, where its downloaded action starts. From then until the
scripts are unloaded, the check records the dog's frames and screenshots the
dog's rectangle. The dog must show several
frames and its pixels must change between shots. No page, worker or runtime
error may occur.

--runtime worker|main (default worker), --updates N (default 12000).
"""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import Session, build_session_pets, built_pets_folder
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.check_browser_native_kitchen_cabinet_door import decode_png
from tests.petz.check_browser_native_balloon_pixels import write_png
ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local/dog-dance'

# The Music Box in the room (flags 3c70..3c72, lid 3c78.., button 3c88.., plan id 3c68,
# state id 3c6c, patched pet 3ce0) and the dog (state +3d04, downloaded actions +338c,
# downloaded frames on its resource +3080 +17c, current frame +3084 and action +3030).
MUSIC = """async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{createNativePetSocialAwareness}=await import('/petz/native-pet-social-awareness.js');
 const{world:w,heap:h,manager:m}=R.owners,area=w.global66a820,cursor=w.global66a338,all=m.actors.slice(0,m.actorCount).filter(Boolean),tok=x=>x?h.token(x):0;
 const box=all.find(a=>{try{return nativeFamilyRoomToyKind(a.execution.field0)==='musicbox';}catch{return false;}}),dog=all.find(a=>{try{return isNativeBreedVtable(a.execution.field0)&&a.execution.field3b58?.fieldc===area;}catch{return false;}});
 let b=null;if(box){const s=box.execution;b={inArea:s.field3b64===area,held:s.field3c38===cursor,toggle:s.flag3c70,open:s.flag3c71,playing:s.flag3c72,lid:[s.field3c78,s.field3c7c,s.field3c80,s.field3c84],button:[s.field3c88,s.field3c8c,s.field3c90,s.field3c94],rect:[s.field140,s.field144,s.field148,s.field14c],plan:s.field3c68,state:s.field3c6c,patched:tok(s.field3ce0)===tok(dog)&&!!dog};}
 let d=null;if(dog){const s=dog.execution;let rect=null;try{const r=createNativePetSocialAwareness(w).invoke(dog,s.field0,0x328,{},dog);rect=[r.field0,r.field4,r.field8,r.fieldc];}catch{}
  const goals=s.field3d50.field14.filter(g=>g.field4>0).map(g=>({goal:g.field4,plan:g.field40?.field4??null,box:!!box&&g.field14===box}));
  d={state:s.field3d04,loaded:s.field338c,frames:!!s.field3080?.field17c,frame:s.field3084,action:s.field3030,rect,goals};}
 return{tick:w.getShlGlobals().field368,box:b,dog:d};}"""


def run(browser, origin, runtime, updates, log):
    session = Session(browser, origin, runtime, [row['file'].name for row in build_session_pets(['maleDog'])], log)
    page = session.page
    try:
        if session.state()['area'] != 'Family Room': session.go('Family Room')
        session.admit_all(1)
        music = lambda: native(page, MUSIC)
        # The Music Box row of the Case (a default row for every household), scrolled into view.
        row = native(page, CASE_ROW, 'Music Box.toy')
        for _ in range(4):
            if row: break
            nav = native(page, NAV, 'Music Box.toy'); assert nav['index'] >= 0, nav
            session.move(*centre(nav['knob'])); page.mouse.down(); session.wait(3)
            for _ in range(6):
                nav = native(page, NAV, 'Music Box.toy'); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5)
                session.move(nav['start'] + (nav['end'] - nav['start']) * target / nav['max'], centre(nav['knob'])[1], 1)
                if native(page, CASE_ROW, 'Music Box.toy'): break
            page.mouse.up(); session.wait(5); row = native(page, CASE_ROW, 'Music Box.toy')
        assert row, native(page, NAV, 'Music Box.toy')
        session.move(row['x'], row['y']); page.mouse.down(); session.wait(3)
        assert music()['box']['held'], music()
        # On the open floor right of the Case, where the open Case cannot hide the dancing dog
        # (a release over the Case would put the box back).
        st = session.state(); t, case = st['transform'], st['case']
        x, y = max(case[2] + 220, t['width'] * 3 // 4), max(380, case[1] - 40)
        session.move(x, y, steps=12, ticks=6); page.mouse.up(); session.wait(30); session.rest()
        box = music()['box']; assert box['inArea'] and not box['held'], box
        log(f'{runtime}: box down at {box["rect"]}, dog at {music()["dog"]["rect"]}')
        # The player keeps the box playing. Passive reads, every second update, follow the dog's goal,
        # +1ec patch and MusicBox_plan. From its entry into the Music Box state (where its downloaded
        # action starts: in the Node run, dog action 100009 pushes 276 and 529), every update while
        # the box's 18 dog actions stay loaded is a dance sample: its frame, and every second sample a
        # screenshot of a fixed window around where that dance started. Short dances
        # repeat while the music plays, so samples gather across them.
        start = session.tick(); presses = 0; seen = {'chose': None, 'patched': None, 'loaded': 0, 'plan': None, 'entered': None, 'dances': 0}
        frames, shots, states, tr, dancing = [], [], [], session.state()['transform'], False
        while session.tick() - start < updates and not (len(frames) >= 60 and len(shots) >= 6):
            m = music(); b, d = m['box'], m['dog']
            if not b['playing'] and not b['toggle'] and not b['held']:
                session.move(*centre(b['button'] if b['open'] else b['lid']), ticks=0); page.mouse.down()
                if b['open']:
                    # The button opens the Music Box window (web/shared/browser-music-box-jukebox.js); its Play starts the shown track.
                    session.wait(2);page.mouse.up();panel=page.locator('[data-jukebox]');panel.wait_for(state='visible',timeout=10000)
                    panel.locator('[data-jukebox-control=play]').click()
                    for _ in range(50):
                        if music()['box']['playing']:break
                        page.wait_for_timeout(100)
                    page.keyboard.press('Escape');panel.wait_for(state='detached')
                else:session.wait(2);page.mouse.up()
                session.wait(2);session.rest();presses+=1
                continue
            for g in d['goals']:
                if g['box'] and seen['chose'] is None: seen['chose'] = m['tick']
                if g['box'] and g['plan'] == b['plan'] and seen['plan'] is None: seen['plan'] = m['tick']
            if b['patched'] and seen['patched'] is None: seen['patched'] = m['tick']
            seen['loaded'] = max(seen['loaded'], d['loaded'])
            if d['state'] == b['state'] and d['loaded'] == 18 and not dancing:
                # One fixed 320x260 window per dance, around the dog where it starts, so pixel changes are the dog's.
                dancing = True; seen['dances'] += 1; cx, cy = centre(d['rect']); window = (max(0, min(tr['width'] - 320, cx - 160)), max(0, min(tr['height'] - 260, cy - 160)))
                if seen['entered'] is None: seen['entered'] = m['tick']
            if dancing and d['loaded'] != 18: dancing = False
            if dancing:
                frames.append(d['frame']); states.append(d['state'])
                if len(frames) % 2 == 1 and d['rect']:
                    l, tp = window; rr, bt = l + 320, tp + 260
                    if not shots: page.screenshot(path=str(OUT / f'dog-dance-{runtime}-room.png'))
                    shot = decode_png(page.screenshot(clip={'x': tr['left'] + l * tr['sx'], 'y': tr['top'] + tp * tr['sy'], 'width': (rr - l) * tr['sx'], 'height': (bt - tp) * tr['sy']}))
                    write_png(OUT / f'dog-dance-{runtime}-{len(shots)}.png', shot, 2); shots.append((seen['dances'], shot))
            session.wait(2)
        log(f'{runtime}: {json.dumps(seen)} after {presses} presses')
        diffs = []
        for (da, a), (db, b) in zip(shots, shots[1:]):
            if da != db: continue
            h, w = min(len(a), len(b)), min(len(a[0]), len(b[0]))
            diffs.append(sum(a[y][x] != b[y][x] for y in range(h) for x in range(w)))
        result = {'stage': 'music-box-dog-dances', 'runtime': session.runtime, **seen, 'presses': presses, 'distinctFrames': len(set(frames)), 'frames': frames,
                  'states': sorted(set(states)), 'shots': len(shots), 'pixelChanges': diffs}
        print(json.dumps(result), flush=True)
        assert seen['entered'] is not None and seen['loaded'] == 18 and seen['patched'] is not None and seen['plan'] is not None, result
        assert len(set(frames)) >= 4 and len(diffs) >= 2 and sum(n > 50 for n in diffs) >= len(diffs) // 2, result
        session.check()
        print(json.dumps({'stage': 'music-box-dog-accepted', 'runtime': session.runtime}), flush=True)
    except Exception:
        try: page.screenshot(path=str(OUT / f'dog-dance-{runtime}-failure.png')); print(json.dumps({'stage': 'music-box-dog-failure', 'music': native(page, MUSIC)}), flush=True)
        except Exception as e: print('Diagnostic failure: ' + str(e), flush=True)
        raise
    finally:
        session.close()


def main():
    global OUT
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--updates', type=int, default=12000)
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--out', type=Path, default=OUT, help='folder for the built dog and the screenshots (default local/dog-dance)')
    args = parser.parse_args()
    OUT = args.out; OUT.mkdir(parents=True, exist_ok=True); built_pets_folder(OUT / 'pets')
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    log = lambda line: print(time.strftime('%H:%M:%S ') + line, flush=True)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.updates, log)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
